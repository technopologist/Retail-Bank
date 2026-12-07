import fs from 'node:fs';
import pg from 'pg';
import bcrypt from 'bcryptjs';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: true }, // Neon requires TLS
  max: 5,
  idleTimeoutMillis: 10000,
});

export const query = (text, params) => pool.query(text, params);

export async function initDb() {
  await query(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));

  if (process.env.SEED_DEMO_DATA === 'false') return;
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM users');
  if (rows[0].n > 0) return;

  const hash = await bcrypt.hash('password123', 10);
  const alice = (await query(
    `INSERT INTO users (username, password_hash, name, address_line1, city, postcode)
     VALUES ('alice', $1, 'Alice Johnson', '12 Maple Street', 'Springfield', 'SP1 2AB') RETURNING id`, [hash])).rows[0].id;
  const bob = (await query(
    `INSERT INTO users (username, password_hash, name, address_line1, city, postcode)
     VALUES ('bob', $1, 'Bob Smith', '99 Oak Avenue', 'Rivertown', 'RT9 8ZZ') RETURNING id`, [hash])).rows[0].id;
  await query(
    `INSERT INTO accounts (id, user_id, type, number, balance) VALUES
     ('ACC-1001', $1, 'Current Account', '****4321', 2845.50),
     ('ACC-1002', $1, 'Savings Account', '****8765', 15200.00),
     ('ACC-2001', $2, 'Current Account', '****1111', 310.25)`, [alice, bob]);
  console.log('Seeded demo users alice and bob (password: password123)');
}
