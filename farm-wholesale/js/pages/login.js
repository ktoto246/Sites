import { destination, signIn } from "../auth.js";
import { demoAccounts, demoPassword } from "../seed.js";
import { boot, errorBox, field, handle, main, query, safeNext, takeNotice } from "../ui.js";

boot(user => {
  const next = safeNext(query.get("next"));
  if (user) {
    location.replace(user.role === "buyer" && next ? next : destination(user));
    return;
  }
  main.innerHTML = `<section class="container auth-layout">
    <div class="auth-aside"><p class="region"><span></span> КФХ Пиндыча</p><h2>Оптовые поставки</h2>
      <p>Войдите, чтобы отправить запрос, посмотреть предложение хозяйства и узнать статус отгрузки.</p></div>
    <div class="auth-form"><h1>Вход</h1>${takeNotice()}
      <form id="login" class="stack">
        ${field("Email", '<input name="email" type="email" autocomplete="username" required>')}
        ${field("Пароль", '<input name="password" type="password" autocomplete="current-password" required>')}
        ${errorBox}<button class="button primary" type="submit">Войти</button>
      </form>
      <p>Впервые здесь? <a class="text-link" href="register.html${next ? "?next=" + encodeURIComponent(next) : ""}">Создать аккаунт</a></p>
      <form id="role-login" class="role-login">
        <p>Вход по роли</p>
        <div class="role-buttons">${demoAccounts.map((account, index) => `<button type="submit" class="button small outline" value="${index}">${account.label}</button>`).join("")}</div>
        ${errorBox}
      </form>
    </div></section>`;
  async function enter(email, password) {
    const account = await signIn(email, password);
    location.href = account.role === "buyer" && next ? next : destination(account);
  }
  handle(document.querySelector("#login"), fields => enter(fields.email, fields.password));
  handle(document.querySelector("#role-login"), (_, button) => {
    const account = demoAccounts[Number(button.value)];
    return enter(account.id, demoPassword);
  });
});
