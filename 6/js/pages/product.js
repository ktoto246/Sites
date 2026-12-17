import { boot, escape, main, query } from "../ui.js";
import { catalog, productPhoto } from "./public-catalog.js";

const credits = {
  chickpea: ["Eitan f, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:Chickpea_grains.jpg"],
  barley: ["Fer ID, Pexels", "https://www.pexels.com/photo/32565433/"],
  "field-pea": ["MOHD ADNAN KHAN, Pexels", "https://www.pexels.com/photo/14965274/"],
  rapeseed: ["Mark Stebnicki, Pexels", "https://www.pexels.com/photo/21711147/"],
  rye: ["Dominik Gawlik, Pexels", "https://www.pexels.com/photo/12896114/"],
  oat: ["Emre Ateşoğlu, Pexels", "https://www.pexels.com/photo/17167611/"],
  corn: ["Sóc Năng Động, Pexels", "https://www.pexels.com/photo/38108929/"],
  lentil: ["Mustafa Akın, Pexels", "https://www.pexels.com/photo/36021103/"],
  soy: ["Amy Wilson, CSIRO", "https://commons.wikimedia.org/wiki/File:CSIRO_ScienceImage_3272_Soybeans.jpg", "https://creativecommons.org/licenses/by/3.0/"],
  flax: ["Eva Bronzini, Pexels", "https://www.pexels.com/photo/5987873/"]
};

boot(async () => {
  const product = (await catalog()).find(item => item.id === query.get("id"));
  const backlink = '<a class="text-link" href="catalog.html">← Каталог продукции</a>';
  if (!product) {
    main.innerHTML = '<div class="container page">' + backlink + '<h1>Культура не найдена</h1></div>';
    return;
  }
  const credit = product.image && !product.photo && Object.hasOwn(credits, product.id) ? credits[product.id] : null;
  main.innerHTML = `<div class="container page">
    ${backlink}
    <article class="product-detail">
      ${productPhoto(product, product.name)}
      <div><p class="category">${escape(product.group)}</p><h1>${escape(product.name)}</h1>
        <p>${escape(product.description)}</p>
        <dl class="details"><div><dt>Доступность</dt><dd>${product.available ? "Есть в наличии" : "Под запрос"}</dd></div>
          <div><dt>Цена</dt><dd>По запросу</dd></div><div><dt>Условия вывоза</dt><dd>По согласованию</dd></div></dl>
        <a class="button primary" href="request.html?product=${encodeURIComponent(product.id)}">Запросить цену <span aria-hidden="true">↗</span></a>
        ${credit ? '<p class="image-credit">Фото <a href="' + credit[1] + '">' + credit[0] + '</a>' +
          (credit[2] ? ' · <a href="' + credit[2] + '">CC BY 3.0</a>, уменьшено' : "") + '</p>' : ""}
      </div>
    </article></div>`;
});
