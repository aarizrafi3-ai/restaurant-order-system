# Restaurant Order System

Menu, tables and orders. A full-stack web app built by **Aariz Rafi**.

## Features
- Sign up / log in with hashed passwords (scrypt) and token sessions
- 3 linked data modules with create, read, update, delete and search
- Server-side validation (required fields, numbers, dates, emails, dropdown values, links between records)
- Dashboard with counts, totals and charts
- SQLite database with foreign keys, created automatically with demo data
- Responsive UI

## Tech stack
- **Backend:** Node.js (built-in `http`, `node:sqlite`, `crypto`) — no npm packages
- **Database:** SQLite
- **Frontend:** HTML, CSS, vanilla JavaScript

## Run it
Needs Node.js 22.5 or newer.

```bash
npm start
```

Open http://localhost:3000 and log in with the demo account `demo@example.com` / `demo1234`, or create your own.

## Data model
- **Menu Items**: `name` (required), `category` [Starter/Main/Dessert/Drink], `price` (required), `available` [Yes/No]
- **Tables**: `number` (required), `seats`, `area` [Indoor/Outdoor]
- **Orders**: `item` (required) → MenuItem, `dining_table` (required) → Table, `quantity` (required), `status` [Pending/Cooking/Served/Paid]

## API
All routes except auth need the header `Authorization: Bearer <token>`.

| Method | Route | What it does |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Log in, returns token |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| GET | `/api/stats` | Dashboard numbers |
| GET | `/api/menu_items?q=` | List / search menu items |
| GET | `/api/menu_items/:id` | Get one |
| POST | `/api/menu_items` | Create |
| PUT | `/api/menu_items/:id` | Update |
| DELETE | `/api/menu_items/:id` | Delete |
| GET | `/api/tables?q=` | List / search tables |
| GET | `/api/tables/:id` | Get one |
| POST | `/api/tables` | Create |
| PUT | `/api/tables/:id` | Update |
| DELETE | `/api/tables/:id` | Delete |
| GET | `/api/orders?q=` | List / search orders |
| GET | `/api/orders/:id` | Get one |
| POST | `/api/orders` | Create |
| PUT | `/api/orders/:id` | Update |
| DELETE | `/api/orders/:id` | Delete |

## Author
**Aariz Rafi** — © 2026 Aariz Rafi. All rights reserved. See `LICENSE`.
