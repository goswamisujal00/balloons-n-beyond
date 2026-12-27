# Balloons N Beyond — Store Website

Direct-sell website: customer city / occasion / category / date select karta hai,
relevant products price ke saath dikhte hain, cart + ₹100/₹200 advance discount,
order WhatsApp (9510077365) par jaata hai aur admin panel mein save hota hai.

## Files
- `index.html` — store (qualify flow, products, cart, checkout)
- `admin.html` — admin panel (orders, status, revenue, customer WhatsApp)
- `config.js` — WhatsApp number + Supabase config
- `assets/` — product photos

## Deploy — GitHub + Cloudflare Pages (free)

### 1. GitHub repo banao
1. github.com par login → New repository → naam `balloons-n-beyond-store` (Public ya Private)
2. Is folder ki saari files repo mein upload karo (index.html, admin.html, config.js, assets/)
   - Ya terminal se: `git init && git add . && git commit -m "BB store" && git branch -M main && git remote add origin <repo-url> && git push -u origin main`

### 2. Cloudflare Pages connect karo
1. dash.cloudflare.com → Workers & Pages → Create → Pages → Connect to Git
2. GitHub repo `balloons-n-beyond-store` select karo
3. Build settings: Framework preset = None, Build command = khali, Output directory = `/`
4. Deploy — site live hogi `https://balloons-n-beyond-store.pages.dev` par
5. Har GitHub push par site auto-update hogi

### 3. Apna domain (optional, baad mein)
Cloudflare Pages → Custom domains → apna domain add karo (domain kharidna padega, ~₹800/year).

## Orders database — Supabase (free, recommended)
Bina Supabase ke orders sirf customer ke browser (localStorage) mein save hote hain,
admin panel mein sirf usi device ke orders dikhenge. Sab orders ek jagah chahiye toh:

1. supabase.com par free project banao
2. SQL Editor mein chalao:
```sql
create table bb_orders (
  id text primary key, created_at timestamptz, name text, phone text,
  city text, occasion text, date text, address text, items jsonb,
  subtotal int, discount int, total int, advance int, status text
);
alter table bb_orders enable row level security;
create policy "insert only" on bb_orders for insert with check (true);
create policy "read" on bb_orders for select using (true);
```
3. Project Settings → API se URL + anon key copy karke `config.js` mein daalo
4. GitHub par push karo — Cloudflare auto redeploy karega

Note: upar wali read policy public hai (admin bina login ke). Proper login chahiye toh
Supabase Auth add karke policy ko authenticated-only karna hoga — ye next step hai.

## Prices badalna
`index.html` mein `const P=[...]` list mein price edit karo, push karo, done.
