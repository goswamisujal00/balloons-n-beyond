// Balloons N Beyond — Node.js (Express) store server
// Static store + orders API + password-protected admin API.
// Orders persist to a JSON file (DATA_FILE). On Render/Railway free tiers the
// filesystem is ephemeral — attach a disk/volume or swap in a database for
// permanent order history. See README.md.
'use strict';
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'bb-admin-2026';
const DATA_FILE = path.resolve(__dirname, process.env.DATA_FILE || './data/orders.json');

const CONFIG = {
  whatsapp: process.env.WHATSAPP || '919510077365',
  upiId: process.env.UPI_ID || '7016006045@slc',
  upiName: process.env.UPI_NAME || 'Balloons N Beyond',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
};

if (!process.env.ADMIN_PASSWORD) {
  console.warn('[warn] ADMIN_PASSWORD not set — using default. Set it in production!');
}

// ---------- order store (JSON file, atomic writes) ----------
function loadOrders() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
let orders = loadOrders();
let writeQueue = Promise.resolve();
function persist() {
  const snapshot = JSON.stringify(orders, null, 2);
  writeQueue = writeQueue.then(async () => {
    await fs.promises.mkdir(path.dirname(DATA_FILE), { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    await fs.promises.writeFile(tmp, snapshot);
    await fs.promises.rename(tmp, DATA_FILE);
  }).catch(err => console.error('[orders] persist failed:', err.message));
  return writeQueue;
}

// ---------- helpers ----------
const STATUSES = ['Advance Pending', 'Payment Verification Pending', 'Payment Failed',
  'Confirmed', 'Delivered', 'Cancelled'];
const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

function sanitizeOrder(body) {
  const items = Array.isArray(body.items) ? body.items.slice(0, 50).map(it => ({
    name: str(it && it.name, 120),
    label: str(it && it.label, 200),
    price: num(it && it.price),
    qty: Math.max(1, Math.min(99, parseInt(it && it.qty, 10) || 1)),
  })).filter(it => it.name) : [];
  return {
    id: str(body.id, 40).toUpperCase() || ('BB' + Date.now().toString().slice(-6)),
    created_at: str(body.created_at, 40) || new Date().toISOString(),
    updated_at: new Date().toISOString(),
    name: str(body.name, 120),
    phone: str(body.phone, 20).replace(/\D/g, '').slice(-10),
    city: str(body.city, 60),
    occasion: str(body.occasion, 60),
    date: str(body.date, 20),
    slot: str(body.slot, 60),
    address: str(body.address, 500),
    items,
    subtotal: num(body.subtotal),
    discount: num(body.discount),
    coupon: str(body.coupon, 40),
    total: num(body.total),
    advance: num(body.advance),
    balance: num(body.balance),
    same_day: !!body.same_day,
    payment_method: str(body.payment_method, 30),
    payment_id: str(body.payment_id, 120),
    status: STATUSES.includes(body.status) ? body.status : 'Advance Pending',
  };
}

function passwordOk(given) {
  if (!given || typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(ADMIN_PASSWORD);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function requireAdmin(req, res, next) {
  const given = req.get('x-admin-password') ||
    (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!passwordOk(given)) return res.status(401).json({ error: 'Admin password galat hai' });
  next();
}

// simple in-memory rate limit for order creation (per IP)
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || 'unknown';
  const list = (hits.get(key) || []).filter(t => now - t < 60000);
  if (list.length >= 30) return res.status(429).json({ error: 'Thoda ruk ke dobara try karo' });
  list.push(now);
  hits.set(key, list);
  next();
}

// ---------- middleware ----------
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  next();
});
app.use(express.json({ limit: '100kb' }));

// ---------- API ----------
app.get('/api/health', (req, res) => res.json({ ok: true, orders: orders.length }));

// Public config for the storefront (no secrets — UPI id / Razorpay key id are public)
app.get('/api/config', (req, res) => res.json(CONFIG));

// Create or update an order (storefront upserts as payment status changes)
app.post('/api/orders', rateLimit, async (req, res) => {
  const order = sanitizeOrder(req.body || {});
  if (!order.name || order.phone.length < 10) {
    return res.status(400).json({ error: 'Naam aur sahi 10-digit phone number chahiye' });
  }
  if (!order.items.length || order.total <= 0) {
    return res.status(400).json({ error: 'Cart khali hai ya total galat hai' });
  }
  const i = orders.findIndex(o => o.id === order.id);
  if (i >= 0) {
    // Keep original creation time; a customer re-post cannot downgrade a
    // Confirmed/Delivered order back to pending.
    order.created_at = orders[i].created_at;
    if (['Confirmed', 'Delivered'].includes(orders[i].status) &&
        !['Confirmed', 'Delivered'].includes(order.status)) {
      order.status = orders[i].status;
    }
    orders[i] = order;
  } else {
    orders.unshift(order);
  }
  await persist();
  res.status(i >= 0 ? 200 : 201).json({ ok: true, order });
});

// Order tracking for customers: order id + phone must match
app.get('/api/orders/:id', (req, res) => {
  const id = String(req.params.id || '').toUpperCase();
  const phone = String(req.query.phone || '').replace(/\D/g, '').slice(-10);
  const order = orders.find(o => o.id === id && o.phone === phone);
  if (!order) return res.status(404).json({ error: 'Order nahi mila' });
  res.json({ ok: true, order });
});

// ---------- admin API (password required) ----------
app.post('/api/admin/login', (req, res) => {
  if (!passwordOk(req.body && req.body.password)) {
    return res.status(401).json({ error: 'Admin password galat hai' });
  }
  res.json({ ok: true });
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  res.json({ ok: true, orders });
});

app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id || '').toUpperCase();
  const order = orders.find(o => o.id === id);
  if (!order) return res.status(404).json({ error: 'Order nahi mila' });
  if (req.body && STATUSES.includes(req.body.status)) order.status = req.body.status;
  order.updated_at = new Date().toISOString();
  await persist();
  res.json({ ok: true, order });
});

// ---------- static store ----------
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) res.set('Cache-Control', 'no-cache');
  },
}));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Balloons N Beyond store running on http://localhost:${PORT}`);
  console.log(`Admin panel: http://localhost:${PORT}/admin`);
});
