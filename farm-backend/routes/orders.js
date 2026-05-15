// routes/orders.js
const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

// ── POST /api/orders ─────────────────────────────────────────
// Создание нового заказа (требует авторизации)
router.post('/', authMiddleware, [
  body('items').isArray({ min: 1 }).withMessage('Корзина не должна быть пустой'),
  body('items.*.product_id').isInt(),
  body('items.*.quantity').isInt({ min: 1 }),
  body('customer_name').trim().notEmpty(),
  body('customer_phone').trim().notEmpty(),
  body('delivery_type').isIn(['delivery', 'pickup']),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const {
    items, customer_name, customer_phone, customer_email,
    delivery_type, delivery_address, payment_method, comment
  } = req.body;

  try {
    const result = await db.transaction(async (client) => {
      // 1. Загружаем актуальные цены и проверяем наличие
      const ids = items.map(i => i.product_id);
      const { rows: products } = await client.query(
        'SELECT id, name, price, stock FROM products WHERE id = ANY($1) AND is_active=true',
        [ids]
      );

      const productMap = Object.fromEntries(products.map(p => [p.id, p]));

      let totalAmount = 0;
      const orderItems = [];

      for (const item of items) {
        const product = productMap[item.product_id];
        if (!product) throw { status: 400, message: `Товар ${item.product_id} не найден` };
        if (product.stock < item.quantity) {
          throw { status: 400, message: `Недостаточно товара "${product.name}" на складе` };
        }
        const subtotal = parseFloat(product.price) * item.quantity;
        totalAmount += subtotal;
        orderItems.push({
          product_id:   product.id,
          product_name: product.name,
          price:        product.price,
          quantity:     item.quantity,
        });
      }

      // 2. Создаём заказ
      const { rows: [order] } = await client.query(
        `INSERT INTO orders
           (user_id, status, delivery_type, delivery_address, payment_method,
            total_amount, customer_name, customer_phone, customer_email, comment)
         VALUES ($1,'pending',$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [req.user.id, delivery_type, delivery_address, payment_method ?? 'cash',
         totalAmount, customer_name, customer_phone, customer_email, comment]
      );

      // 3. Позиции заказа
      for (const oi of orderItems) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, product_name, price, quantity)
           VALUES ($1,$2,$3,$4,$5)`,
          [order.id, oi.product_id, oi.product_name, oi.price, oi.quantity]
        );
        // 4. Списываем со склада
        await client.query(
          'UPDATE products SET stock = stock - $1 WHERE id = $2',
          [oi.quantity, oi.product_id]
        );
      }

      return order;
    });

    res.status(201).json({
      message: 'Заказ успешно оформлен',
      order: {
        id: result.id,
        order_number: `ФМ-${String(result.id).padStart(6, '0')}`,
        status: result.status,
        total_amount: result.total_amount,
        created_at: result.created_at,
      }
    });

  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    console.error('Order create error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── GET /api/orders/my ───────────────────────────────────────
// Заказы текущего пользователя
router.get('/my', authMiddleware, async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT o.id, o.status, o.total_amount, o.delivery_type,
              o.customer_name, o.created_at,
              json_agg(json_build_object(
                'name', oi.product_name, 'qty', oi.quantity, 'price', oi.price
              )) AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = $1
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [req.user.id]
    );
    res.json(rows.map(o => ({
      ...o,
      order_number: `ФМ-${String(o.id).padStart(6, '0')}`
    })));
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── GET /api/orders/:id ──────────────────────────────────────
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT o.*, json_agg(json_build_object(
         'product_name', oi.product_name,
         'price', oi.price,
         'quantity', oi.quantity,
         'subtotal', oi.subtotal
       )) AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.id = $1 AND (o.user_id = $2 OR $3 = 'admin')
       GROUP BY o.id`,
      [req.params.id, req.user.id, req.user.role]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Заказ не найден' });
    const o = rows[0];
    res.json({ ...o, order_number: `ФМ-${String(o.id).padStart(6, '0')}` });
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── Admin: GET /api/orders ───────────────────────────────────
router.get('/', adminMiddleware, async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  try {
    const params = [];
    const conditions = [];
    if (status) { params.push(status); conditions.push(`o.status=$${params.length}`); }
    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const offset = (parseInt(page) - 1) * parseInt(limit);
    params.push(parseInt(limit), offset);

    const { rows } = await db.query(
      `SELECT o.id, o.status, o.total_amount, o.delivery_type,
              o.customer_name, o.customer_phone, o.created_at,
              u.email AS user_email
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       ${where}
       ORDER BY o.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    res.json(rows.map(o => ({
      ...o,
      order_number: `ФМ-${String(o.id).padStart(6, '0')}`
    })));
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ── Admin: PATCH /api/orders/:id/status ─────────────────────
router.patch('/:id/status', adminMiddleware, [
  body('status').isIn(['pending','confirmed','processing','shipped','delivered','cancelled']),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const { rows } = await db.query(
      'UPDATE orders SET status=$1 WHERE id=$2 RETURNING *',
      [req.body.status, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Заказ не найден' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

module.exports = router;
