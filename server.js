// Restaurant Order System — REST API server
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
// Run: node server.js   (Node.js 22.5+ — no npm packages needed)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, hashPassword, verifyPassword } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const sessions = new Map(); // token -> user
const routes = [];

function route(method, pattern, handler, open = false) {
  const re = new RegExp('^' + pattern.replace(':id', '(\\d+)') + '$');
  routes.push({ method, re, handler, open });
}
function send(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON')); } });
  });
}
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
const str = v => (v === undefined || v === null || v === '' ? null : String(v).trim());
function currentUser(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  return sessions.get(token);
}

// ---------- Auth ----------
route('POST', '/api/auth/register', async (req, res) => {
  const { name, email, password } = await readBody(req);
  if (!name || !email || !password || password.length < 6) return send(res, 400, { errors: ['name, email and a 6+ character password are required'] });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return send(res, 409, { errors: ['email already registered'] });
  const r = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hashPassword(password));
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: Number(r.lastInsertRowid), name, email });
  send(res, 201, { token, user: { name, email } });
}, true);

route('POST', '/api/auth/login', async (req, res) => {
  const { email, password } = await readBody(req);
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email || '');
  if (!u || !verifyPassword(password || '', u.password_hash)) return send(res, 401, { errors: ['wrong email or password'] });
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: u.id, name: u.name, email: u.email });
  send(res, 200, { token, user: { name: u.name, email: u.email } });
}, true);

route('POST', '/api/auth/logout', (req, res) => {
  sessions.delete((req.headers.authorization || '').replace('Bearer ', ''));
  send(res, 200, { ok: true });
});

route('GET', '/api/auth/me', (req, res) => send(res, 200, currentUser(req)));

// ---------- Menu Items ----------
function validateMenuItem(b) {
  const errors = [];
  if (b.name === undefined || b.name === null || String(b.name).trim() === '') errors.push('name is required');
  if (b.category && !["Starter", "Main", "Dessert", "Drink"].includes(b.category)) errors.push('category must be one of: Starter, Main, Dessert, Drink');
  if (b.price === undefined || b.price === null || String(b.price).trim() === '') errors.push('price is required');
  if (b.price != null && b.price !== '' && isNaN(Number(b.price))) errors.push('price must be a number');
  if (b.available && !["Yes", "No"].includes(b.available)) errors.push('available must be one of: Yes, No');
  return errors;
}

route('GET', '/api/menu_items', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM menu_items WHERE name LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/menu_items/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'MenuItem not found' });
});

route('POST', '/api/menu_items', async (req, res) => {
  const b = await readBody(req);
  const errors = validateMenuItem(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO menu_items (name, category, price, available) VALUES (?, ?, ?, ?)').run(str(b.name), str(b.category), num(b.price), str(b.available));
  send(res, 201, db.prepare('SELECT * FROM menu_items WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/menu_items/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM menu_items WHERE id = ?').get(id)) return send(res, 404, { error: 'MenuItem not found' });
  const b = await readBody(req);
  const errors = validateMenuItem(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE menu_items SET name = ?, category = ?, price = ?, available = ? WHERE id = ?').run(str(b.name), str(b.category), num(b.price), str(b.available), id);
  send(res, 200, db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id));
});

route('DELETE', '/api/menu_items/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'MenuItem not found' });
});

// ---------- Tables ----------
function validateTable(b) {
  const errors = [];
  if (b.number === undefined || b.number === null || String(b.number).trim() === '') errors.push('number is required');
  if (b.number != null && b.number !== '' && isNaN(Number(b.number))) errors.push('number must be a number');
  if (b.seats != null && b.seats !== '' && isNaN(Number(b.seats))) errors.push('seats must be a number');
  if (b.area && !["Indoor", "Outdoor"].includes(b.area)) errors.push('area must be one of: Indoor, Outdoor');
  return errors;
}

route('GET', '/api/tables', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM tables WHERE number LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/tables/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM tables WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Table not found' });
});

route('POST', '/api/tables', async (req, res) => {
  const b = await readBody(req);
  const errors = validateTable(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO tables (number, seats, area) VALUES (?, ?, ?)').run(num(b.number), num(b.seats), str(b.area));
  send(res, 201, db.prepare('SELECT * FROM tables WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/tables/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM tables WHERE id = ?').get(id)) return send(res, 404, { error: 'Table not found' });
  const b = await readBody(req);
  const errors = validateTable(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE tables SET number = ?, seats = ?, area = ? WHERE id = ?').run(num(b.number), num(b.seats), str(b.area), id);
  send(res, 200, db.prepare('SELECT * FROM tables WHERE id = ?').get(id));
});

route('DELETE', '/api/tables/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM tables WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Table not found' });
});

