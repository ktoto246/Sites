import { changeRequest, methods, offerLots, shipmentBalances } from "../services/requests.js";
import { accountEmail, date, errorBox, escape, field, handle, money, notify, option, status, table, time, today, weight } from "../ui.js";

const submit = (text, tone = "primary") => `<button class="button ${tone}">${text}</button>`;
const methodSelect = selected => '<select name="method">' + Object.entries(methods).map(([id, text]) => option(id, text, selected)).join("") + '</select>';
const summaryRow = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
const requestForm = (action, fields, text, tone) => `<form data-action="${action}" class="form-grid compact">${fields}<div class="full">${errorBox}${submit(text, tone)}</div></form>`;

export function bindActions(root, user, request) {
  for (const form of root.querySelectorAll("[data-action]")) {
    handle(form, async fields => {
      const updated = await changeRequest(user.id, request.id, request.version, form.dataset.action, fields);
      notify("Заявка № " + updated.number + " обновлена.");
      location.reload();
    });
  }
  const offerForm = root.querySelector('[data-action="offer"]');
  if (offerForm) {
    offerForm.addEventListener("input", () => {
      const allocated = [...new FormData(offerForm)].filter(([name]) => name.startsWith("lot:"))
        .reduce((sum, [, value]) => sum + (Number(value.replace(",", ".")) || 0), 0);
      offerForm.querySelector("output").textContent = weight(Math.round(allocated * 1000));
    });
    offerForm.dispatchEvent(new Event("input"));
  }
}

function staffForms(request, lots, sites) {
  const step = request.status;
  const reason = field("Причина", '<input name="reason" required maxlength="300">');
  if (step === "new") return requestForm("take", "", "Взять в работу") +
    `<details><summary>Отклонить заявку</summary>${requestForm("decline", reason, "Отклонить", "outline")}</details>`;
  if (["working", "offered"].includes(step)) {
    const offer = request.offer;
    const choices = lots.filter(lot => lot.product === request.product && lot.kg > lot.reserved);
    const saved = new Map(offer ? offerLots(offer).map(line => [line.id, line.kg]) : []);
    const lotFields = table(["Партия", "Склад", "Свободно", "В предложение"], choices.map(lot => [
      escape(lot.id) + (lot.quality ? '<br><small>' + escape(lot.quality) + '</small>' : ''),
      escape(sites.find(site => site.id === lot.site)?.name),
      weight(lot.kg - lot.reserved),
      `<input class="lot-allocation" name="lot:${escape(lot.id)}" aria-label="Объём партии ${escape(lot.id)} в тоннах" inputmode="decimal" value="${saved.has(lot.id) ? saved.get(lot.id) / 1000 : ""}" placeholder="т">`
    ]));
    const defaultDate = [today(), offer?.date || request.desiredDate || ""].sort().at(-1);
    const validUntil = [today(), offer?.validUntil || ""].sort().at(-1);
    const offerFields =
      '<div class="full"><p>Запрошено ' + weight(request.requested) + '</p>' + lotFields +
      '<p>Объём предложения <strong><output aria-live="polite">0 т</output></strong></p></div>' +
      field("Цена за тонну, ₽", '<input name="price" type="number" min="0.01" step="0.01" value="' + (offer ? offer.price / 100 : "") + '" required>') +
      field("Способ вывоза", methodSelect(offer?.method || request.method)) +
      field("Плановая дата", '<input type="date" name="date" min="' + today() + '" value="' + escape(defaultDate) + '" required>') +
      field("Предложение действует до", '<input type="date" name="validUntil" min="' + today() + '" value="' + escape(validUntil) + '" required>') +
      '<div class="full">' + field("Условия оплаты, поставки или требования к партии", '<textarea name="terms" rows="2" maxlength="1000">' + escape(offer?.terms || "") + '</textarea>') + '</div>';
    const revision = request.history.at(-1);
    return `<h3>${offer ? "Обновить предложение" : "Подготовить предложение"}</h3>
      ${revision.action === "revise" ? '<p class="notice">Покупатель просит изменить условия. ' + escape(revision.detail) + '</p>' : ""}
      <p class="muted">Укажите объём по одной или нескольким партиям с одного склада. Резерв появится после согласия покупателя.</p>
      ${choices.length ? requestForm("offer", offerFields, "Отправить предложение") : '<p class="empty">Нет партий этой культуры со свободным остатком.</p>'}
      <details><summary>Отклонить заявку</summary>${requestForm("decline", reason, "Отклонить", "outline")}</details>`;
  }
  if (["reserved", "partial"].includes(step)) {
    const choices = shipmentBalances(request).filter(line => line.remaining > 0);
    return `<h3>Зафиксировать отгрузку</h3><p class="muted">Внесите фактический вес по документам. Остаток резерва сохранится для следующего рейса.</p>
      ${requestForm("ship",
        field("Партия и остаток резерва", '<select name="lot" required>' +
          (choices.length > 1 ? option("", "Выберите партию") : "") +
          choices.map(line => option(line.id, line.id + " · " + weight(line.remaining))).join("") + '</select>') +
        field("Фактический вес, т", '<input name="tons" inputmode="decimal" required>') +
        field("Дата отгрузки", '<input type="date" name="date" max="' + today() + '" value="' + today() + '" required>') +
        field("Госномер машины", '<input name="vehicle" maxlength="25" required>') +
        field("Номер накладной / документа", '<input name="note" maxlength="100" required>') +
        field("Номер СДИЗ, если применимо", '<input name="sdiz" maxlength="100">'),
        "Записать отгрузку")}
      <details><summary>Перенести дату отгрузки</summary>
        ${requestForm("reschedule", field("Новая согласованная дата", '<input type="date" name="date" min="' + today() + '" required>') + reason,
          "Сохранить новую дату", "outline")}
      </details>
      <details><summary>${step === "reserved" ? "Отменить и снять резерв" : "Закрыть с недопоставкой"}</summary>
        ${requestForm(step === "reserved" ? "cancel" : "close", reason, "Подтвердить", "outline")}
      </details>`;
  }
  return "";
}

