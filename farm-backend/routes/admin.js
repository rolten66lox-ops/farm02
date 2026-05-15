// routes/admin.js — административные эндпоинты
const router = require('express').Router();
const db = require('../config/db');
const { adminMiddleware } = require('../middleware/auth');

// Все роуты требуют admin
router.use(adminMiddleware);

// ── GET /api/admin/stats ─────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const [users, orders, products, revenue] = await Promise.all([
      db.query('SELECT COUNT(*) FROM users WHERE role=\'customer\''),
      db.query('SELECT COUNT(*), status FROM orders GROUP BY status'),
      db.query('SELECT COUNT(*) FROM products WHERE is_active=true'),
      db.query(`SELECT
                  COALESCE(SUM(total_amount),0) AS total,
                  COALESCE(SUM(CASE WHEN created_at >= NOW()-INTERVAL '30 days'
                           THEN total_amount END), 0) AS last_30d
                FROM orders WHERE status != 'cancelled'`),
    ]);

    const orderStats = Object.fromEntries(orders.rows.map(r => [r.status, parseInt(r.count)]));

    res.json({
      users:          parseInt(users.rows[0].count),
      products:       parseInt(products.rows[0].count),
      orders:         orderStats,
      revenue: {
        total:        parseFloat(revenue.rows[0].total),
        last_30d:     parseFloat(revenue.rows[0].last_30d),
      }
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── GET /api/admin/users ─────────────────────────────────────
router.get('/users', async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  try {
    const params = [];
    const cond = ['u.role = \'customer\''];
    if (search) { params.push(`%${search}%`); cond.push(`(u.email ILIKE $${params.length} OR u.name ILIKE $${params.length})`); }

    const offset = (parseInt(page) - 1) * parseInt(limit);
    params.push(parseInt(limit), offset);

    const { rows } = await db.query(
      `SELECT u.id, u.email, u.name, u.phone, u.is_active, u.created_at,
              COUNT(o.id) AS orders_count,
              COALESCE(SUM(o.total_amount),0) AS total_spent
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id AND o.status != 'cancelled'
       WHERE ${cond.join(' AND ')}
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── PATCH /api/admin/users/:id ───────────────────────────────
router.patch('/users/:id', async (req, res) => {
  const { is_active, role } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE users SET
         is_active = COALESCE($1, is_active),
         role      = COALESCE($2, role)
       WHERE id=$3
       RETURNING id, email, name, role, is_active`,
      [is_active, role, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Пользователь не найден' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── GET /api/admin/top-products ──────────────────────────────
router.get('/top-products', async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT p.id, p.name, c.name AS category,
              SUM(oi.quantity) AS total_sold,
              SUM(oi.subtotal) AS total_revenue
       FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       LEFT JOIN categories c ON c.id = p.category_id
       GROUP BY p.id, p.name, c.name
       ORDER BY total_sold DESC LIMIT 10`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

module.exports = router;
