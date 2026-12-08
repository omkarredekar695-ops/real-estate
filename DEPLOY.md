# Deploying AURELIS

## What you are deploying
One Node.js process (Express) that serves the API, the uploaded photos (`uploads/`) **and** the built React site (`frontend/dist`), plus a MySQL/MariaDB database.
Because uploads live on disk and the API and site are served together, a frontend-only host (Vercel / Netlify) is **not** enough on its own.
You need: a host that runs **Node 20+**, a **MySQL/MariaDB** database, and a **persistent disk** for `uploads/`.
(Check each provider's current pricing and features yourself before choosing; I have not verified them.)

## Commands
| Step | Command |
|---|---|
| Install | `npm run install:all` |
| Build | `npm run build` |
| Create/upgrade tables, starter content, first admin | `npm run setup -- admin 'YourStrongPassword'` |
| Start | `npm start` |
| Health check URL | `GET /api/health` -> `{"ok":true,"db":"up"}` only if the DB is really reachable |

`npm run setup` is the project's own setup script; read `server/src/setup.js` before running it against a database that already contains leads, and take a backup first (see below).

## Environment variables (see `.env.example`)
`PORT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_SSL` (set `1` if your database host requires TLS), `UPLOAD_DIR`, `UPLOAD_URL`, `MAX_UPLOAD_MB`, `TRUST_PROXY` (set `1` behind nginx or any platform load balancer).
Never commit the real `.env`; set these in your host's environment settings.

## Option A - VPS (any provider), most control
1. Install Node 20+, MySQL/MariaDB, nginx.
2. Create the DB and user (see README "Run locally", step 1) and put real credentials in `server/.env`.
3. `npm run install:all && npm run build && npm run setup -- admin '...'`
4. `pm2 start "npm start" --name aurelis && pm2 save`
5. nginx server block from README, then HTTPS: `sudo certbot --nginx -d your-domain.com`.

## Option B - platform host (Render, Railway, Fly.io, etc.)
1. Create a Node web service from your Git repo. Build command: `npm run install:all && npm run build`. Start command: `npm start`.
2. Add a MySQL/MariaDB database from the platform (or an external managed MySQL) and copy its host/user/password into the environment variables. Set `DB_SSL=1` if it requires TLS.
3. Attach a persistent disk/volume and set `UPLOAD_DIR` to its mount path.
4. Set `TRUST_PROXY=1`. Run `npm run setup -- admin '...'` once from the platform's shell.
5. Use `/api/health` as the health-check path.

## Custom domain + HTTPS
You must do this yourself at your registrar/host: add the DNS record your host tells you (an `A` record to the server IP, or a `CNAME` to the platform hostname), wait for propagation, then enable HTTPS (certbot on a VPS; automatic on most platforms).

## Backups
Back up the database **and** the `uploads/` folder regularly.

## Troubleshooting
- **Enquiry form says "Database error"**: open `/api/health`; if it fails, re-check `DB_*`, firewall/allow-list, and `DB_SSL`.
- **Site loads but photos are missing after a redeploy**: `uploads/` is not on a persistent disk.
- **Everyone shares one rate-limit / admin login cookie not saved**: set `TRUST_PROXY=1` behind a proxy.
- **Blank page after deploy**: `npm run build` was not run, or `frontend/dist` is missing.
- **Port in use / host-assigned port**: the app reads `PORT` from the environment.
