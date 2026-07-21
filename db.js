/**
 * AttendX Database Connection Pool
 * Uses pg Pool for PostgreSQL (Neon / Render)
 */

const { Pool } = require('pg');
require('dotenv').config();

const isCloudDb = process.env.NODE_ENV === 'production' || 
                  (process.env.DATABASE_URL && (process.env.DATABASE_URL.includes('sslmode=') || process.env.DATABASE_URL.includes('neon.tech')));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isCloudDb ? { rejectUnauthorized: false } : false,
  max: 10
});

// Simple check connection helper
async function checkConnection() {
  try {
    const res = await pool.query('SELECT 1 + 1 AS solution');
    console.log('✅ Database connected successfully. Solution:', res.rows[0].solution);
  } catch (err) {
    console.error('❌ Database connection failed:', err.message || err);
  }
}

checkConnection();

module.exports = pool;
