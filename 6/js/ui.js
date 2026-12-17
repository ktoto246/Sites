import { currentUser, destination, signOut } from "./auth.js";
import { demoAccounts, seed } from "./seed.js";
import { localDay, statuses } from "./services/requests.js";

export const main = document.querySelector("#main");
export const query = new URLSearchParams(location.search);
const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });
const currency = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 2 });
const dates = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium" });
const timestamp = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" });
export const weight = kg => number.format((kg || 0) / 1000) + " т";
export const money = cents => currency.format(cents / 100);
export const date = value => value ? dates.format(new Date(value.length === 10 ? value + "T12:00:00" : value)) : "—";
export const time = value => timestamp.format(new Date(value));
export const today = localDay;
export const accountEmail = id => demoAccounts.some(account => account.id === id) ? "" : id;
export const escape = value => String(value ?? "").replace(/[&<>"']/g, char => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]
));
export const status = value => `<span class="status status-${escape(value)}">${escape(statuses[value])}</span>`;
export const sectionTitle = (title, description = "", action = "") => `
  <header class="section-title"><div><h1>${title}</h1>${description ? '<p>' + description + '</p>' : ''}</div>${action}</header>`;

export function safeNext(value) {
  return /^request\.html(?:\?product=[a-z0-9-]{1,60})?$/.test(value || "") ? value : "";
}

export function option(value, label, selected) {
  return `<option value="${escape(value)}"${selected === value ? " selected" : ""}>${escape(label)}</option>`;
}

export const field = (label, input) => `<label class="field"><span>${label}</span>${input}</label>`;
export const errorBox = '<p class="form-error" role="alert" hidden></p>';

export function handle(form, callback) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    const error = form.querySelector(".form-error");
    error.hidden = true;
    const fields = Object.fromEntries(new FormData(form));
    if (button) button.disabled = true;
    try {
      await callback(fields, button);
    } catch (failure) {
      error.textContent = failure.message || "Операция не выполнена.";
      error.hidden = false;
    } finally {
      if (button) button.disabled = false;
    }
  });
}

export function notify(message) {
  sessionStorage.setItem("pindych-notice", message);
}

export function takeNotice() {
  const message = sessionStorage.getItem("pindych-notice");
  sessionStorage.removeItem("pindych-notice");
  return message ? `<p class="notice" role="status">${escape(message)}</p>` : "";
}

export function table(headers, rows, empty = "Записей пока нет.") {
  if (!rows.length) return `<p class="empty">${empty}</p>`;
  return `<div class="table-wrap"><table><thead><tr>${headers.map(cell => '<th scope="col">' + cell + '</th>').join("")}</tr></thead>
    <tbody>${rows.map(row => '<tr>' + row.map(cell => '<td>' + cell + '</td>').join("") + '</tr>').join("")}</tbody></table></div>`;
}

export function metrics(items) {
  return `<div class="metrics">${items.map(([label, value]) => '<div><span>' + label + '</span><strong>' + value + '</strong></div>').join("")}</div>`;
}

const brand = `<a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span>КФХ Пиндыча<small>Еланский район</small></span></a>`;

function frame(user, workspace) {
  document.body.classList.toggle("workspace", workspace);
  const active = document.body.dataset.page;
  const navigation = workspace && user?.role !== "buyer"
    ? [["dashboard", "Сводка"], ["requests", "Заявки"], ["warehouse", "Склад"], ...(user?.role === "admin" ? [["admin", "Управление"]] : [])]
    : [["index", "Главная"], ["catalog", "Продукция"], ["index#contacts", "Контакты"]];
  const links = navigation.map(([path, label]) => {
    const href = path.replace("#", ".html#") + (path.includes("#") ? "" : ".html");
    const selected = path === active ? ' aria-current="page"' : "";
    return `<a href="${href}"${selected}>${label}</a>`;
  }).join("");

  document.querySelector("#site-header").innerHTML = `<header class="site-header"><div class="container header-row">
    ${brand}<nav aria-label="Основная навигация">${links}</nav>
    <div class="header-actions">${user ?
      (workspace ? `<span class="who">${escape(user.name)}</span><button type="button" id="sign-out" class="button small outline">Выйти</button>`
        : `<a class="button small outline" href="${destination(user)}">Мой кабинет</a>`)
      : '<a class="button small outline" href="login.html">Войти <span aria-hidden="true">↗</span></a>'}</div>
  </div></header>`;
  document.querySelector("#sign-out")?.addEventListener("click", () => {
    signOut();
    location.href = "index.html";
  });
  document.querySelector("#site-footer").innerHTML = `<footer class="site-footer"><div class="container footer-row">
    ${brand}<span>Волгоградская область, р. п. Елань</span>
    <a href="index.html#contacts">О хозяйстве</a>
  </div></footer>`;
}

export async function boot(draw, { roles, workspace = false } = {}) {
  try {
    await seed();
    const user = await currentUser();
    if (roles && !user) {
      const next = safeNext(location.pathname.split("/").pop() + location.search);
      location.replace(next ? "login.html?next=" + encodeURIComponent(next) : "login.html");
      return;
    }
    if (roles && !roles.includes(user.role)) {
      location.replace(destination(user));
      return;
    }
    frame(user, workspace);
    await draw(user);
  } catch (error) {
    console.error(error);
    const message = error.message.startsWith("Для обновления базы")
      ? error.message : "Откройте сайт через локальный сервер и обновите страницу.";
    main.innerHTML = '<div class="container page"><h1>Сайт не загрузился</h1><p>' + escape(message) + '</p></div>';
  }
}
