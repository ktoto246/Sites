import { createUser, destination, signIn } from "../auth.js";
import { boot, errorBox, field, handle, main, query, safeNext } from "../ui.js";

boot(user => {
  const next = safeNext(query.get("next"));
  if (user) {
    location.replace(user.role === "buyer" && next ? next : destination(user));
    return;
  }
  main.innerHTML = `<section class="container auth-layout">
    <div class="auth-aside"><p class="region"><span></span> КФХ Пиндыча</p><h2>Кабинет покупателя</h2>
      <p>Укажите контакт для согласования партии и условий вывоза.</p></div>
    <div class="auth-form"><h1>Регистрация</h1>
      <form id="register" class="stack">
        ${field("Имя и фамилия", '<input name="name" autocomplete="name" maxlength="100" required>')}
        ${field("Компания или ИП", '<input name="company" autocomplete="organization" maxlength="150" required>')}
        ${field("Телефон", '<input name="phone" type="tel" autocomplete="tel" maxlength="30" required>')}
        ${field("Email", '<input name="email" type="email" autocomplete="username" maxlength="150" required>')}
        ${field("Пароль от 8 символов", '<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required>')}
        ${errorBox}<button class="button primary">Создать аккаунт</button>
      </form><p>Уже есть аккаунт? <a class="text-link" href="login.html${next ? "?next=" + encodeURIComponent(next) : ""}">Войти</a></p>
    </div></section>`;
  handle(document.querySelector("#register"), async fields => {
    await createUser(fields);
    await signIn(fields.email, fields.password);
    location.href = next || "account.html";
  });
});
