import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, initDb } from './db.js';
import { ask } from './supportAgent.js';

for (const k of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[k]) { console.error(`Missing required env var ${k} (see .env.example)`); process.exit(1); }
}

const PROD = process.env.NODE_ENV === 'production';
const COOKIE = 'rb_session';
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));

// ---- helpers ----
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const str = (v, max = 120) => (typeof v === 'string' && v.trim() && v.trim().length <= max ? v.trim() : null);

function readCookie(req, name) {
  const m = (req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}

function requireAuth(req, res, next) {
  try {
    const p = jwt.verify(readCookie(req, COOKIE) || '', process.env.JWT_SECRET);
    req.user = { id: p.id, username: p.username, name: p.name };
    next();
  } catch {
    res.status(401).json({ error: 'Not authenticated' });
  }
}

// Basic brute-force protection: 10 failed logins per 15 min per IP+username
const fails = new Map();
const WINDOW = 15 * 60 * 1000;
function tooManyFails(key) {
  const f = fails.get(key);
  return f && Date.now() - f.t < WINDOW && f.n >= 10;
}
function noteFail(key) {
  const f = fails.get(key);
  fails.set(key, !f || Date.now() - f.t >= WINDOW ? { n: 1, t: Date.now() } : { n: f.n + 1, t: f.t });
}

// ---- auth ----
app.post('/api/login', wrap(async (req, res) => {
  const username = str(req.body?.username, 50)?.toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const key = `${req.ip}|${username}`;
  if (tooManyFails(key)) return res.status(429).json({ error: 'Too many attempts. Try again later.' });

  const { rows } = await query('SELECT id, username, name, password_hash FROM users WHERE username = $1', [username || '']);
  const u = rows[0];
  // compare even when the user doesn't exist, to keep timing similar
  const ok = await bcrypt.compare(password, u?.password_hash || '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali');
  if (!u || !ok) { noteFail(key); return res.status(401).json({ error: 'Invalid username or password' }); }

  fails.delete(key);
  const token = jwt.sign({ id: u.id, username: u.username, name: u.name }, process.env.JWT_SECRET, { expiresIn: '30m' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: PROD, maxAge: 30 * 60 * 1000 });
  res.json({ username: u.username, name: u.name });
}));

app.post('/api/logout', (req, res) => { res.clearCookie(COOKIE); res.json({ ok: true }); });
app.get('/api/me', requireAuth, (req, res) => res.json({ username: req.user.username, name: req.user.name }));

// ---- accounts / profile ----
app.get('/api/accounts', requireAuth, wrap(async (req, res) => {
  const { rows } = await query(
    'SELECT id, type, number, balance::float8 AS balance FROM accounts WHERE user_id = $1 ORDER BY id', [req.user.id]);
  res.json(rows);
}));

app.get('/api/profile', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT name, address_line1, city, postcode FROM users WHERE id = $1', [req.user.id]);
  const u = rows[0];
  res.json({ name: u.name, address: { line1: u.address_line1, city: u.city, postcode: u.postcode } });
}));

// ---- address change requests ----
const addrOut = (r) => ({
  id: 'ADR-' + r.id, status: r.status, createdAt: r.created_at,
  address: { line1: r.line1, city: r.city, postcode: r.postcode },
});

app.post('/api/address-requests', requireAuth, wrap(async (req, res) => {
  const line1 = str(req.body?.line1), city = str(req.body?.city), postcode = str(req.body?.postcode, 12);
  if (!line1 || !city || !postcode) return res.status(400).json({ error: 'Address line, city and postcode are required' });
  const { rows } = await query(
    'INSERT INTO address_requests (user_id, line1, city, postcode) VALUES ($1,$2,$3,$4) RETURNING *',
    [req.user.id, line1, city, postcode]);
  res.status(201).json(addrOut(rows[0]));
}));

app.get('/api/address-requests', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM address_requests WHERE user_id = $1 ORDER BY id DESC', [req.user.id]);
  res.json(rows.map(addrOut));
}));

// ---- chequebook requests ----
const chqOut = (r) => ({ id: 'CHQ-' + r.id, accountId: r.account_id, leaves: r.leaves, status: r.status, createdAt: r.created_at });

app.post('/api/chequebook-requests', requireAuth, wrap(async (req, res) => {
  const accountId = str(req.body?.accountId, 30);
  const leaves = Number(req.body?.leaves);
  if (!accountId || ![25, 50].includes(leaves)) return res.status(400).json({ error: 'Valid account and leaves (25 or 50) required' });
  const acc = await query(
    "SELECT id FROM accounts WHERE id = $1 AND user_id = $2 AND type LIKE 'Current%'", [accountId, req.user.id]);
  if (!acc.rows[0]) return res.status(400).json({ error: 'Chequebooks can only be ordered for your current accounts' });
  const { rows } = await query(
    'INSERT INTO chequebook_requests (user_id, account_id, leaves) VALUES ($1,$2,$3) RETURNING *',
    [req.user.id, accountId, leaves]);
  res.status(201).json(chqOut(rows[0]));
}));

app.get('/api/chequebook-requests', requireAuth, wrap(async (req, res) => {
  const { rows } = await query('SELECT * FROM chequebook_requests WHERE user_id = $1 ORDER BY id DESC', [req.user.id]);
  res.json(rows.map(chqOut));
}));

// ---- customer support chatbot (Claude Agent SDK, answers only from faq/) ----
const askTimes = new Map();
app.post('/api/support', requireAuth, wrap(async (req, res) => {
  const question = str(req.body?.question, 500);
  if (!question) return res.status(400).json({ error: 'Please type a question (max 500 characters)' });
  const recent = (askTimes.get(req.user.id) || []).filter((t) => Date.now() - t < 60000);
  if (recent.length >= 5) return res.status(429).json({ error: 'Please wait a moment before asking again' });
  askTimes.set(req.user.id, [...recent, Date.now()]);
  try { res.json({ answer: await ask(question) }); }
  catch (e) { console.error('support agent error:', e.message); res.status(502).json({ error: 'The support assistant is unavailable right now' }); }
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// ---- serve the built React app from the same process ----
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  console.warn('frontend/dist not found. Run "npm run build" first.');
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

await initDb();
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Retail Bank running on http://localhost:${port}`));
