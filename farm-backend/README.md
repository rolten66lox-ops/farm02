# 🌾 Фермерский магазин — Полная документация

## Архитектура

```
farm-shop/          ← Статический фронтенд (HTML/CSS/JS)
farm-backend/       ← REST API (Node.js + Express)
  └── PostgreSQL    ← База данных (Docker)
  └── pgAdmin       ← Веб-интерфейс БД (Docker)
```

---

## Быстрый старт

### 1. Запустить базу данных и pgAdmin

```bash
cd farm-backend
docker compose up -d
```

После запуска:
- **PostgreSQL** → `localhost:5432`
- **pgAdmin** → http://localhost:5050
  - Email: `admin@farm.ru`
  - Пароль: `admin123`
  - Сервер уже подключён автоматически

### 2. Настроить переменные окружения

```bash
cp .env.example .env
# Отредактируйте .env если нужно изменить пароли
```

### 3. Установить зависимости и запустить бэкенд

```bash
npm install
npm run dev       # с авто-перезапуском (nodemon)
# или
npm start         # без авто-перезапуска
```

API будет доступен на http://localhost:3001

### 4. Открыть фронтенд

```bash
cd farm-shop
# Открыть через Live Server (VS Code) или любой статический сервер:
npx serve .
# → http://localhost:5500 (или другой порт)
```

---

## API Reference

### Авторизация
| Метод | URL | Описание |
|-------|-----|----------|
| POST | `/api/auth/register` | Регистрация |
| POST | `/api/auth/login` | Вход |
| GET  | `/api/auth/me` | Профиль (требует токен) |
| PUT  | `/api/auth/me` | Обновить профиль |
| PUT  | `/api/auth/password` | Сменить пароль |

### Товары
| Метод | URL | Описание |
|-------|-----|----------|
| GET  | `/api/products` | Список товаров |
| GET  | `/api/products?category=dairy` | Фильтр по категории |
| GET  | `/api/products?sort=price_asc&min=100&max=500` | Сортировка и цена |
| GET  | `/api/products/:id` | Один товар |
| GET  | `/api/products/categories/list` | Список категорий |
| POST | `/api/products` | Создать товар (admin) |
| PUT  | `/api/products/:id` | Обновить товар (admin) |
| DELETE | `/api/products/:id` | Деактивировать (admin) |

### Заказы
| Метод | URL | Описание |
|-------|-----|----------|
| POST | `/api/orders` | Создать заказ |
| GET  | `/api/orders/my` | Мои заказы |
| GET  | `/api/orders/:id` | Детали заказа |
| GET  | `/api/orders` | Все заказы (admin) |
| PATCH | `/api/orders/:id/status` | Сменить статус (admin) |

### Администрирование
| Метод | URL | Описание |
|-------|-----|----------|
| GET | `/api/admin/stats` | Статистика |
| GET | `/api/admin/users` | Список пользователей |
| PATCH | `/api/admin/users/:id` | Изменить пользователя |
| GET | `/api/admin/top-products` | Топ товаров |

### Авторизация в запросах

```http
Authorization: Bearer <токен из /api/auth/login>
```

---

## Тестовый пользователь (admin)

```
Email: admin@farm.ru
Пароль: admin123
```

---

## Структура базы данных

| Таблица | Описание |
|---------|----------|
| `categories` | Категории товаров |
| `products` | Товары с ценами и остатком |
| `users` | Пользователи + роли (customer/admin) |
| `orders` | Заказы |
| `order_items` | Позиции заказов |

---

## pgAdmin — работа с БД

1. Открыть http://localhost:5050
2. Войти: `admin@farm.ru` / `admin123`
3. Слева: **Servers → Farm Shop (local) → Databases → farm_shop → Schemas → public → Tables**
4. Правый клик на таблице → **View/Edit Data → All Rows**

### Полезные запросы для pgAdmin

```sql
-- Все заказы с деталями
SELECT * FROM orders_detailed ORDER BY created_at DESC;

-- Остатки на складе
SELECT name, stock, price FROM products WHERE is_active=true ORDER BY stock ASC;

-- Статистика по категориям
SELECT c.name, COUNT(p.id) AS товаров, ROUND(AVG(p.price),0) AS средняя_цена
FROM categories c LEFT JOIN products p ON p.category_id=c.id
GROUP BY c.name;
```

---

## Деплой на сервер

### Фронтенд (Netlify / Vercel / Cloudflare Pages)
Загрузить папку `farm-shop/` — файлы `_redirects` и `vercel.json` уже есть.
Изменить `API_BASE` в `js/api.js` на URL вашего бэкенда.

### Бэкенд (Railway / Render / VPS)
```bash
# На сервере:
git clone ...
cd farm-backend
cp .env.example .env   # заполнить реальные данные
npm install
npm start
```

### PostgreSQL в облаке
Можно использовать [Supabase](https://supabase.com), [Neon](https://neon.tech), или [Railway Postgres](https://railway.app).
Просто обновить `DB_*` переменные в `.env`.

---

## Файловая структура

```
farm-backend/
├── server.js              ← Точка входа
├── package.json
├── .env.example           ← Переименовать в .env
├── docker-compose.yml     ← Postgres + pgAdmin
├── config/
│   └── db.js              ← Пул соединений
├── middleware/
│   └── auth.js            ← JWT middleware
├── routes/
│   ├── auth.js            ← /api/auth/*
│   ├── products.js        ← /api/products/*
│   ├── orders.js          ← /api/orders/*
│   └── admin.js           ← /api/admin/*
└── db/
    ├── schema.sql         ← Схема БД
    ├── seed.sql           ← Начальные данные
    └── pgadmin_servers.json
```
