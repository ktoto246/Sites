import { read } from "../db.js";
import { statuses } from "../services/requests.js";
import { boot, date, escape, field, main, option, query, sectionTitle, status, table, takeNotice, weight } from "../ui.js";
import { bindActions, requestDetail } from "./request-detail.js";

boot(async user => {
  const { requests, products, lots, sites } = await read("requests", "products", "lots", "sites");
  const product = id => products.find(item => item.id === id);
  if (query.has("id")) {
    const selected = requests.find(request => request.id === query.get("id"));
    main.innerHTML = `<div class="container page narrow"><a class="text-link" href="requests.html">← Все заявки</a>
      ${takeNotice()}${selected ? requestDetail(selected, product(selected.product), { user, lots, sites }) : '<h1>Заявка не найдена</h1>'}</div>`;
    if (selected) bindActions(main, user, selected);
    return;
  }
  main.innerHTML = `<div class="container page">
    ${sectionTitle("Оптовые заявки", "Согласование условий, резервирование и отгрузки.")}
    <section class="panel">
      <form id="filters" class="filter-bar">
        ${field("Статус", '<select name="state">' + option("", "Все статусы") + Object.entries(statuses).map(([key, label]) => option(key, label)).join("") + '</select>')}
        ${field("Культура", '<select name="crop">' + option("", "Все культуры") + products.map(item => option(item.id, item.name)).join("") + '</select>')}
      </form><div id="results" aria-live="polite"></div>
    </section></div>`;
  const filters = document.querySelector("#filters");
  function draw() {
    const { state, crop } = filters.elements;
    const matching = requests.filter(item => (!state.value || state.value === item.status) && (!crop.value || crop.value === item.product))
      .sort((a, b) => b.number - a.number);
    document.querySelector("#results").innerHTML = table(["Заявка", "Покупатель", "Культура", "Запрошено", "Дата", "Статус"],
      matching.map(item => [
        '<a class="text-link" href="requests.html?id=' + encodeURIComponent(item.id) + '">№ ' + item.number + '</a>',
        escape(item.contact.company), escape(product(item.product)?.name), weight(item.requested), date(item.date), status(item.status)
      ]), "По этим условиям заявок нет.");
  }
  filters.addEventListener("change", draw);
  draw();
}, { roles: ["staff", "admin"], workspace: true });
