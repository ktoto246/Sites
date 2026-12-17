import { credentials } from "./auth.js";
import { transaction } from "./db.js";

export const demoAccounts = [
  { id: "buyer@demo.example", role: "buyer", name: "Анна Морозова", company: "ООО «Зерновой союз»", phone: "+7 900 000-00-01", label: "Покупатель" },
  { id: "staff@demo.example", role: "staff", name: "Алексей Орлов", label: "Сотрудник" },
  { id: "admin@demo.example", role: "admin", name: "Администратор", label: "Администратор" }
];

export const demoPassword = "Harvest26";
const products = [
  { id: "wheat", name: "Озимая пшеница", group: "Зерновые", image: "wheat", description: "Продовольственная пшеница для переработки. Класс, показатели качества и объём уточняются по партии." },
  { id: "chickpea", name: "Нут", group: "Зернобобовые", image: "chickpea", description: "Нут на пищевые цели. Калибр, влажность и другие показатели согласовываются по конкретной партии." },
  { id: "sunflower", name: "Подсолнечник", group: "Масличные", image: "sunflower", description: "Семена подсолнечника для переработки. Параметры партии и условия поставки уточняются по заявке." },
  { id: "barley", name: "Яровой ячмень", group: "Зерновые", image: "barley", demoOnly: true, description: "Зерно ярового ячменя. В оптовой заявке можно указать назначение, требования к влажности и объёму партии." },
  { id: "field-pea", name: "Горох зерновой", group: "Зернобобовые", image: "field-pea", demoOnly: true, description: "Сухой зерновой горох. При подборе партии можно согласовать цвет, размер зерна и показатели качества." },
  { id: "rapeseed", name: "Рапс", group: "Масличные", image: "rapeseed", demoOnly: true, description: "Семена рапса для переработки. В предложении по партии можно указать влажность, сорную примесь и условия вывоза." },
  { id: "rye", name: "Рожь", group: "Зерновые", image: "rye", demoOnly: true, description: "Зерно ржи. При запросе можно указать требования к назначению зерна, влажности и чистоте партии." },
  { id: "oat", name: "Овёс", group: "Зерновые", image: "oat", demoOnly: true, description: "Овёс оптом. Объём, назначение и показатели зерна согласовываются в предложении по партии." },
  { id: "corn", name: "Кукуруза", group: "Зерновые", image: "corn", demoOnly: true, description: "Кукуруза на зерно. Для подбора партии можно указать назначение, объём и требования к влажности." },
  { id: "lentil", name: "Чечевица", group: "Зернобобовые", image: "lentil", demoOnly: true, description: "Сухая чечевица. Цвет, размер и качество зерна можно уточнить в заявке на партию." },
  { id: "soy", name: "Соя", group: "Масличные", image: "soy", demoOnly: true, description: "Соевые бобы для переработки. Показатели качества и условия поставки согласовываются по заявке." },
  { id: "flax", name: "Лён масличный", group: "Масличные", image: "flax", demoOnly: true, description: "Семена масличного льна. При подборе партии уточняются объём, состояние семян и способ вывоза." }
];
const sites = [
  { id: "demo-zhuravka", name: "Склад «Журавка»", location: "с. Журавка, Еланский район" },
  { id: "demo-elan", name: "Склад «Елань»", location: "р. п. Елань, Волгоградская область" }
];

export async function seed() {
  const [initialized, existingAdmin] = await transaction(["settings", "users"], "readonly", data => Promise.all([
    data.get("settings", "catalog-initialized"), data.get("users", demoAccounts[2].id)
  ]));
  if (initialized) return;
  const users = existingAdmin ? [] : await Promise.all(demoAccounts.map(async account => ({
    ...account, active: true, ...await credentials(demoPassword)
  })));
  await transaction(["settings", "products", "users", "sites", "lots", "events"], "readwrite", async data => {
    if (await data.get("settings", "catalog-initialized")) return;
    const existing = new Set((await data.all("products")).map(product => product.id));
    for (const product of products) {
      if (!existing.has(product.id)) await data.add("products", { ...product, visible: true });
    }
    await data.add("settings", { id: "catalog-initialized" });
    if (!users.length) return;
    for (const user of users) await data.add("users", user);
    for (const site of sites) await data.add("sites", site);
    const startingLots = [
      ["ПШ-26-01", "wheat", "demo-elan", 110000, "Влажность 13,1%"],
      ["НТ-26-01", "chickpea", "demo-zhuravka", 190000, "Пищевой нут, калибр 7–8 мм"],
      ["НТ-26-02", "chickpea", "demo-zhuravka", 240000, "Пищевой нут, калибр 8–9 мм"],
      ["ПС-26-01", "sunflower", "demo-elan", 140000, "Влажность 7,5%"]
    ];
    const date = new Date().toISOString();
    for (const [id, product, site, kg, quality] of startingLots) {
      await data.add("lots", { id, product, site, kg, reserved: 0, year: 2026, date, quality, declaration: "" });
      await data.add("events", { id: crypto.randomUUID(), type: "receipt", lot: id, kg, date, actor: users[2].id });
    }
  });
}
