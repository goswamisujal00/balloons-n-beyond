# Balloons N Beyond — Node.js Store

FNP-style qualify-first store (city → occasion → date/slot → relevant designs),
direct UPI payment, orders saved on the server, password-protected admin panel.
Same design/products/prices as the static site — now running on Node.js (Express).

## Run locally

```bash
cd website-node
npm install
npm start          # http://localhost:3000  (admin: /admin)
```

Default admin password: `bb-admin-2026` — **change it** via `ADMIN_PASSWORD`
before going live (see `.env.example`).

## Config (environment variables)

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3000` | Hosts set this automatically |
| `ADMIN_PASSWORD` | `bb-admin-2026` | **Change in production** |
| `UPI_ID` | `7016006045@slc` | Direct UPI payment |
| `UPI_NAME` | `Balloons N Beyond` | Shown in UPI app |
| `WHATSAPP` | `919510077365` | Support button |
| `RAZORPAY_KEY_ID` | _(empty)_ | Optional `rzp_live_…` public key id |
| `DATA_FILE` | `./data/orders.json` | Orders storage file |

## API

| Route | Auth | Purpose |
|---|---|---|
| `GET /api/health` | — | Health check |
| `GET /api/config` | — | Public store config (UPI/WhatsApp) |
| `POST /api/orders` | — | Create/update order (storefront) |
| `GET /api/orders/:id?phone=…` | phone match | Customer order tracking |
| `POST /api/admin/login` | password | Verify admin password |
| `GET /api/admin/orders` | `x-admin-password` header | All orders |
| `PATCH /api/admin/orders/:id` | `x-admin-password` header | Update status |

Statuses: `Advance Pending` → `Payment Verification Pending` → `Confirmed` →
`Delivered` / `Cancelled`. Same-day = 100% upfront, advance date = 50% advance,
₹100/₹200 advance-booking discount — all enforced in the storefront flow.

## Deploy

### Render (recommended, free tier)
1. Push this folder to a GitHub repo.
2. Render → New → Web Service → connect repo.
3. Build command: `npm install` · Start command: `npm start`.
4. Environment: set `ADMIN_PASSWORD` (and `UPI_ID` if it changes).
5. Deploy → live at `https://<name>.onrender.com`.

### Railway
1. Railway → New Project → Deploy from GitHub repo.
2. It auto-detects Node (`npm start`). Set `ADMIN_PASSWORD` in Variables.
3. Generate a domain in Settings → Networking.

### Cloudflare note
Cloudflare Pages is static-only — it cannot run this Node server. Options:
keep the static site on Pages (`balloons-n-beyond.pages.dev`), or run Node on
Render/Railway and point a custom domain/subdomain (e.g. `shop.…`) to it via
Cloudflare DNS. Cloudflare Workers would need a rewrite (no Express/filesystem).

## ⚠️ Order data persistence
Orders are stored in `data/orders.json`. On Render/Railway **free tiers the
filesystem resets on redeploy/restart**, so order history can be lost. For
permanent orders, either:
- attach a persistent disk/volume and set `DATA_FILE` to a path on it, or
- move orders to a free database (Supabase/Neon) — the API shape stays the same.

Until then, treat the admin panel as live operations, not long-term records,
and confirm every paid order on WhatsApp as backup.
