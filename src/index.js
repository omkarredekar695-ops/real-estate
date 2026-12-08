import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import {
  config, pool, fail, HttpError, clientIp, throttle, recordAttempt, createSession, getSession, destroySession, requireAdmin,
  KINDS, SETTINGS_SCHEMA, SETTING_TYPES, cleanStr, cleanImage, rowToApi, splitItem, getSettings, itemsOf, saveImage, safeUploadName,
} from './lib.js';

const app = express();
app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', 1);          // behind nginx / a load balancer: needed for real client IPs + Secure cookies

app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' }); next(); });
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use(express.json({ limit: '200kb' }));

/* uploaded photos: static, images only, never executed */
app.use('/api/uploads', express.static(config.uploadDir, { index: false, dotfiles: 'ignore', maxAge: '7d', setHeaders: r => r.set('Content-Security-Policy', "default-src 'none'; img-src 'self'") }));

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const api = express.Router();
app.use('/api', api);

/* ---------- health (for hosting platforms / uptime checks): proves the database is really reachable ---------- */
api.get('/health', wrap(async (req, res) => { await pool.query('SELECT 1'); res.json({ ok: true, db: 'up' }); }));

/* ---------- public ---------- */
api.get('/public', wrap(async (req, res) => {
  const items = {};
  for (const k of Object.keys(KINDS)) items[k] = await itemsOf(k, true);
  res.json({ settings: await getSettings(), items });
}));

