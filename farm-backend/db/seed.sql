-- ============================================================
-- НАЧАЛЬНЫЕ ДАННЫЕ (seed) — синхронизировано с products.js
-- 25 товаров, ID 1–25, без дублей
-- ============================================================

-- ── Категории ───────────────────────────────────────────────
INSERT INTO categories (slug, name, icon, description, sort_order) VALUES
  ('dairy',      'Молочная продукция',     '🥛', 'Кормим наших коровок, чтобы вы всегда наслаждались свежей и вкусной продукцией. Никакого порошкового молока — только настоящее, живое.', 1),
  ('meat',       'Мясная продукция',       '🥩', 'Животные живут на свободном выгуле, питаются натуральными кормами. Мясо поступает прямо с фермы, без длительного хранения.',             2),
  ('grains',     'Крупы ирк. фермеры',    '🌾', 'Крупы от иркутских фермеров — выращены без химии, обработаны бережно, чтобы сохранить все полезные вещества.',                         3),
  ('fertilizer', 'Удобрения для растений', '🌱', 'Органические удобрения из нашего хозяйства. Огород зацветёт — и у вас будет 32 повода для улыбки!',                                    4)
ON CONFLICT (slug) DO NOTHING;

-- ── Сброс таблицы товаров ────────────────────────────────────
-- TRUNCATE сбрасывает данные и счётчик ID
-- CASCADE удаляет связанные order_items (важно при повторном запуске)
TRUNCATE products RESTART IDENTITY CASCADE;

-- ── Молочная продукция (id 1–6) ──────────────────────────────
INSERT INTO products (category_id, name, description, price, unit, image_url, stock) VALUES
  ((SELECT id FROM categories WHERE slug='dairy'), 'Молоко',          'Свежее фермерское молоко, 1 л',         150.00, '1 л',    'img/молоко.jpeg',   100),
  ((SELECT id FROM categories WHERE slug='dairy'), 'Масло сливочное', 'Натуральное сливочное масло, 200 г',    350.00, '200 г',  'img/масло.png',      50),
  ((SELECT id FROM categories WHERE slug='dairy'), 'Творог',          'Домашний творог, 500 г',                250.00, '500 г',  'img/творог.jpeg',    60),
  ((SELECT id FROM categories WHERE slug='dairy'), 'Сливки',          'Жирные фермерские сливки, 500 мл',      200.00, '500 мл', 'img/сливки.jpeg',    40),
  ((SELECT id FROM categories WHERE slug='dairy'), 'Сметана',         'Деревенская сметана 25%, 400 г',         200.00, '100 г',  'img/сыр.jpeg',       70),
  ((SELECT id FROM categories WHERE slug='dairy'), 'Кефир',           'Живой кефир 3.2%, 1 л',                 130.00, '1 л',    'img/кефир.webp',     80);

-- ── Мясная продукция (id 7–13) ───────────────────────────────
INSERT INTO products (category_id, name, description, price, unit, image_url, stock) VALUES
  ((SELECT id FROM categories WHERE slug='meat'), 'Шашлык из свинины', 'Отборное свиное мясо, 1 кг',     850.00, '1 кг',  'img/шашлык-свинина.jpg',   30),
  ((SELECT id FROM categories WHERE slug='meat'), 'Шашлык из курицы',  'Отборное куриное мясо, 1 кг',    550.00, '1 кг',  'img/шашлык-свинина.jpg',   25),
  ((SELECT id FROM categories WHERE slug='meat'), 'Мясо говядина',     'Отборное говяжье мясо, 1 кг',    300.00, '1 кг',  'img/мясо говядина.jpg',    20),
  ((SELECT id FROM categories WHERE slug='meat'), 'Курица целая',      'Домашняя курица, охлаждённая',   580.00, '1 шт',  'img/мясо курицы.png',      20),
  ((SELECT id FROM categories WHERE slug='meat'), 'Фарш говяжий',      'Свежий говяжий фарш, 500 г',     450.00, '500 г', 'img/фарш-говядина.webp',   35),
  ((SELECT id FROM categories WHERE slug='meat'), 'Фарш свиной',       'Свежий свиной фарш, 500 г',      470.00, '500 г', 'img/Фарш-свиной.jpg',      30),
  ((SELECT id FROM categories WHERE slug='meat'), 'Фарш куриный',      'Свежий куриный фарш, 500 г',     445.00, '500 г', 'img/фарш-курица.png',      30);

-- ── Крупы (id 14–21) ─────────────────────────────────────────
INSERT INTO products (category_id, name, description, price, unit, image_url, stock) VALUES
  ((SELECT id FROM categories WHERE slug='grains'), 'Гречка',          'Ядрица фермерская, 200 г',         80.00, '200 г', 'img/гречка.jpeg',           200),
  ((SELECT id FROM categories WHERE slug='grains'), 'Перловая крупа',  'Иркутская перловка, 200 г',        80.00, '200 г', 'img/перловая крупа.jpeg',   200),
  ((SELECT id FROM categories WHERE slug='grains'), 'Манная крупа',    'Отборная манная крупа, 200 г',     80.00, '200 г', 'img/манная крупа.jpeg',     150),
  ((SELECT id FROM categories WHERE slug='grains'), 'Кукурузная крупа','Отборная кукурузная крупа, 200 г', 80.00, '200 г', 'img/кукрузная-крупа.png',   150),
  ((SELECT id FROM categories WHERE slug='grains'), 'Булгур',          'Отборный булгур, 200 г',           80.00, '200 г', 'img/булгур.webp',            150),
  ((SELECT id FROM categories WHERE slug='grains'), 'Пшено',           'Мелкого помола, 200 г',            80.00, '200 г', 'img/пшено.jpeg',             150),
  ((SELECT id FROM categories WHERE slug='grains'), 'Овсянка',         'Геркулес крупный, 200 г',          70.00, '200 г', 'img/овсянка.jpeg',           180),
  ((SELECT id FROM categories WHERE slug='grains'), 'Рис',             'Мелкого помола, 200 г',            70.00, '200 г', 'img/рис.avif',               180);

-- ── Удобрения (id 22–25) ─────────────────────────────────────
INSERT INTO products (category_id, name, description, price, unit, image_url, stock) VALUES
  ((SELECT id FROM categories WHERE slug='fertilizer'), 'Компост органический', 'Натуральное удобрение для всех культур, 5 кг', 300.00, '5 кг',  'img/Компост органический.jpeg', 50),
  ((SELECT id FROM categories WHERE slug='fertilizer'), 'Навоз перепревший',    'Для улучшения структуры почвы, 10 кг',         250.00, '10 кг', 'img/Навоз перепревший.jpg',     40),
  ((SELECT id FROM categories WHERE slug='fertilizer'), 'Зола древесная',       'Калийное удобрение, 3 кг',                     150.00, '3 кг',  'img/Калийное удобрение.jpg',    60),
  ((SELECT id FROM categories WHERE slug='fertilizer'), 'Биогумус',             'Вермикомпост высшего качества, 2 кг',          350.00, '2 кг',  'img/Биогумус.jpeg',             45);

-- ── Тестовый администратор ───────────────────────────────────
-- Пароль: admin123
INSERT INTO users (email, password_hash, name, role) VALUES
  (
    'admin@farm.ru',
    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lh8.',
    'Администратор',
    'admin'
  )
ON CONFLICT (email) DO NOTHING;

-- ── Проверка ─────────────────────────────────────────────────
-- Запустите этот запрос в pgAdmin чтобы убедиться что всё загрузилось:
-- SELECT id, name, price FROM products ORDER BY id;
