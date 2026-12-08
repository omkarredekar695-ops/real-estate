# Aurelis Heights — React + Node.js + MySQL real-estate site with admin panel

- **Frontend** – React (Vite): public site at `/`, admin panel at `/admin`.
- **Backend** – Node.js + Express JSON API (`server/`).
- **Database** – MySQL 5.7+ / MariaDB 10.3+.

In production one Node process serves the API, the uploaded photos **and** the built React app — one thing to deploy.

Everything on the page is editable from the admin: text, contact details, every photo, properties
(unit types with photo + floor plan + price), amenities, gallery, stats, location times, testimonials, FAQs.
Enquiry / site-visit forms are stored in MySQL and shown in **Admin → Enquiries** (status, search, CSV export).

## Photos — read this first

The procedural SVG artwork has been removed. Every image slot now resolves like this:

1. a photo configured in the admin (upload or https URL) — always wins, existing database images are untouched;
2. a licensed photograph in `frontend/public/photos/` (named by slot, e.g. `infinity-pool.webp`; see that folder's README);
3. the closest related photograph that exists (gym → clubhouse → living room …), matched by caption and by the legacy `scene` value, so existing databases need no migration;
4. a neutral tonal placeholder (`_pending.jpg`) — never an illustration, never a broken-image icon. Failed loads fall back the same way.

No licensed photographs are bundled (none could be sourced from this build environment). Add yours, then run
`npm run photos --prefix frontend` (also runs before `build` and `dev`) — it writes `photos/manifest.json` and lists the slots still empty.
Technical floor-plan drawings are kept; room previews beside them use interior photography once available.

## Run locally

Requirements: **Node 20+**, MySQL/MariaDB.

```bash
# 1. database
mysql -u root -p -e "CREATE DATABASE aurelis CHARACTER SET utf8mb4; \
  CREATE USER 'aurelis'@'localhost' IDENTIFIED BY 'choose-a-password'; GRANT ALL ON aurelis.* TO 'aurelis'@'localhost';"

# 2. install + config
npm run install:all
cp .env.example server/.env        # put the DB password in it

# 3. tables + starter content + first admin (prints the password if you omit it)
npm run setup -- admin 'YourStrongPassword'

# 4. develop: two terminals
npm run dev:server                 # API on http://localhost:3000
npm run dev:web                    # site on http://localhost:5173 , admin at /admin
```

## Production

See **DEPLOY.md** for hosting options, environment variables, domain/HTTPS and troubleshooting; **CHANGES.md** lists what changed in this revision.

```bash
npm run install:all
npm run build                      # builds frontend/dist
npm start                          # serves everything on PORT (default 3000)
```

Run it under a process manager and put nginx / Caddy in front for HTTPS, e.g. with pm2:
`npm i -g pm2 && pm2 start "npm start" --name aurelis && pm2 save`

Minimal nginx server block (set `TRUST_PROXY=1` in `.env` so rate limits see real IPs and cookies are `Secure`):

```nginx
server {
  server_name your-domain.com;
  client_max_body_size 10m;
  location / { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host;
               proxy_set_header X-Forwarded-For $remote_addr; proxy_set_header X-Forwarded-Proto $scheme; }
}
```

Backups: the database **and** the `uploads/` folder (set `UPLOAD_DIR` to a persistent disk on container hosts).

## Layout

```
server/src/index.js   Express routes        server/src/lib.js    config, DB, content schema, validation, sessions, uploads
server/src/setup.js   installer + seed      database/schema.sql  tables
frontend/src/site     public page (React)   frontend/src/admin   admin panel (React)
uploads/              uploaded photos       .env.example         settings
```

## Security notes

- Prepared statements everywhere; admin sessions are random tokens stored in MySQL (httpOnly, SameSite=Lax cookie);
  every admin write also needs a custom request header (CSRF defence); login is rate-limited; the enquiry form has a
  honeypot and per-IP rate limit.
- Uploads are checked by real file signature (not file name), decoded when `sharp` is installed, renamed randomly,
  SVG is refused, and served with a locked-down content-security header.
- All admin-entered text is HTML-escaped before it reaches the page. CSV export neutralises spreadsheet formulas.
- Change the generated admin password after first login (Admin → Account).

## Limitations

- The scroll-animation engine (ported from your original `app.js`) edits the DOM directly, so the public page renders
  once; edits made in the admin appear on the next page load.
- Single-project site (one tower, several unit types) — not a multi-listing portal with search pages.
- Tested here on Node 22 + MariaDB 10.11 + headless Chromium; not on MySQL 8 or behind nginx.
- Enquiries are stored, not emailed — check Admin → Enquiries, or add a mailer (e.g. nodemailer) in `POST /api/leads`.
