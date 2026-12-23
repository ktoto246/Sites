import { authorize } from "../auth.js";
import { transaction } from "../db.js";

export const staffRoles = ["staff", "admin"];

export function kilograms(value) {
  const amount = String(value).trim().replace(",", ".");
  if (!/^\d{1,8}(?:\.\d{1,3})?$/.test(amount)) {
    throw new Error("Укажите вес в тоннах с точностью до 0,001 т.");
  }
  const kg = Math.round(Number(amount) * 1000);
  if (kg <= 0) throw new Error("Вес должен быть больше нуля.");
  return kg;
}

export async function recordEvent(data, type, fields, actor) {
  const event = { id: crypto.randomUUID(), type, actor, date: new Date().toISOString(), ...fields };
  await data.add("events", event);
  return event;
}

export async function createSite(actor, fields) {
  const name = fields.name.trim();
  const location = fields.location.trim();
  if (!name || !location) throw new Error("Укажите название и адрес склада.");
  await transaction(["users", "sites"], "readwrite", async data => {
    await authorize(data, actor, staffRoles);
    const sites = await data.all("sites");
    if (sites.some(site => site.name.toLowerCase() === name.toLowerCase())) {
      throw new Error("Склад с таким названием уже существует.");
    }
    await data.add("sites", { id: crypto.randomUUID(), name, location });
  });
}

export async function receive(actor, fields) {
  const id = fields.lot.trim().toUpperCase();
  const kg = kilograms(fields.tons);
  const year = Number(fields.year);
  if (!id || !Number.isInteger(year) || year < 2000 || year > new Date().getFullYear()) {
    throw new Error("Проверьте номер партии и год урожая.");
  }
  await transaction(["users", "sites", "products", "lots", "events"], "readwrite", async data => {
    await authorize(data, actor, staffRoles);
    const [site, product, existing] = await Promise.all([
      data.get("sites", fields.site), data.get("products", fields.product), data.get("lots", id)
    ]);
    if (!site || !product || product.archived) throw new Error("Выберите действующую культуру и склад.");
    if (existing) throw new Error("Этот номер партии уже есть в журнале.");
    await data.add("lots", {
      id, kg, reserved: 0, year, site: site.id, product: product.id,
      declaration: fields.declaration.trim(), quality: fields.quality.trim(), date: new Date().toISOString()
    });
    await recordEvent(data, "receipt", { lot: id, kg }, actor);
  });
}

export async function recount(actor, fields) {
  const value = String(fields.tons).trim();
  const kg = /^0(?:[.,]0{1,3})?$/.test(value) ? 0 : kilograms(value);
  const reason = fields.reason.trim();
  if (!reason) throw new Error("Укажите причину изменения складского остатка.");
  await transaction(["users", "lots", "events"], "readwrite", async data => {
    await authorize(data, actor, staffRoles);
    const lot = await data.get("lots", fields.lot);
    if (!lot) throw new Error("Выберите партию для пересчёта.");
    if (lot.kg !== fields.expected) throw new Error("Остаток уже изменился. Обновите страницу и проверьте партию.");
    if (kg < lot.reserved) throw new Error("Фактический остаток ниже резерва. Сначала урегулируйте заявки по этой партии.");
    const delta = kg - lot.kg;
    if (!delta) throw new Error("Фактический вес совпадает с текущим остатком.");
    await data.put("lots", { ...lot, kg });
    await recordEvent(data, "adjust", { lot: lot.id, kg: delta, before: lot.kg, after: kg, reason }, actor);
  });
}

export function totals(lots) {
  const stock = lots.reduce((sum, lot) => sum + lot.kg, 0);
  const reserved = lots.reduce((sum, lot) => sum + lot.reserved, 0);
  return { stock, reserved, free: stock - reserved };
}