// ---------- Orders ----------
function validateOrder(b) {
  const errors = [];
  if (b.item === undefined || b.item === null || String(b.item).trim() === '') errors.push('item is required');
  if (b.item != null && b.item !== '' && isNaN(Number(b.item))) errors.push('item must be a number');
  if (b.item && !db.prepare('SELECT id FROM menu_items WHERE id = ?').get(Number(b.item))) errors.push('item not found');
  if (b.dining_table === undefined || b.dining_table === null || String(b.dining_table).trim() === '') errors.push('dining_table is required');
  if (b.dining_table != null && b.dining_table !== '' && isNaN(Number(b.dining_table))) errors.push('dining_table must be a number');
  if (b.dining_table && !db.prepare('SELECT id FROM tables WHERE id = ?').get(Number(b.dining_table))) errors.push('dining_table not found');
  if (b.quantity === undefined || b.quantity === null || String(b.quantity).trim() === '') errors.push('quantity is required');
  if (b.quantity != null && b.quantity !== '' && isNaN(Number(b.quantity))) errors.push('quantity must be a number');
  if (b.status && !["Pending", "Cooking", "Served", "Paid"].includes(b.status)) errors.push('status must be one of: Pending, Cooking, Served, Paid');
  return errors;
}

route('GET', '/api/orders', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM orders WHERE item LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/orders/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Order not found' });
});

route('POST', '/api/orders', async (req, res) => {
  const b = await readBody(req);
  const errors = validateOrder(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO orders (item, dining_table, quantity, status) VALUES (?, ?, ?, ?)').run(num(b.item), num(b.dining_table), num(b.quantity), str(b.status));
  send(res, 201, db.prepare('SELECT * FROM orders WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/orders/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM orders WHERE id = ?').get(id)) return send(res, 404, { error: 'Order not found' });
  const b = await readBody(req);
  const errors = validateOrder(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE orders SET item = ?, dining_table = ?, quantity = ?, status = ? WHERE id = ?').run(num(b.item), num(b.dining_table), num(b.quantity), str(b.status), id);
  send(res, 200, db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
});

route('DELETE', '/api/orders/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Order not found' });
});

// ---------- Dashboard ----------
route('GET', '/api/stats', (req, res) => {
  const out = { counts: {}, totals: {}, groups: {} };
  out.counts.menu_items = db.prepare('SELECT COUNT(*) AS n FROM menu_items').get().n;
  out.groups['Menu Items by category'] = db.prepare('SELECT category AS label, COUNT(*) AS n FROM menu_items GROUP BY category').all();
  out.totals['Menu Items · price'] = db.prepare('SELECT COALESCE(SUM(price), 0) AS s FROM menu_items').get().s;
  out.groups['Menu Items by available'] = db.prepare('SELECT available AS label, COUNT(*) AS n FROM menu_items GROUP BY available').all();
  out.counts.tables = db.prepare('SELECT COUNT(*) AS n FROM tables').get().n;
  out.totals['Tables · number'] = db.prepare('SELECT COALESCE(SUM(number), 0) AS s FROM tables').get().s;
  out.totals['Tables · seats'] = db.prepare('SELECT COALESCE(SUM(seats), 0) AS s FROM tables').get().s;
  out.groups['Tables by area'] = db.prepare('SELECT area AS label, COUNT(*) AS n FROM tables GROUP BY area').all();
  out.counts.orders = db.prepare('SELECT COUNT(*) AS n FROM orders').get().n;
  out.totals['Orders · quantity'] = db.prepare('SELECT COALESCE(SUM(quantity), 0) AS s FROM orders').get().s;
  out.groups['Orders by status'] = db.prepare('SELECT status AS label, COUNT(*) AS n FROM orders GROUP BY status').all();
  send(res, 200, out);
});

// ---------- HTTP server ----------
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    for (const r of routes) {
      const m = url.pathname.match(r.re);
      if (m && r.method === req.method) {
        if (!r.open && !currentUser(req)) return send(res, 401, { error: 'Please log in' });
        try { return await r.handler(req, res, url.searchParams, m[1] ? Number(m[1]) : undefined); }
        catch (err) { return send(res, 500, { error: err.message }); }
      }
    }
    return send(res, 404, { error: 'Not found' });
  }
  const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

if (require.main === module) server.listen(PORT, () => console.log('Restaurant Order System running on http://localhost:' + PORT));
module.exports = server;
