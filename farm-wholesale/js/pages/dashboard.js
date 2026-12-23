import { read } from "../db.js";
import { activity, movementByProduct } from "../services/statistics.js";
import { totals } from "../services/warehouse.js";
import { boot, date, escape, field, main, metrics, query, sectionTitle, status, table, takeNotice, today, weight } from "../ui.js";
import { bindActions, requestDetail } from "./request-detail.js";

const account = document.body.dataset.page === "account";

boot(async user => {
  const { products, requests, lots, events } = await read("products", "requests", "lots", "events");
  const product = id => products.find(item => item.id === id);
  const visible = requests.filter(request => !account || request.buyer === user.id)
    .sort((a, b) => b.number - a.number);
  const stats = activity(visible);
  if (account && query.has("id")) {
    const selected = visible.find(item => item.id === query.get("id"));
    main.innerHTML = `<div class="container page narrow">
      <a href="account.html" class="text-link">← Все мои заявки</a>${takeNotice()}
      ${selected ? requestDetail(selected, product(selected.product), { user }) : '<h1>Заявка не найдена</h1>'}
    </div>`;
    if (selected) bindActions(main, user, selected);
    return;
  }

  if (account) {
    main.innerHTML = `<div class="container page">
      ${sectionTitle("Мои заявки", escape(user.company), '<a class="button primary" href="request.html">Новая заявка</a>')}
      ${takeNotice()}
      ${metrics([["Открытые заявки", stats.active], ["Ждут ответа", stats.offered], ["Отгружено", weight(stats.shipped)]])}
      <section class="panel"><h2>История заявок</h2>
        ${table(["Заявка", "Культура", "Запрошено", "Дата", "Статус"], visible.map(request => [
          '<a class="text-link" href="account.html?id=' + encodeURIComponent(request.id) + '">№ ' + request.number + '</a>',
          escape(product(request.product)?.name), weight(request.requested), date(request.date), status(request.status)
        ]), "У вас пока нет заявок. Выберите культуру в каталоге и запросите цену.")}</section></div>`;
    return;
  }

  const stock = totals(lots);
  const plan = request => request.plannedDate || request.offer.date;
  const upcoming = visible.filter(item => ["reserved", "partial"].includes(item.status))
    .sort((a, b) => plan(a).localeCompare(plan(b)));
  main.innerHTML = `<div class="container page">
    ${sectionTitle("Сводка хозяйства", "Оптовые заявки и запасы продукции", '<a class="button outline" href="index.html">Открыть сайт ↗</a>')}
    ${metrics([["Новые заявки", stats.new], ["Открытые заявки", stats.active], ["На складе", weight(stock.stock)], ["В резерве", weight(stock.reserved)]])}
    <section class="panel"><div class="panel-heading"><h2>Остатки по культурам</h2><a class="text-link" href="warehouse.html">К складу ↗</a></div>
      ${table(["Культура", "На складе", "В резерве", "Доступно"], products.map(item => {
        const values = totals(lots.filter(lot => lot.product === item.id));
        return [escape(item.name), weight(values.stock), weight(values.reserved), weight(values.free)];
      }))}</section>
    <section class="panel"><div class="panel-heading"><h2>План отгрузок</h2><a href="requests.html" class="text-link">Все заявки ↗</a></div>
      ${table(["Заявка", "Культура", "Покупатель", "Плановая дата", "Остаток резерва"], upcoming.map(request => [
        '<a class="text-link" href="requests.html?id=' + encodeURIComponent(request.id) + '">№ ' + request.number + '</a>',
        escape(product(request.product)?.name), escape(request.contact.company),
        date(plan(request)) + (plan(request) < today() ? '<br><span class="status status-closed">Просрочена</span>' : ""), weight(request.remaining)
      ]), "Активных резервов и запланированных отгрузок пока нет.")}</section>
    ${user.role === "admin" ? `<section class="panel"><div class="panel-heading"><h2>Отчёт за период</h2>
      ${field("Период", '<select id="period"><option value="30">Последние 30 дней</option><option value="7">Последние 7 дней</option><option value="all">Всё время</option></select>')}</div>
      <div id="movement" aria-live="polite"></div></section>` : ""}
  </div>`;

  const period = document.querySelector("#period");
  if (period) {
    const report = () => {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      since.setDate(since.getDate() - (Number(period.value) - 1));
      const begin = period.value === "all" ? "" : since.toISOString();
      const rows = movementByProduct(products, lots, events, begin);
      const max = Math.max(1, ...rows.flatMap(item => [item.received, item.shipped]));
      const bar = kg => '<div class="bar-line"><span>' + weight(kg) + '</span><span class="bar" aria-hidden="true" style="--percent:' + (kg / max * 100) + '%"></span></div>';
      document.querySelector("#movement").innerHTML =
        table(["Культура", "Запрошено", "Поступило", "Отгружено", "Пересчёт"], rows.map((item, index) => [
          escape(item.name), weight(visible.filter(request => request.date >= begin && request.product === products[index].id)
            .reduce((sum, request) => sum + request.requested, 0)), bar(item.received), bar(item.shipped),
          (item.adjusted > 0 ? "+" : "") + weight(item.adjusted)
        ])) + table(["Текущий статус", "Заявок создано за период"], Object.entries(statusLabels(visible, begin)));
    };
    period.addEventListener("change", report);
    report();
  }
}, { roles: account ? ["buyer"] : ["staff", "admin"], workspace: true });

function statusLabels(requests, since) {
  const counts = {};
  for (const request of requests.filter(item => item.date >= since)) {
    const label = status(request.status);
    counts[label] = (counts[label] || 0) + 1;
  }
  return counts;
}
