// config/db.js — пул соединений с PostgreSQL
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME     || 'farm_shop',
  user:     process.env.DB_USER     || 'farm_user',
  password: process.env.DB_PASSWORD || 'farm_password',
  max: 10,               // макс. соединений в пуле
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Проверка соединения при старте
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌  Ошибка подключения к PostgreSQL:', err.message);
    return;
  }
  console.log('✅  PostgreSQL подключён успешно');
  release();
});

// Вспомогательный метод для транзакций
pool.transaction = async (callback) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

module.exports = pool;
