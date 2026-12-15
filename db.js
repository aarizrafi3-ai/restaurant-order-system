// Restaurant Order System — database layer
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'data.db'));
db.exec('PRAGMA foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT,
    price REAL NOT NULL,
    available TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS tables (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    number REAL NOT NULL,
    seats REAL,
    area TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
    dining_table INTEGER NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
    quantity REAL NOT NULL,
    status TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), test);
}

// Demo data on first run (demo login: demo@example.com / demo1234)
if (!db.prepare('SELECT COUNT(*) AS n FROM users').get().n) {
  db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Demo User', 'demo@example.com', hashPassword('demo1234'));
  const insMenuItem = db.prepare('INSERT INTO menu_items (name, category, price, available) VALUES (?, ?, ?, ?)');
  insMenuItem.run("Ali Khan", "Starter", 12, "Yes");
  insMenuItem.run("Sara Ahmed", "Main", 45, "No");
  insMenuItem.run("Usman Tariq", "Dessert", 7, "Yes");
  const insTable = db.prepare('INSERT INTO tables (number, seats, area) VALUES (?, ?, ?)');
  insTable.run(12, 12, "Indoor");
  insTable.run(45, 45, "Outdoor");
  insTable.run(7, 7, "Indoor");
  const insOrder = db.prepare('INSERT INTO orders (item, dining_table, quantity, status) VALUES (?, ?, ?, ?)');
  insOrder.run(1, 1, 12, "Pending");
  insOrder.run(2, 2, 45, "Cooking");
  insOrder.run(3, 3, 7, "Served");
}

module.exports = { db, hashPassword, verifyPassword };
