# БХБ — Балашовская хлебная база

Дипломный full-stack проект для автоматизации приёмки и обработки заявок клиентов хлебной базы, учёта услуг, движения заявок и финансовых показателей.

## Функциональность

| Роль | Возможности |
| --- | --- |
| Клиент | Регистрация, профиль, заявки, выбор культуры и услуг, отслеживание этапов, отметка оплаты и печать акта выполненных работ. |
| Диспетчер | Обработка заявок, изменение статусов, взвешивание, лабораторный контроль и расчёт услуг. |
| Администратор и менеджер | Панель управления заявками, статистика и финансовые показатели. |

## Технологии

- Backend — C# / .NET 10, ASP.NET Core Web API, Dapper, Microsoft.Data.SqlClient, Swagger.
- Frontend — HTML5, CSS3, Vanilla JavaScript, Bootstrap и Bootstrap Icons.
- База данных — Microsoft SQL Server, T-SQL.

## Архитектура

Статический интерфейс из каталога `Web/` обращается к REST API по адресу `http://localhost:5009/api`. API выполняет операции с SQL Server через Dapper. Обработка ролей в существующей реализации основана на данных пользователя, сохранённых клиентом, поэтому локальный запуск предназначен для демонстрации.

## Запуск

Понадобятся .NET 10 SDK, SQL Server и браузер. Для статического сайта можно использовать Python 3.

### 1. База данных

Откройте `full_db.sql` в SQL Server Management Studio и выполните скрипт на тестовом экземпляре SQL Server. Он создаёт БД `БАЛАШОВСКАЯХЛЕБНАЯБАЗА`, таблицы, справочники и демонстрационные записи.

**Внимание:** скрипт удаляет существующую одноимённую БД перед её созданием.

В `WebApplication2/WebApplication2/appsettings.json` настройте строку `ConnectionStrings:DefaultConnection` для своего экземпляра SQL Server. Можно переопределить её через переменную окружения `ConnectionStrings__DefaultConnection`.

### 2. Backend

Из папки этого проекта выполните:

```bash
cd WebApplication2/WebApplication2
dotnet restore
dotnet run --launch-profile http
```

API доступно по адресу http://localhost:5009/api, Swagger UI — http://localhost:5009/swagger/index.html.

### 3. Frontend

В отдельном терминале из папки проекта выполните:

```bash
cd Web
python -m http.server 8000
```

Откройте http://localhost:8000/login.html. Демонстрационные учётные записи содержатся в `full_db.sql`.

## Основные маршруты API

| Метод и путь | Назначение |
| --- | --- |
| `POST /api/auth/login` | Вход пользователя |
| `POST /api/auth/register` | Регистрация |
| `GET /api/auth/profile/{id}` | Профиль |
| `GET /api/requests` | Список заявок |
| `POST /api/requests` | Создание заявки |
| `PUT /api/requests/{id}/status` | Обновление статуса |
| `PUT /api/requests/{id}/weighing` | Результаты взвешивания |
| `PUT /api/requests/{id}/lab` | Лабораторные данные |
| `GET /api/references/crops` | Справочник культур |
| `GET /api/services` | Перечень услуг |
| `GET /api/finance/stats` | Финансовая статистика |

## Структура

- `Web/` — страницы клиента, диспетчера, администрации, входа и профиля, CSS и JavaScript.
- `WebApplication2/WebApplication2.sln` — решение Visual Studio.
- `WebApplication2/WebApplication2/Controllers/` — API контроллеры.
- `WebApplication2/WebApplication2/DTOs/`, `Models/` — модели запросов и данных.
- `full_db.sql` — схема базы данных, справочники и тестовые записи.