api.post('/leads', wrap(async (req, res) => {
  const b = req.body || {};
  if (cleanStr(b.website, 50)) return res.json({ ok: true });                    // honeypot: bots fill it, humans never see it
  await throttle(req, 'lead', 6, 10);
  const type = b.type === 'visit' ? 'visit' : 'enquire';
  const name = cleanStr(b.name, 120), phone = cleanStr(b.phone, 30), email = cleanStr(b.email, 160), errors = {};
  if (name.length < 2) errors.name = 'Please enter your name';
  if (!/^\+?[\d\s-]{8,16}$/.test(phone)) errors.phone = 'Enter a valid phone number';
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.email = 'Enter a valid email';
  let date = null, time = '';
  if (type === 'visit') {
    const d = cleanStr(b.date, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d) date = d; else errors.date = 'Pick a date';
    time = cleanStr(b.time, 20); if (!time) errors.time = 'Pick a time';
  }
  if (Object.keys(errors).length) fail('Please check the form', 422, { fields: errors });
  // duplicate guard: the same person re-sending the same request within 2 minutes (double click, refresh, retry) is acknowledged but stored once
  const [[dup]] = await pool.execute('SELECT id FROM leads WHERE type=? AND phone=? AND config=? AND message=? AND created_at > (NOW() - INTERVAL 2 MINUTE) LIMIT 1', [type, phone, cleanStr(b.config, 60), cleanStr(b.message, 2000)]);
  if (dup) return res.status(200).json({ ok: true, duplicate: true });
  await pool.execute('INSERT INTO leads (type,name,phone,email,config,visit_date,visit_time,message,source,ip) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [type, name, phone, email, cleanStr(b.config, 60), date, time, cleanStr(b.message, 2000), cleanStr(b.source, 60), clientIp(req)]);
  await recordAttempt(req, 'lead');
  res.status(201).json({ ok: true });
}));

/* ---------- admin auth ---------- */
api.post('/admin/login', wrap(async (req, res) => {
  await throttle(req, 'login', 10, 15);
  const [[u]] = await pool.execute('SELECT id, username, password_hash FROM admins WHERE username=?', [cleanStr(req.body?.username, 60)]);
  const ok = u && await bcrypt.compare(String(req.body?.password ?? ''), u.password_hash);
  if (!ok) { await recordAttempt(req, 'login'); await new Promise(r => setTimeout(r, 400)); fail('Wrong username or password', 401); }
  await createSession(req, res, u);
  res.json({ ok: true, user: u.username });
}));
api.post('/admin/logout', wrap(async (req, res) => { await destroySession(req, res); res.json({ ok: true }); }));
api.get('/admin/me', wrap(async (req, res) => { const s = await getSession(req); res.json({ user: s?.username ?? null }); }));

/* ---------- everything below needs a signed-in admin ---------- */
const admin = express.Router();
api.use('/admin', requireAdmin, admin);

admin.get('/schema', (req, res) => res.json({ kinds: KINDS, settings: SETTINGS_SCHEMA }));

admin.get('/dashboard', wrap(async (req, res) => {
  const counts = {}; const [cr] = await pool.query('SELECT kind, COUNT(*) c FROM items GROUP BY kind'); cr.forEach(r => counts[r.kind] = r.c);
  const [[l]] = await pool.query("SELECT COUNT(*) total, COALESCE(SUM(status='new'),0) fresh, COALESCE(SUM(type='visit'),0) visits, COALESCE(SUM(created_at > NOW() - INTERVAL 7 DAY),0) week FROM leads");
  const [recent] = await pool.query('SELECT id,type,name,phone,config,status,created_at FROM leads ORDER BY id DESC LIMIT 6');
  let media = 0; try { media = (await fs.promises.readdir(config.uploadDir)).filter(f => safeUploadName(f)).length; } catch { /* no uploads yet */ }
  res.json({ counts, leads: { total: +l.total, fresh: +l.fresh, visits: +l.visits, week: +l.week }, recent, media });
}));

/* settings */
admin.get('/settings', wrap(async (req, res) => res.json(await getSettings())));
admin.put('/settings', wrap(async (req, res) => {
  const body = req.body || {};
  for (const [k, type] of Object.entries(SETTING_TYPES)) {
    if (!(k in body)) continue;
    await pool.execute('INSERT INTO settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v=VALUES(v)', [k, type === 'image' ? cleanImage(body[k]) : cleanStr(body[k], 6000)]);
  }
  res.json(await getSettings());
}));

/* items */
const findRow = async id => { const [[r]] = await pool.execute('SELECT * FROM items WHERE id=?', [id]); return r || fail('Item not found', 404); };
admin.get('/items', wrap(async (req, res) => { const kind = String(req.query.kind || ''); if (!KINDS[kind]) fail('Unknown kind', 404); res.json(await itemsOf(kind, false)); }));
admin.post('/items', wrap(async (req, res) => {
  const kind = String(req.body?.kind || ''); const [cols, meta] = splitItem(kind, req.body);
  const [[m]] = await pool.execute('SELECT COALESCE(MAX(sort_order),0)+1 n FROM items WHERE kind=?', [kind]);
  const [r] = await pool.execute('INSERT INTO items (kind,title,image,image2,meta,sort_order,active) VALUES (?,?,?,?,?,?,1)', [kind, cols.title, cols.image, cols.image2, JSON.stringify(meta), m.n]);
  res.status(201).json(rowToApi(await findRow(r.insertId)));
}));
admin.post('/items/reorder', wrap(async (req, res) => {
  const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number).filter(Number.isInteger);
  for (const [n, id] of ids.entries()) await pool.execute('UPDATE items SET sort_order=? WHERE id=?', [n + 1, id]);
  res.json({ ok: true });
}));
admin.put('/items/:id(\\d+)', wrap(async (req, res) => {
  const id = +req.params.id, row = await findRow(id), body = req.body || {};
  if ('active' in body && Object.keys(body).length === 1) {                          // quick show/hide toggle
    await pool.execute('UPDATE items SET active=? WHERE id=?', [body.active ? 1 : 0, id]); return res.json(rowToApi(await findRow(id)));
  }
  let old = {}; try { old = row.meta ? JSON.parse(row.meta) : {}; } catch { /* ignore */ }
  const [cols, meta] = splitItem(row.kind, body, old);
  await pool.execute('UPDATE items SET title=?, image=?, image2=?, meta=? WHERE id=?', [cols.title, cols.image, cols.image2, JSON.stringify(meta), id]);
  res.json(rowToApi(await findRow(id)));
}));
admin.delete('/items/:id(\\d+)', wrap(async (req, res) => { await pool.execute('DELETE FROM items WHERE id=?', [+req.params.id]); res.json({ ok: true }); }));

