import { read } from "../db.js";
import { escape } from "../ui.js";

const preferred = ["wheat", "chickpea", "sunflower"];
const photoURLs = new WeakMap();

export async function catalog() {
  const { products, lots } = await read("products", "lots");
  return products.filter(product => product.visible && !product.archived).map(product => ({
    ...product, available: !product.demoOnly && lots.some(lot => lot.product === product.id && lot.kg > lot.reserved)
  })).sort((a, b) => {
    const order = id => preferred.includes(id) ? preferred.indexOf(id) : preferred.length;
    return order(a.id) - order(b.id) || a.name.localeCompare(b.name, "ru");
  });
}

export function picture(product) {
  if (product.photo instanceof Blob) {
    if (!photoURLs.has(product.photo)) photoURLs.set(product.photo, URL.createObjectURL(product.photo));
    return photoURLs.get(product.photo);
  }
  return product.image ? `assets/images/${encodeURIComponent(product.image)}.jpg` : "";
}

export function productPhoto(product, alt = "", lazy = false) {
  const url = picture(product);
  return url
    ? `<img src="${escape(url)}" alt="${escape(alt)}" width="640" height="420"${lazy ? ' loading="lazy"' : ""}>`
    : '<span class="product-placeholder">Фото пока нет</span>';
}

export function availability(product) {
  return product.available
    ? '<span class="crop-tag crop-tag-stock">В наличии</span>'
    : '<span class="crop-tag">Под запрос</span>';
}

export function cards(products) {
  if (!products.length) return '<p class="empty">Продукция по этим условиям не найдена.</p>';
  return `<div class="product-grid">${products.map(product => `
    <article class="product-card">
      <a class="product-media" href="product.html?id=${encodeURIComponent(product.id)}" aria-label="${escape(product.name)}">
        ${productPhoto(product, "", true)}
        ${availability(product)}
      </a>
      <div class="product-info">
        <span class="category">${escape(product.group)}</span>
        <h3>${escape(product.name)}</h3>
        <a class="product-link" href="product.html?id=${encodeURIComponent(product.id)}">Подробнее <span aria-hidden="true">↗</span></a>
      </div>
    </article>`).join("")}</div>`;
}