function buyerForms(request) {
  if (!["new", "working", "offered"].includes(request.status)) return "";
  const canAccept = request.status === "offered" && (request.offer.validUntil || request.offer.date) >= today();
  const acceptance = canAccept ? requestForm("accept", "", "Принять предложение и зарезервировать") : "";
  const expired = request.status === "offered" && !canAccept
    ? '<p>Срок предложения истёк. Хозяйство может обновить условия.</p>' : "";
  const revision = request.status === "offered" ? `<details><summary>Запросить другие условия</summary>
    ${requestForm("revise", field("Что изменить", '<textarea name="reason" rows="3" maxlength="300" required></textarea>'), "Отправить запрос на изменение", "outline")}
    </details>` : "";
  return acceptance + expired + revision +
    `<details><summary>Отменить заявку</summary><p>Хозяйство увидит статус «Отменена».</p>
      ${requestForm("buyerCancel", "", "Подтвердить отмену", "outline")}</details>`;
}

export function requestDetail(request, product, { user, lots = [], sites = [] }) {
  const buyer = user.role === "buyer";
  const contact = request.contact;
  const offer = request.offer;
  const actions = buyer ? buyerForms(request) : staffForms(request, lots, sites);
  return `<div class="detail-stack">
    <section class="panel">
      <div class="panel-heading"><h2>Заявка № ${request.number}</h2>${status(request.status)}</div>
      <dl class="details">
        ${summaryRow("Культура", escape(product?.name))}
        ${summaryRow("Запрошено", weight(request.requested))}
        ${summaryRow("Способ вывоза", escape(methods[request.method]))}
        ${summaryRow("Желаемая дата", date(request.desiredDate))}
        ${!buyer ? summaryRow("Покупатель", escape(contact.company + " · " + contact.name)) +
          summaryRow("Контакты", escape([contact.phone, accountEmail(request.buyer)].filter(Boolean).join(" · "))) : ""}
        ${request.comment ? summaryRow("Комментарий", escape(request.comment)) : ""}
      </dl>
    </section>
    ${offer ? `<section class="panel"><h2>${request.status === "working" ? "Предыдущее предложение хозяйства" : "Предложение хозяйства"}</h2><dl class="details">
      ${summaryRow("Объём", weight(offer.kg))}
      ${summaryRow("Цена за тонну", money(offer.price))}
      ${summaryRow("Сумма за предложенный объём", money(offer.price * offer.kg / 1000))}
      ${summaryRow("Место хранения", escape(offer.site + " · " + offer.location))}
      ${summaryRow("Плановая отгрузка", date(request.plannedDate || offer.date) + " · " + escape(methods[offer.method]))}
      ${offer.validUntil ? summaryRow("Предложение действует до", date(offer.validUntil)) : ""}
      ${offer.terms ? summaryRow("Условия", escape(offer.terms)) : ""}
      ${request.remaining !== undefined ? summaryRow("Остаток в резерве", weight(request.remaining)) : ""}
      ${request.shipped ? summaryRow("Фактически отгружено", weight(request.shipped)) : ""}
    </dl>${table(["Партия", "Вес в предложении", "Качество"], offerLots(offer).map(line => [escape(line.id), weight(line.kg), escape(line.quality || "—")]))}</section>` : ""}
    ${actions ? '<section class="panel actions-panel">' + actions + '</section>' : ""}
    ${request.shipments.length ? `<section class="panel"><h2>Рейсы</h2>
      ${table(["Дата", "Партия", "Вес", "Машина", "Документ", "СДИЗ"], request.shipments.map(shipment => [
        date(shipment.waybillDate), escape(shipment.lot), weight(shipment.kg), escape(shipment.vehicle), escape(shipment.note), escape(shipment.sdiz || "—")
      ]))}</section>` : ""}
    <section class="panel"><h2>История заявки</h2><ol class="timeline">${[...request.history].reverse().map(entry =>
      `<li><time>${time(entry.date)}</time>${entry.action === "revise" ? '<span class="status">Запрошены другие условия</span>'
        : entry.action === "reschedule" ? '<span class="status">Перенесена отгрузка</span>' : status(entry.status)}
        ${entry.plannedDate ? '<p>' + date(entry.previous) + ' → ' + date(entry.plannedDate) + '</p>' : ""}
        ${entry.detail ? '<p>' + escape(entry.detail) + '</p>' : ""}
        ${entry.offer ? '<p>' + weight(entry.offer.kg) + ' по ' + money(entry.offer.price) + ' за тонну. Отгрузка ' + date(entry.offer.date) + '.</p>' : ""}</li>`).join("")}</ol></section>
  </div>`;
}
