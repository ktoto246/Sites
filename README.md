# Web Projects

Коллекция веб-проектов в области автоматизации бизнес-процессов, электронной торговли, складского учёта и обслуживания техники. В репозитории представлены full-stack приложения на ASP.NET Core и демонстрационные клиентские системы на React и Vanilla JavaScript.

## Каталог проектов

| Проект | Назначение | Технологии |
| --- | --- | --- |
| [АгроСервис](./agro-service/) | Учёт техники, ремонта, технического обслуживания и запасных частей | ASP.NET Core MVC, .NET 10, EF Core, SQLite, Identity |
| [Семейный](./supermarket-sorting/) | Приёмка, сортировка продукции, контроль качества, уценка и списание | React, TypeScript, Vite, Tailwind CSS |
| [Семейный — отдельная копия](./supermarket-sorting-copy/) | Самостоятельная копия приложения сортировки | React, TypeScript, Vite, Tailwind CSS |
| [Стройка](./stroyka-store/) | Интернет-магазин стройматериалов, обработка заказов и доставка | HTML, CSS, JavaScript, localStorage |
| [Масло-сыродельный комбинат](./dairy-store/) | Магазин молочной продукции, склад, диспетчеризация и кабинет курьера | HTML, CSS, JavaScript, localStorage |
| [КФХ Пиндыча](./farm-wholesale/) | Оптовый каталог сельхозпродукции, заявки и складские операции | HTML, CSS, JavaScript, IndexedDB, Node.js |
| [Балкомхлебопродукт](./balkomhleboprodukt-warehouse/) | Складской учёт зерна и муки, производство и экспорт отчётов | HTML, CSS, JavaScript, localStorage |
| [Балашовская хлебная база](./balashov-grain-base/) | Дипломный проект управления заявками, услугами и финансовыми показателями | ASP.NET Core Web API, .NET 10, Dapper, SQL Server, Bootstrap |

В проекте «Семейный» также сохранена [версия с презентацией](./supermarket-sorting/presentation-version/).

## Технологический стек

- **Backend** — C#, .NET 10, ASP.NET Core MVC и Web API, Entity Framework Core, Dapper, ASP.NET Core Identity.
- **Frontend** — HTML5, CSS3, JavaScript, TypeScript, React, Bootstrap, Tailwind CSS.
- **Хранение данных** — Microsoft SQL Server, SQLite, IndexedDB, localStorage.
- **Инструменты разработки** — Git, Vite, npm, Node.js, Swagger, Visual Studio.

## Как запустить

Клонируйте репозиторий:

```bash
git clone https://github.com/ktoto246/Sites.git
cd Sites
```

Перейдите в папку интересующего проекта и следуйте его `README.md`. В каждом описании указаны назначение, возможности, технологии, структура и инструкция запуска. Для демонстрационных клиентских приложений предусмотрены локальные данные; для full-stack проектов описана настройка базы данных.
