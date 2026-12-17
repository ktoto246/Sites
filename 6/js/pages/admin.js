import { createUser, toggleStaff } from "../auth.js";
import { read } from "../db.js";
import { deleteProduct, restoreProduct, saveProduct } from "../services/products.js";
import { accountEmail, boot, errorBox, escape, field, handle, main, notify, query, sectionTitle, table, takeNotice } from "../ui.js";
import { picture } from "./public-catalog.js";

function productFields(product = {}) {
  const image = picture(product);
  return `
    ${field("Название культуры", '<input name="name" maxlength="100" value="' + escape(product.name) + '" required>')}
    ${field("Группа", '<input name="group" maxlength="100" list="product-groups" value="' + escape(product.group) + '" required>')}
    <div class="full">${field("Описание", '<textarea rows="3" name="description" maxlength="1000" required>' + escape(product.description) + '</textarea>')}</div>
    <div class="full product-photo-editor">
      <img class="upload-preview" alt="Предпросмотр фото" width="90" height="68" ${image ? 'src="' + escape(image) + '"' : "hidden"}>
      <div>${field("Фото товара", '<input name="photo" type="file" accept="image/jpeg,image/png,image/webp">')}
        <small>JPG, PNG или WebP до 10 МБ</small>
        ${image ? '<label class="check"><input name="removePhoto" type="checkbox"> Убрать текущее фото</label>' : ""}
      </div>
    </div>
    <div class="full product-switches">
      <label class="check"><input name="visible" type="checkbox" ${(product.visible ?? true) ? "checked" : ""}> Показывать в каталоге</label>
      <label class="check"><input name="demoOnly" type="checkbox" ${(product.demoOnly ?? !product.id) ? "checked" : ""}> Наличие по запросу</label>
    </div>`;
}

function productRow(product) {
  const id = escape(product.id);
  return `<details class="admin-card" ${query.get("product") === product.id ? "open" : ""}>
    <summary>${escape(product.name)} <small>${product.archived ? "В архиве" : product.visible ? "Опубликовано" : "Скрыто"}</small></summary>
    ${product.archived ? `<form class="compact" data-restore="${id}">${errorBox}
      <button class="button outline small">Восстановить карточку</button></form>` : `
      <form class="form-grid compact" data-product="${id}">${productFields(product)}
        <div class="full">${errorBox}<button class="button primary">Сохранить карточку</button></div>
      </form>
      <details class="product-delete"><summary>Удалить товар</summary>
        <p>Если товар уже использован в заявке или на складе, он переместится в архив вместе с историей операций.</p>
        <form data-delete="${id}">${errorBox}<button class="button danger small">Подтвердить удаление</button></form>
      </details>`}
  </details>`;
}

boot(async admin => {
  const { products, users } = await read("products", "users");
  products.sort((a, b) => Number(Boolean(a.archived)) - Number(Boolean(b.archived)) || a.name.localeCompare(b.name, "ru"));
  main.innerHTML = `<div class="container page">
    ${sectionTitle("Управление", "Каталог и учётные записи сотрудников.")}
    ${takeNotice()}
    <section class="panel"><div class="panel-heading"><h2>Каталог</h2><a class="text-link" href="catalog.html">Открыть каталог ↗</a></div>
      <datalist id="product-groups">${[...new Set(products.map(product => product.group))]
        .map(group => '<option value="' + escape(group) + '"></option>').join("")}</datalist>
      <details class="new-product"><summary>Добавить товар</summary>
        <form class="form-grid compact" id="new-product">${productFields()}
          <div class="full">${errorBox}<button class="button primary">Создать карточку</button></div>
        </form>
      </details>
      ${products.map(productRow).join("")}
    </section>
    <section class="panel"><h2>Учётные записи сотрудников</h2>
      ${table(["Имя", "Email", "Доступ", "Действие"], users.filter(user => user.role !== "buyer").map(user => [
        escape(user.name), escape(accountEmail(user.id) || "—"), user.role === "admin" ? "Администратор" : user.active ? "Активен" : "Приостановлен",
        user.role === "staff" ? '<form data-staff="' + escape(user.id) + '">' + errorBox +
          '<button class="button outline small">' + (user.active ? "Приостановить доступ" : "Восстановить доступ") + '</button></form>' : "—"
      ]))}
      <details><summary>Создать учётную запись сотрудника</summary>
        <form class="form-grid compact" id="new-staff">
          ${field("Имя", '<input name="name" maxlength="100" required>')}
          ${field("Email", '<input name="email" type="email" maxlength="150" required>')}
          ${field("Пароль от 8 символов", '<input type="password" name="password" minlength="8" maxlength="128" required>')}
          <div class="full">${errorBox}<button class="button primary">Создать сотрудника</button></div>
        </form>
      </details>
    </section></div>`;

  const productById = new Map(products.map(product => [product.id, product]));
  for (const form of document.querySelectorAll("#new-product, [data-product]")) {
    const item = productById.get(form.dataset.product);
    const preview = form.querySelector(".upload-preview");
    const existingImage = preview.getAttribute("src");
    let objectURL;
    form.elements.photo.addEventListener("change", () => {
      if (objectURL) URL.revokeObjectURL(objectURL);
      const file = form.elements.photo.files[0];
      objectURL = file && ["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 10485760
        ? URL.createObjectURL(file) : null;
      const image = objectURL || existingImage;
      if (image) preview.src = image;
      else preview.removeAttribute("src");
      preview.hidden = !image;
    });
    handle(form, async fields => {
      await saveProduct(admin.id, fields, item);
      notify(item ? "Карточка обновлена." : "Товар добавлен.");
      location.href = item ? "admin.html?product=" + encodeURIComponent(item.id) : "admin.html";
    });
  }
  for (const form of document.querySelectorAll("[data-delete]")) {
    handle(form, async () => {
      const result = await deleteProduct(admin.id, productById.get(form.dataset.delete));
      notify(result === "archived" ? "Товар убран в архив. История заявок и склада сохранена." : "Товар удалён.");
      location.href = "admin.html";
    });
  }
  for (const form of document.querySelectorAll("[data-restore]")) {
    handle(form, async () => {
      const item = productById.get(form.dataset.restore);
      await restoreProduct(admin.id, item);
      notify("Карточка восстановлена. Включите показ, чтобы вернуть товар в каталог.");
      location.href = "admin.html?product=" + encodeURIComponent(item.id);
    });
  }
  for (const form of document.querySelectorAll("[data-staff]")) {
    handle(form, async () => {
      await toggleStaff(admin.id, form.dataset.staff);
      notify("Настройки доступа обновлены.");
      location.reload();
    });
  }
  handle(document.querySelector("#new-staff"), async fields => {
    await createUser(fields, admin.id);
    notify("Учётная запись сотрудника создана.");
    location.reload();
  });
}, { roles: ["admin"], workspace: true });
