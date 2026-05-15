// routes/products.js
const router = require('express').Router();
const { body, query, validationResult } = require('express-validator');
const db = require('../config/db');
const { adminMiddleware } = require('../middleware/auth');

// ── GET /api/products ────────────────────────────────────────
// Публичный. Поддерживает: ?category=dairy&sort=price_asc&min=100&max=500&page=1&limit=20
router.get('/', async (req, res) => {
  try {
    const { category, sort, min, max, page = 1, limit = 50, search } = req.query;

    const conditions = ['p.is_active = true'];
    const params = [];

    if (category) {
      params.push(category);
      conditions.push(`c.slug = $${params.length}`);
    }
    if (min) {
      params.push(parseFloat(min));
      conditions.push(`p.price >= $${params.length}`);
    }
    if (max) {
      params.push(parseFloat(max));
      conditions.push(`p.price <= $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`);
    }

    const orderMap = {
      price_asc:  'p.price ASC',
      price_desc: 'p.price DESC',
      name:       'p.name ASC',
      default:    'p.id ASC',
    };
    const orderBy = orderMap[sort] || orderMap.default;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    params.push(parseInt(limit), offset);

    const sql = `
      SELECT
        p.id, p.name, p.description, p.price, p.unit,
        p.image_url, p.stock,
        c.slug  AS category,
        c.name  AS category_name,
        c.icon  AS category_icon
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY ${orderBy}
      LIMIT $${params.length - 1}
      OFFSET $${params.length}
    `;

    const countSql = `
      SELECT COUNT(*) FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE ${conditions.slice(0, -2).join(' AND ') || 'p.is_active = true'}
    `;

    const [{ rows }, countResult] = await Promise.all([
      db.query(sql, params),
      db.query(countSql, params.slice(0, -2))
    ]);

    res.json({
      data: rows,
      pagination: {
        total: parseInt(countResult.rows[0].count),
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(countResult.rows[0].count / parseInt(limit)),
      }
    });
  } catch (err) {
    console.error('Products list error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── GET /api/products/:id ────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT p.*, c.slug AS category, c.name AS category_name, c.icon AS category_icon
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id=$1 AND p.is_active=true`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Товар не найден' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── POST /api/products ───────────────────────────────────────
// Только admin
router.post('/', adminMiddleware, [
  body('name').trim().notEmpty(),
  body('price').isFloat({ min: 0 }),
  body('category_id').isInt(),
  body('stock').optional().isInt({ min: 0 }),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, description, price, unit, image_url, stock, category_id } = req.body;
  try {
    const { rows } = await db.query(
      `INSERT INTO products (name, description, price, unit, image_url, stock, category_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [name, description, price, unit, image_url, stock ?? 0, category_id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── PUT /api/products/:id ────────────────────────────────────
router.put('/:id', adminMiddleware, async (req, res) => {
  const { name, description, price, unit, image_url, stock, category_id, is_active } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE products SET
         name        = COALESCE($1, name),
         description = COALESCE($2, description),
         price       = COALESCE($3, price),
         unit        = COALESCE($4, unit),
         image_url   = COALESCE($5, image_url),
         stock       = COALESCE($6, stock),
         category_id = COALESCE($7, category_id),
         is_active   = COALESCE($8, is_active)
       WHERE id=$9 RETURNING *`,
      [name, description, price, unit, image_url, stock, category_id, is_active, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Товар не найден' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── DELETE /api/products/:id ─────────────────────────────────
// Мягкое удаление (is_active = false)
router.delete('/:id', adminMiddleware, async (req, res) => {
  try {
    await db.query('UPDATE products SET is_active=false WHERE id=$1', [req.params.id]);
    res.json({ message: 'Товар деактивирован' });
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── GET /api/products/categories/list ────────────────────────
router.get('/categories/list', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM categories ORDER BY sort_order');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

module.exports = router;
