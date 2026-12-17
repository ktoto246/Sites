import { authorize } from "../auth.js";
import { transaction } from "../db.js";

const photoTypes = ["image/jpeg", "image/png", "image/webp"];

async function preparePhoto(file) {
  if (!(file instanceof File) || (!file.name && !file.size)) return undefined;
  if (!photoTypes.includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("Выберите фото JPG, PNG или WebP размером до 10 МБ.");
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Не удалось прочитать фото. Выберите другой файл.");
  }
  try {
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
    if (!photo) throw new Error("Не удалось сохранить фото. Выберите другой файл.");
    return photo;
  } finally {
    bitmap.close();
  }
}

async function existingProduct(data, current) {
  const item = await data.get("products", current.id);
  if (!item || (item.version ?? 0) !== (current.version ?? 0)) {
    throw new Error("Карточка уже изменилась. Обновите страницу.");
  }
  return item;
}

export async function saveProduct(actor, fields, current) {
  const name = fields.name.trim();
  const group = fields.group.trim();
  const description = fields.description.trim();
  if (!name || !group || !description || name.length > 100 || group.length > 100 || description.length > 1000) {
    throw new Error("Проверьте название, группу и описание.");
  }
  const photo = await preparePhoto(fields.photo);
  await transaction(["users", "products"], "readwrite", async data => {
    await authorize(data, actor, ["admin"]);
    const item = current ? await existingProduct(data, current) : { id: crypto.randomUUID() };
    const model = {
      ...item, name, group, description, demoOnly: fields.demoOnly === "on",
      visible: !item.archived && fields.visible === "on", version: (item.version ?? 0) + 1
    };
    if (photo) model.photo = photo;
    else if (fields.removePhoto === "on") {
      delete model.photo;
      delete model.image;
    }
    await data.put("products", model);
  });
}

export async function deleteProduct(actor, current) {
  return transaction(["users", "products", "lots", "requests"], "readwrite", async data => {
    await authorize(data, actor, ["admin"]);
    const item = await existingProduct(data, current);
    const [lots, requests] = await Promise.all([data.all("lots"), data.all("requests")]);
    const inUse = lots.some(lot => lot.product === item.id) || requests.some(request => request.product === item.id);
    if (inUse) {
      await data.put("products", { ...item, visible: false, archived: true, version: (item.version ?? 0) + 1 });
      return "archived";
    }
    await data.remove("products", item.id);
    return "deleted";
  });
}

export async function restoreProduct(actor, current) {
  await transaction(["users", "products"], "readwrite", async data => {
    await authorize(data, actor, ["admin"]);
    const item = await existingProduct(data, current);
    if (!item.archived) throw new Error("Карточка уже доступна для редактирования.");
    await data.put("products", { ...item, archived: false, visible: false, version: (item.version ?? 0) + 1 });
  });
}