/* uploads / media library */
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 } });
admin.post('/upload', (req, res, next) => upload.single('file')(req, res, e => {
  if (e?.code === 'LIMIT_FILE_SIZE') return next(new HttpError(400, `File is larger than ${config.maxUploadMb} MB`));
  next(e);
}), wrap(async (req, res) => {
  if (!req.file) fail('No file received');
  res.status(201).json(await saveImage(req.file.buffer));
}));
admin.get('/media', wrap(async (req, res) => {
  let names = []; try { names = (await fs.promises.readdir(config.uploadDir)).filter(safeUploadName); } catch { /* none yet */ }
  const files = await Promise.all(names.map(async n => { const s = await fs.promises.stat(path.join(config.uploadDir, n)); return { name: n, url: `${config.uploadUrl}/${n}`, size: s.size, time: s.mtime.toISOString(), t: s.mtimeMs }; }));
  res.json(files.sort((a, b) => b.t - a.t).map(({ t, ...f }) => f));
}));
admin.delete('/media/:name', wrap(async (req, res) => {
  const n = safeUploadName(req.params.name); if (!n) fail('Bad file name');
  await fs.promises.rm(path.join(config.uploadDir, n), { force: true }); res.json({ ok: true });
}));

/* leads */
function leadFilter(q) {
  const w = [], a = [];
  if (['enquire', 'visit'].includes(q.type)) { w.push('type=?'); a.push(q.type); }
  if (['new', 'contacted', 'closed'].includes(q.status)) { w.push('status=?'); a.push(q.status); }
  const s = cleanStr(q.q, 80);
  if (s) { w.push('(name LIKE ? OR phone LIKE ? OR email LIKE ?)'); const like = `%${s.replace(/[\\%_]/g, '\\$&')}%`; a.push(like, like, like); }
  return [w.length ? 'WHERE ' + w.join(' AND ') : '', a];
}
const queryLeads = async q => { const [w, a] = leadFilter(q); const [rows] = await pool.query(`SELECT * FROM leads ${w} ORDER BY id DESC LIMIT 500`, a); return rows; };
admin.get('/leads', wrap(async (req, res) => res.json(await queryLeads(req.query))));
admin.get('/leads/export', wrap(async (req, res) => {
  const rows = await queryLeads(req.query);
  const cell = v => { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v; };   // neutralise spreadsheet formula injection
  const lines = [['ID', 'Type', 'Name', 'Phone', 'Email', 'Interested in', 'Visit date', 'Visit time', 'Message', 'Source', 'Status', 'Received'].join(',')];
  for (const r of rows) lines.push([r.id, r.type, r.name, r.phone, r.email, r.config, r.visit_date, r.visit_time, r.message, r.source, r.status, r.created_at].map(cell).join(','));
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"` });
  res.send('\uFEFF' + lines.join('\r\n'));
}));
admin.put('/leads/:id(\\d+)', wrap(async (req, res) => {
  const s = String(req.body?.status || ''); if (!['new', 'contacted', 'closed'].includes(s)) fail('Bad status');
  await pool.execute('UPDATE leads SET status=? WHERE id=?', [s, +req.params.id]); res.json({ ok: true });
}));
admin.delete('/leads/:id(\\d+)', wrap(async (req, res) => { await pool.execute('DELETE FROM leads WHERE id=?', [+req.params.id]); res.json({ ok: true }); }));

/* password */
admin.post('/password', wrap(async (req, res) => {
  const { current = '', new: next = '' } = req.body || {};
  if (String(next).length < 8) fail('New password must be at least 8 characters');
  const [[u]] = await pool.execute('SELECT password_hash FROM admins WHERE id=?', [req.admin.adminId]);
  if (!u || !(await bcrypt.compare(String(current), u.password_hash))) fail('Current password is wrong', 403);
  await pool.execute('UPDATE admins SET password_hash=? WHERE id=?', [await bcrypt.hash(String(next), 11), req.admin.adminId]);
  res.json({ ok: true });
}));

api.use((req, res) => res.status(404).json({ error: 'Not found' }));

/* ---------- serve the built React app (production) ---------- */
if (fs.existsSync(path.join(config.distDir, 'index.html'))) {
  app.use(express.static(config.distDir, { index: false, maxAge: '1h', setHeaders: (r, p) => p.includes(`${path.sep}assets${path.sep}`) && r.set('Cache-Control', 'public, max-age=31536000, immutable') }));
  app.get('*', (req, res) => res.sendFile(path.join(config.distDir, 'index.html')));       // SPA fallback: /, /admin
}

/* ---------- errors ---------- */
app.use((err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...err.extra });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  console.error('[aurelis]', err);
  res.status(500).json({ error: err?.code?.startsWith?.('ER_') || err?.code === 'ECONNREFUSED' ? 'Database error. Check your .env settings and that you ran: npm run setup' : 'Server error' });
});

app.listen(config.port, () => console.log(`Aurelis server running → http://localhost:${config.port}  (admin: /admin)`));
