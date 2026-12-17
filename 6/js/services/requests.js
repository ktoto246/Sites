import { authorize } from "../auth.js";
import { transaction } from "../db.js";
import { kilograms, recordEvent, staffRoles } from "./warehouse.js";

export const statuses = {
  new: "Новая", working: "В работе", offered: "Предложение", reserved: "Зарезервирована",
  partial: "Частично отгружена", shipped: "Отгружена", closed: "Закрыта с недопоставкой",
  cancelled: "Отменена", declined: "Отклонена"
};

export const methods = { pickup: "Самовывоз", delivery: "Доставка по согласованию" };

export function offerLots(offer) {
  return offer.lots ?? [{ id: offer.lot, kg: offer.kg, quality: offer.quality }];
}

export function shipmentBalances(request) {
  return offerLots(request.offer).map(line => ({
    ...line, remaining: line.kg - request.shipments
      .filter(shipment => shipment.lot === line.id).reduce((sum, shipment) => sum + shipment.kg, 0)
  }));
}

export function localDay(value = new Date()) {
  return new Date(value.valueOf() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function checkDate(value, required = false) {
  if (!value && !required) return "";
  const date = new Date(value + "T00:00:00");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.valueOf()) || localDay(date) !== value) {
    throw new Error("Укажите корректную дату.");
  }
  return value;
}

function checkMethod(method) {
  if (!Object.hasOwn(methods, method)) throw new Error("Выберите способ вывоза.");
  return method;
}

function stamp(status, actor, detail = "") {
  return { status, actor, detail, date: new Date().toISOString() };
}

function requireState(request, allowed) {
  if (!allowed.includes(request.status)) throw new Error("Действие недоступно в текущем статусе.");
}

export async function submitRequest(actor, fields) {
  const requested = kilograms(fields.tons);
  const method = checkMethod(fields.method);
  const desiredDate = checkDate(fields.date);
  if (desiredDate && desiredDate < localDay()) throw new Error("Желаемая дата уже прошла.");
  return transaction(["users", "products", "requests"], "readwrite", async data => {
    const buyer = await authorize(data, actor, ["buyer"]);
    const product = await data.get("products", fields.product);
    if (!product?.visible || product.archived) throw new Error("Эта продукция сейчас скрыта из каталога.");
    const list = await data.all("requests");
    const id = crypto.randomUUID();
    const entry = stamp("new", actor);
    await data.add("requests", {
      id, number: Math.max(0, ...list.map(request => request.number)) + 1, product: product.id,
      buyer: actor, contact: { name: buyer.name, company: buyer.company, phone: buyer.phone },
      requested, method, desiredDate, comment: fields.comment.trim(), status: "new",
      date: entry.date, history: [entry], version: 0, shipped: 0, shipments: []
    });
    return id;
  });
}

