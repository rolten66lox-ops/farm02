// middleware/auth.js
const jwt = require('jsonwebtoken');

// Проверка JWT-токена из заголовка Authorization: Bearer <token>
function authMiddleware(req, res, next) {
  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Токен авторизации отсутствует' });
  }

  const token = header.slice(7);
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Токен недействителен или истёк' });
  }
}

// Только для администраторов
function adminMiddleware(req, res, next) {
  authMiddleware(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Доступ запрещён: требуются права администратора' });
    }
    next();
  });
}

// Опциональная авторизация (не падает если токена нет)
function optionalAuth(req, res, next) {
  const header = req.headers['authorization'];
  if (header && header.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    } catch { /* игнорируем */ }
  }
  next();
}

module.exports = { authMiddleware, adminMiddleware, optionalAuth };
