import { boot, field, main, option } from "../ui.js";
import { cards, catalog } from "./public-catalog.js";

boot(async () => {
  const products = await catalog();
  const groups = [...new Set(products.map(product => product.group))].sort((a, b) => a.localeCompare(b, "ru"));
  main.innerHTML = `<section class="catalog-banner"><div class="container">
    <h1>Каталог продукции</h1>
    <p>Зерновые, зернобобовые и масличные культуры для оптовых заявок.</p>
  </div></section>
  <div class="container page catalog-page">
    <form class="filter-bar catalog-filters" id="catalog-filter">
      ${field("Поиск по культуре", '<input type="search" name="search" placeholder="Например, пшеница">')}
      ${field("Группа", '<select name="group">' + option("", "Все группы") + groups.map(group => option(group, group)).join("") + '</select>')}
      ${field("Доступность", '<select name="availability">' + option("all", "Вся продукция") + option("stock", "Есть в наличии") + '</select>')}
    </form>
    <p id="catalog-count" role="status" class="catalog-count"></p>
    <div id="products"></div>
  </div>`;
  const filter = document.querySelector("#catalog-filter");
  const output = document.querySelector("#products");
  const count = document.querySelector("#catalog-count");
  filter.addEventListener("submit", event => event.preventDefault());
  function render() {
    const { search, group, availability } = filter.elements;
    const term = search.value.trim().toLocaleLowerCase("ru");
    const matches = products.filter(product =>
      product.name.toLocaleLowerCase("ru").includes(term) &&
      (!group.value || group.value === product.group) &&
      (availability.value !== "stock" || product.available)
    );
    count.textContent = "Показано " + matches.length + " из " + products.length;
    output.innerHTML = cards(matches);
  }
  filter.addEventListener("input", render);
  render();
});
