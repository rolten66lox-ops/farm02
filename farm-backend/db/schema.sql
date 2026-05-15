-- ============================================================
-- СХЕМА БАЗЫ ДАННЫХ — Фермерский магазин
-- ============================================================

-- Расширения
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── КАТЕГОРИИ ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  slug       VARCHAR(50)  UNIQUE NOT NULL,  -- 'dairy', 'meat', ...
  name       VARCHAR(100) NOT NULL,
  icon       VARCHAR(10),
  description TEXT,
  sort_order  INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── ТОВАРЫ ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
  id            SERIAL PRIMARY KEY,
  category_id   INT REFERENCES categories(id) ON DELETE SET NULL,
  name          VARCHAR(200) NOT NULL,
  description   TEXT,
  price         NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  unit          VARCHAR(50),               -- '1 л', '500 г', ...
  image_url     TEXT,
  stock         INT DEFAULT 0 CHECK (stock >= 0),
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Автообновление updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── ПОЛЬЗОВАТЕЛИ ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name          VARCHAR(200),
  phone         VARCHAR(30),
  address       TEXT,
  role          VARCHAR(20) DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── ЗАКАЗЫ ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
  id              SERIAL PRIMARY KEY,
  user_id         INT REFERENCES users(id) ON DELETE SET NULL,
  status          VARCHAR(30) DEFAULT 'pending'
                    CHECK (status IN ('pending','confirmed','processing','shipped','delivered','cancelled')),
  delivery_type   VARCHAR(20) DEFAULT 'delivery' CHECK (delivery_type IN ('delivery','pickup')),
  delivery_address TEXT,
  payment_method  VARCHAR(20) DEFAULT 'cash' CHECK (payment_method IN ('cash','card','online')),
  total_amount    NUMERIC(10,2) NOT NULL,
  customer_name   VARCHAR(200),
  customer_phone  VARCHAR(30),
  customer_email  VARCHAR(255),
  comment         TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── ПОЗИЦИИ ЗАКАЗА ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_items (
  id          SERIAL PRIMARY KEY,
  order_id    INT REFERENCES orders(id) ON DELETE CASCADE,
  product_id  INT REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(200) NOT NULL,   -- snapshot имени на момент заказа
  price       NUMERIC(10,2) NOT NULL,   -- snapshot цены на момент заказа
  quantity    INT NOT NULL CHECK (quantity > 0),
  subtotal    NUMERIC(10,2) GENERATED ALWAYS AS (price * quantity) STORED
);

-- ── ИНДЕКСЫ ─────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_products_category   ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_active     ON products(is_active);
CREATE INDEX IF NOT EXISTS idx_orders_user         ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status       ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order   ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_users_email         ON users(email);

-- ── VIEW: заказы с деталями ─────────────────────────────────
CREATE OR REPLACE VIEW orders_detailed AS
SELECT
  o.id,
  o.status,
  o.delivery_type,
  o.delivery_address,
  o.payment_method,
  o.total_amount,
  o.customer_name,
  o.customer_phone,
  o.customer_email,
  o.comment,
  o.created_at,
  u.email AS user_email,
  u.name  AS user_name,
  (SELECT json_agg(json_build_object(
    'product_name', oi.product_name,
    'price', oi.price,
    'quantity', oi.quantity,
    'subtotal', oi.subtotal
  ))
   FROM order_items oi WHERE oi.order_id = o.id
  ) AS items
FROM orders o
LEFT JOIN users u ON u.id = o.user_id;
