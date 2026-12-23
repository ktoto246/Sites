import { boot, main } from "../ui.js";
import { cards, catalog } from "./public-catalog.js";

boot(async () => {
  main.innerHTML = `<section class="hero">
    <div class="hero-image" role="img" aria-label="Комбайн на уборке пшеницы"></div>
    <div class="container hero-content">
      <p class="region"><span aria-hidden="true"></span> Волгоградская область</p>
      <h1>Урожай<br>Еланского района</h1>
      <p class="hero-copy">Озимая пшеница, нут и подсолнечник оптом от фермерского хозяйства.</p>
      <a class="button primary" href="catalog.html">Смотреть продукцию <span aria-hidden="true">↗</span></a>
    </div>
  </section>
  <section class="container crop-section" aria-labelledby="crops">
    <div class="section-title"><div><h2 id="crops">Что мы выращиваем</h2></div><a class="text-link" href="catalog.html">Весь каталог <span aria-hidden="true">↗</span></a></div>
    ${cards((await catalog()).filter(product => !product.demoOnly).slice(0, 3))}
  </section>
  <section class="process"><div class="container process-grid">
    <div><h2>Как купить оптом</h2><p>Цена и показатели качества зависят от выбранной партии.</p></div>
    <ol><li><strong>Запросите цену</strong><span>Выберите культуру и укажите нужный объём.</span></li>
      <li><strong>Согласуйте условия</strong><span>Хозяйство предложит партию, цену и дату отгрузки.</span></li>
      <li><strong>Получите продукцию</strong><span>После согласования хозяйство зарезервирует объём.</span></li></ol>
  </div></section>
  <section class="container contact-section" id="contacts">
    <div><h2>О хозяйстве</h2><p>ИП, глава КФХ Юрий Николаевич Пиндыч</p></div>
    <div><p>Волгоградская область, Еланский район, р. п. Елань</p>
      <a class="text-link" href="catalog.html">Оставить оптовую заявку <span aria-hidden="true">↗</span></a></div>
  </section>`;
});
