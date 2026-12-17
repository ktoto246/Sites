import { methods, submitRequest } from "../services/requests.js";
import { boot, errorBox, escape, field, handle, main, notify, option, query, sectionTitle, today } from "../ui.js";
import { catalog } from "./public-catalog.js";

boot(async user => {
  const products = await catalog();
  const selected = query.get("product");
  main.innerHTML = `<div class="container page narrow">
    ${sectionTitle("Запросить оптовую цену", "Укажите нужный объём и желаемые условия поставки.")}
    <section class="panel">
      <p>Заявка от <strong>${escape(user.company)}</strong>. Контактный телефон ${escape(user.phone)}.</p>
      ${products.length ? `<form class="form-grid" id="request-form">
        ${field("Культура", '<select name="product" required>' + option("", "Выберите культуру") + products.map(product =>
          option(product.id, product.name, selected)).join("") + '</select>')}
        ${field("Объём, т", '<input name="tons" inputmode="decimal" placeholder="Например, 40" required>')}
        ${field("Способ вывоза", '<select name="method">' + Object.entries(methods).map(([value,label]) => option(value,label)).join("") + '</select>')}
        ${field("Желаемая дата", '<input type="date" name="date" min="' + today() + '">')}
        <div class="full">${field("Требования к качеству или комментарий", '<textarea name="comment" maxlength="1000" rows="4"></textarea>')}</div>
        <div class="full">${errorBox}<button class="button primary">Отправить заявку</button></div>
      </form>` : '<p class="empty">В каталоге пока нет доступных для запроса культур.</p>'}
    </section>
  </div>`;
  const form = document.querySelector("#request-form");
  if (!form) return;
  handle(form, async fields => {
    const id = await submitRequest(user.id, fields);
    notify("Заявка отправлена. Ответ хозяйства появится в кабинете.");
    location.href = "account.html?id=" + encodeURIComponent(id);
  });
}, { roles: ["buyer"] });
