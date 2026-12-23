import { transaction } from "./db.js";

const SESSION_KEY = "pindych-user";

export async function credentials(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: [...salt], hash: await derive(password, salt) };
}

async function derive(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new Uint8Array(salt), iterations: 210000, hash: "SHA-256" }, key, 256
  );
  return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function currentUser() {
  const id = sessionStorage.getItem(SESSION_KEY);
  if (!id) return null;
  const user = await transaction(["users"], "readonly", data => data.get("users", id));
  if (user && user.active) return user;
  signOut();
  return null;
}

export async function signIn(email, password) {
  const id = email.trim().toLowerCase();
  const user = await transaction(["users"], "readonly", data => data.get("users", id));
  if (!user?.active || user.hash !== await derive(password, user.salt)) {
    throw new Error("Проверьте email и пароль.");
  }
  sessionStorage.setItem(SESSION_KEY, id);
  return user;
}

export function signOut() {
  sessionStorage.removeItem(SESSION_KEY);
}

export function destination(user) {
  return user.role === "buyer" ? "account.html" : "dashboard.html";
}

export async function createUser(fields, actor) {
  const role = actor ? "staff" : "buyer";
  const id = fields.email.trim().toLowerCase();
  if (!fields.name.trim() || !id || fields.password.length < 8) {
    throw new Error("Укажите имя, email и пароль от 8 символов.");
  }
  if (role === "buyer" && (!fields.company.trim() || !fields.phone.trim())) {
    throw new Error("Укажите компанию и телефон.");
  }
  const secret = await credentials(fields.password);
  await transaction(["users"], "readwrite", async data => {
    if (actor) await authorize(data, actor, ["admin"]);
    if (await data.get("users", id)) throw new Error("Этот email уже зарегистрирован.");
    await data.add("users", {
      id, role, active: true, name: fields.name.trim(), company: fields.company?.trim() || "",
      phone: fields.phone?.trim() || "", ...secret
    });
  });
}

export async function authorize(data, actor, roles) {
  const user = await data.get("users", actor);
  if (!user?.active || !roles.includes(user.role) || actor !== sessionStorage.getItem(SESSION_KEY)) {
    throw new Error("Эта операция недоступна для текущей учётной записи.");
  }
  return user;
}

export async function toggleStaff(actor, id) {
  await transaction(["users"], "readwrite", async data => {
    await authorize(data, actor, ["admin"]);
    const user = await data.get("users", id);
    if (user?.role !== "staff") throw new Error("Выберите сотрудника.");
    await data.put("users", { ...user, active: !user.active });
  });
}