export async function changeRequest(actor, id, version, action, fields = {}) {
  return transaction(["users", "requests", "lots", "sites", "events"], "readwrite", async data => {
    const request = await data.get("requests", id);
    if (!request || request.version !== version) {
      throw new Error("Заявка изменилась. Обновите страницу перед продолжением.");
    }
    const buyerActions = ["accept", "revise", "buyerCancel"];
    if (buyerActions.includes(action)) {
      await authorize(data, actor, ["buyer"]);
      if (request.buyer !== actor) throw new Error("Заявка принадлежит другому покупателю.");
    } else {
      await authorize(data, actor, staffRoles);
    }

    let detail = "";
    switch (action) {
      case "take":
        requireState(request, ["new"]);
        request.status = "working";
        break;
      case "offer":
        requireState(request, ["working", "offered"]);
        request.offer = await makeOffer(data, request, fields);
        request.status = "offered";
        break;
      case "revise":
        requireState(request, ["offered"]);
        detail = requiredReason(fields);
        request.status = "working";
        break;
      case "accept": {
        requireState(request, ["offered"]);
        if ((request.offer.validUntil || request.offer.date) < localDay()) {
          throw new Error("Срок предложения истёк. Попросите хозяйство обновить условия.");
        }
        const lines = offerLots(request.offer);
        for (const line of lines) {
          const lot = await data.get("lots", line.id);
          if (!lot || lot.kg - lot.reserved < line.kg) {
            throw new Error("Доступный остаток изменился. Запросите у хозяйства новое предложение.");
          }
          lot.reserved += line.kg;
          await data.put("lots", lot);
          await recordEvent(data, "reserve", { lot: lot.id, request: id, kg: line.kg }, actor);
        }
        request.remaining = request.offer.kg;
        request.status = "reserved";
        break;
      }
      case "ship": {
        requireState(request, ["reserved", "partial"]);
        const kg = kilograms(fields.tons);
        const line = shipmentBalances(request).find(item => item.id === fields.lot);
        if (!line || kg > line.remaining) throw new Error("Вес рейса превышает остаток резерва по партии.");
        const vehicle = fields.vehicle.trim();
        const note = fields.note.trim();
        const shipmentDate = checkDate(fields.date, true);
        if (shipmentDate > localDay()) throw new Error("Дата фактической отгрузки ещё не наступила.");
        if (!vehicle || !note) throw new Error("Укажите транспорт и номер отгрузочного документа.");
        if (request.shipments.some(shipment => shipment.note.toLowerCase() === note.toLowerCase())) {
          throw new Error("Рейс с таким отгрузочным документом уже записан в заявке.");
        }
        const lot = await data.get("lots", line.id);
        lot.reserved -= kg;
        lot.kg -= kg;
        request.shipped += kg;
        request.remaining -= kg;
        request.status = request.remaining ? "partial" : "shipped";
        const shipment = await recordEvent(data, "ship", {
          lot: lot.id, request: id, kg, vehicle, note, sdiz: fields.sdiz.trim(), waybillDate: shipmentDate
        }, actor);
        request.shipments.push(shipment);
        await data.put("lots", lot);
        break;
      }
      case "decline":
        requireState(request, ["new", "working", "offered"]);
        detail = requiredReason(fields);
        request.status = "declined";
        break;
      case "buyerCancel":
        requireState(request, ["new", "working", "offered"]);
        request.status = "cancelled";
        break;
      case "reschedule": {
        requireState(request, ["reserved", "partial"]);
        const date = checkDate(fields.date, true);
        const previous = request.plannedDate || request.offer.date;
        if (date < localDay() || date === previous) {
          throw new Error("Укажите новую дату отгрузки, начиная с сегодняшнего дня.");
        }
        detail = requiredReason(fields);
        request.plannedDate = date;
        request.history.push({ ...stamp(request.status, actor, detail), action: "reschedule", previous, plannedDate: date });
        break;
      }
      case "cancel":
      case "close": {
        requireState(request, [action === "cancel" ? "reserved" : "partial"]);
        detail = requiredReason(fields);
        for (const line of shipmentBalances(request).filter(item => item.remaining > 0)) {
          const lot = await data.get("lots", line.id);
          lot.reserved -= line.remaining;
          await data.put("lots", lot);
          await recordEvent(data, "release", { lot: lot.id, request: id, kg: line.remaining }, actor);
        }
        request.remaining = 0;
        request.status = action === "cancel" ? "cancelled" : "closed";
        break;
      }
      default:
        throw new Error("Неизвестное действие.");
    }

    const entry = stamp(request.status, actor, detail);
    if (action === "offer") entry.offer = request.offer;
    if (action === "revise") entry.action = "revise";
    if (action !== "reschedule") request.history.push(entry);
    request.version += 1;
    await data.put("requests", request);
    return request;
  });
}

function requiredReason(fields) {
  const reason = fields.reason.trim();
  if (!reason) throw new Error("Укажите причину.");
  return reason;
}

async function makeOffer(data, request, fields) {
  const price = Math.round(Number(fields.price) * 100);
  if (!Number.isSafeInteger(price) || price <= 0) throw new Error("Укажите цену за тонну.");
  const date = checkDate(fields.date, true);
  const validUntil = checkDate(fields.validUntil, true);
  if (validUntil < localDay() || validUntil > date) {
    throw new Error("Срок предложения должен заканчиваться сегодня или позже, до даты отгрузки включительно.");
  }
  const allocations = Object.entries(fields).filter(([name, value]) => name.startsWith("lot:") && value.trim());
  if (!allocations.length) throw new Error("Укажите объём хотя бы для одной партии.");
  const lines = [];
  let siteId;
  for (const [name, value] of allocations) {
    const lot = await data.get("lots", name.slice(4));
    const kg = kilograms(value);
    if (!lot || lot.product !== request.product || lot.kg - lot.reserved < kg) {
      throw new Error("В одной из выбранных партий недостаточно свободного остатка.");
    }
    siteId ??= lot.site;
    if (siteId !== lot.site) throw new Error("Для одного предложения выберите партии с одного склада.");
    lines.push({ id: lot.id, kg, quality: lot.quality });
  }
  const site = await data.get("sites", siteId);
  return {
    kg: lines.reduce((sum, item) => sum + item.kg, 0), price, lots: lines, site: site.name, location: site.location,
    method: checkMethod(fields.method), date, validUntil, terms: fields.terms.trim()
  };
}
