import { read } from "../db.js";
import { createSite, receive, recount, totals } from "../services/warehouse.js";
import { boot, date, errorBox, escape, field, handle, main, metrics, notify, option, sectionTitle, table, takeNotice, time, weight } from "../ui.js";

const types = { receipt: "Поступление", reserve: "Резерв", release: "Снятие резерва", ship: "Отгрузка", adjust: "Пересчёт остатка" };

boot(async user => {
  const { products, sites, lots, events, requests, users } = await read("products", "sites", "lots", "events", "requests", "users");
  const siteById = new Map(sites.map(site => [site.id, site]));
  const cropById = new Map(products.map(product => [product.id, product]));
  const requestById = new Map(requests.map(request => [request.id, request.number]));
  const userById = new Map(users.map(account => [account.id, account.name]));
  const year = new Date().getFullYear();

  main.innerHTML = `<div class="container page">
    ${sectionTitle("Склад", "Места хранения, партии и история операций.")}
    ${takeNotice()}
    <div id="warehouse-metrics" aria-live="polite"></div>
    <section class="panel">
      <div class="panel-heading"><h2>Партии</h2><a class="text-link" href="#receipt">Добавить поступление ↓</a></div>
      <form id="stock-filter" class="filter-bar">
        ${field("Склад", '<select name="site">' + option("", "Все склады") + sites.map(site => option(site.id, site.name)).join("") + '</select>')}
        ${field("Культура", '<select name="crop">' + option("", "Все культуры") + products.map(product => option(product.id, product.name)).join("") + '</select>')}
      </form>
      <div id="lots"></div>
    </section>
    <div class="panel-pair">
      <section class="panel" id="receipt"><h2>Поступление партии</h2>
        <form class="form-grid" id="receive">
          ${field("Номер партии", '<input name="lot" maxlength="50" required>')}
          ${field("Культура", '<select name="product" required>' + option("", "Выберите культуру") +
            products.filter(product => !product.archived).map(product => option(product.id, product.name)).join("") + '</select>')}
          ${field("Склад", '<select name="site" required>' + sites.map(site => option(site.id, site.name)).join("") + '</select>')}
          ${field("Год урожая", '<input type="number" name="year" min="2000" max="' + year + '" value="' + year + '" required>')}
          ${field("Масса, т", '<input name="tons" inputmode="decimal" required>')}
          ${field("Номер декларации", '<input name="declaration" maxlength="100">')}
          <div class="full">${field("Показатели качества", '<textarea rows="2" name="quality" maxlength="500"></textarea>')}</div>
          <div class="full">${errorBox}<button class="button primary">Оформить поступление</button></div>
        </form></section>
      <section class="panel"><h2>Места хранения</h2>
        ${table(["Склад", "Местоположение", "На складе"], sites.map(site => [
          escape(site.name), escape(site.location), weight(totals(lots.filter(lot => lot.site === site.id)).stock)
        ]))}
        <details><summary>Добавить склад</summary><form class="stack" id="new-site">
          ${field("Название", '<input name="name" maxlength="100" required>')}
          ${field("Адрес или населённый пункт", '<input name="location" maxlength="200" required>')}
          ${errorBox}<button class="button outline">Добавить склад</button>
        </form></details>
      </section>
    </div>
    <section class="panel"><h2>Журнал операций</h2>
      ${table(["Записано", "Операция", "Партия", "Масса", "Заявка", "Выполнил"], [...events].sort((a, b) => b.date.localeCompare(a.date)).map(event => [
        time(event.date), types[event.type] + (event.waybillDate ? "<br><small>Рейс " + date(event.waybillDate) + "</small>" : ""), escape(event.lot),
        event.type === "adjust"
          ? (event.kg > 0 ? "+" : "") + weight(event.kg) + "<br><small>" + weight(event.before) + " → " + weight(event.after) + "<br>" + escape(event.reason) + "</small>"
          : weight(event.kg),
        event.request ? '<a class="text-link" href="requests.html?id=' + encodeURIComponent(event.request) + '">№ ' + requestById.get(event.request) + '</a>' : "—",
        escape(userById.get(event.actor) || "—")
      ]))}</section>
    <section class="panel"><h2>Инвентаризация</h2>
      <details><summary>Внести фактический остаток</summary>
        <form class="form-grid compact" id="recount">
          ${field("Партия", '<select name="lot" required>' + option("", "Выберите партию") + lots.map(lot =>
            option(lot.id, lot.id + " · " + siteById.get(lot.site)?.name + " · " + weight(lot.kg))).join("") + '</select>')}
          ${field("Фактический остаток, т", '<input name="tons" inputmode="decimal" required>')}
          <div class="full">${field("Причина пересчёта", '<input name="reason" maxlength="300" required>')}</div>
          <div class="full">${errorBox}<button class="button primary">Сохранить результат пересчёта</button></div>
        </form>
      </details>
    </section>
  </div>`;

  const filter = document.querySelector("#stock-filter");
  function draw() {
    const { site, crop } = filter.elements;
    const selected = lots.filter(lot => (!site.value || site.value === lot.site) && (!crop.value || crop.value === lot.product));
    const sum = totals(selected);
    document.querySelector("#warehouse-metrics").innerHTML = metrics([
      ["На складе", weight(sum.stock)], ["В резерве", weight(sum.reserved)], ["Доступно", weight(sum.free)], ["Партий", selected.length]
    ]);
    document.querySelector("#lots").innerHTML = table(
      ["Партия", "Культура / урожай", "Склад", "На складе", "В резерве", "Доступно", "Качество / декларация"],
      selected.map(lot => [
        '<strong>' + escape(lot.id) + '</strong><br><small>' + date(lot.date) + '</small>',
        escape(cropById.get(lot.product)?.name) + " / " + lot.year, escape(siteById.get(lot.site)?.name),
        weight(lot.kg), weight(lot.reserved), weight(lot.kg - lot.reserved),
        escape(lot.quality || "—") + (lot.declaration ? "<br>" + escape(lot.declaration) : "")
      ]), "Партий по этому фильтру нет."
    );
  }
  filter.addEventListener("change", draw);
  draw();
  handle(document.querySelector("#receive"), async fields => {
    await receive(user.id, fields);
    notify("Партия принята на склад.");
    location.href = "warehouse.html";
  });
  handle(document.querySelector("#new-site"), async fields => {
    await createSite(user.id, fields);
    notify("Место хранения добавлено.");
    location.href = "warehouse.html";
  });
  handle(document.querySelector("#recount"), async fields => {
    await recount(user.id, { ...fields, expected: lots.find(lot => lot.id === fields.lot)?.kg });
    notify("Фактический остаток записан в журнал операций.");
    location.href = "warehouse.html";
  });
}, { roles: ["staff", "admin"], workspace: true });
