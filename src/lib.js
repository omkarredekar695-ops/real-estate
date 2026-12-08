import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');   // project root

/* ---------- tiny .env loader (server/.env or project .env); real environment variables win ---------- */
for (const f of [path.join(ROOT, 'server', '.env'), path.join(ROOT, '.env')]) {
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
const env = (k, d) => (process.env[k] !== undefined && process.env[k] !== '' ? process.env[k] : d);
export const config = {
  port: +env('PORT', 3000),
  trustProxy: env('TRUST_PROXY', '') !== '',
  uploadDir: path.resolve(ROOT, env('UPLOAD_DIR', 'uploads')),
  uploadUrl: env('UPLOAD_URL', '/api/uploads').replace(/\/$/, ''),
  maxUploadMb: +env('MAX_UPLOAD_MB', 8),
  distDir: path.resolve(ROOT, 'frontend', 'dist'),
  db: { host: env('DB_HOST', '127.0.0.1'), port: +env('DB_PORT', 3306), database: env('DB_NAME', 'aurelis'), user: env('DB_USER', 'aurelis'), password: env('DB_PASS', '') },
};

// Managed MySQL hosts usually require TLS: set DB_SSL=1 (verifies the server certificate). Leave unset for local MySQL.
const dbSsl = ['1', 'true', 'yes'].includes(env('DB_SSL', '').toLowerCase()) ? { rejectUnauthorized: true } : undefined;
export const pool = mysql.createPool({ ...config.db, ssl: dbSsl, charset: 'utf8mb4', waitForConnections: true, connectionLimit: 10, dateStrings: true });

/* ---------- errors ---------- */
export class HttpError extends Error { constructor(status, message, extra = {}) { super(message); this.status = status; this.extra = extra; } }
export const fail = (msg, status = 400, extra) => { throw new HttpError(status, msg, extra); };

/* ---------- client / throttle ---------- */
export const clientIp = req => String(req.ip || '').slice(0, 45);
export async function throttle(req, bucket, max, minutes) {
  const [[r]] = await pool.query('SELECT COUNT(*) c FROM attempts WHERE bucket=? AND ip=? AND created_at > (NOW() - INTERVAL ? MINUTE)', [bucket, clientIp(req), minutes]);
  if (r.c >= max) fail('Too many attempts. Please try again later.', 429);
}
export async function recordAttempt(req, bucket) {
  await pool.execute('INSERT INTO attempts (bucket, ip) VALUES (?, ?)', [bucket, clientIp(req)]);
  if (Math.random() < 0.025) await pool.query('DELETE FROM attempts WHERE created_at < (NOW() - INTERVAL 1 DAY)');
  if (Math.random() < 0.025) await pool.query('DELETE FROM sessions WHERE expires_at < NOW()');
}

/* ---------- DB-backed admin sessions ---------- */
const COOKIE = 'aurelis_sid', TTL_HOURS = 12;
const readCookie = (req, name) => (req.headers.cookie || '').split(';').map(s => s.trim().split('=')).find(([k]) => k === name)?.[1];
export async function createSession(req, res, admin) {
  const id = crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO sessions (id, admin_id, username, expires_at) VALUES (?, ?, ?, NOW() + INTERVAL ? HOUR)', [id, admin.id, admin.username, TTL_HOURS]);
  res.cookie(COOKIE, id, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: TTL_HOURS * 3600e3, path: '/' });
}
export async function getSession(req) {
  const id = readCookie(req, COOKIE);
  if (!id || !/^[a-f0-9]{64}$/.test(id)) return null;
  const [[s]] = await pool.query('SELECT admin_id, username FROM sessions WHERE id=? AND expires_at > NOW()', [id]);
  return s ? { id, adminId: s.admin_id, username: s.username } : null;
}
export async function destroySession(req, res) {
  const id = readCookie(req, COOKIE);
  if (id) await pool.execute('DELETE FROM sessions WHERE id=?', [id]);
  res.clearCookie(COOKIE, { path: '/' });
}
/** Express middleware: signed-in admin + CSRF header on writes. */
export async function requireAdmin(req, res, next) {
  try {
    const s = await getSession(req);
    if (!s) fail('Not signed in', 401);
    if (!['GET', 'HEAD'].includes(req.method) && req.get('x-requested-with') !== 'aurelis') fail('Bad request origin', 403);
    req.admin = s; next();
  } catch (e) { next(e); }
}

/* ---------- content schema (drives validation AND the admin UI) ---------- */
const t = (key, label, type = 'text', extra = {}) => ({ key, label, type, ...extra });
export const KINDS = {
  ribbon: { label: 'Hero photos', single: 'photo', help: 'The scrolling photo ribbon on the first screen. The middle photo becomes the large hero image. 7–11 photos look best.',
    fields: [t('image', 'Photo', 'image', { required: true }), t('title', 'Caption', 'text', { required: true })] },
  amenity: { label: 'Amenities', single: 'amenity', help: 'Floating photo cards in the amenities section. 8 cards fit the layout exactly.',
    fields: [t('title', 'Amenity name', 'text', { required: true }), t('image', 'Photo', 'image')] },
  config: { label: 'Properties / Floor plans', single: 'property', help: 'Each unit type (2 BHK, 3 BHK…) with its photo, floor plan, size and price. Shown in the floor-plan scroller and the price table.',
    fields: [t('title', 'Type (e.g. 3 BHK)', 'text', { required: true }), t('area', 'Carpet area (e.g. 1,450 sq.ft)'), t('price', 'Starting price (e.g. ₹ 2.4 Cr)'),
      t('points', 'Highlights (one per line)', 'textarea'), t('image', 'Property photo', 'image'), t('image2', 'Floor plan image (optional – otherwise a drawn plan is used)', 'image')] },
  gallery: { label: 'Gallery', single: 'photo', help: 'The editorial photo grid. The first 7 photos use the designed layout; extra photos continue below.',
    fields: [t('image', 'Photo', 'image', { required: true }), t('title', 'Caption', 'text', { required: true })] },
  stat: { label: 'Project highlights', single: 'highlight', help: 'Animated counters (floors, acres, amenities…).',
    fields: [t('title', 'Label', 'text', { required: true }), t('num', 'Number', 'number', { required: true }), t('suffix', 'Suffix (+, %, …)')] },
  bstat: { label: 'Builder stats', single: 'stat', help: 'Counters in the “About the builder” section.',
    fields: [t('title', 'Label', 'text', { required: true }), t('num', 'Number', 'number', { required: true }), t('suffix', 'Suffix (+, %, …)')] },
  location: { label: 'Location advantages', single: 'place', help: 'Travel times to key places.',
    fields: [t('title', 'Place (e.g. Metro station)', 'text', { required: true }), t('num', 'Time / distance', 'text', { required: true }), t('unit', 'Unit (min, km)')] },
  quote: { label: 'Testimonials', single: 'testimonial', help: 'Only publish real, permitted customer quotes.',
    fields: [t('text', 'Quote', 'textarea', { required: true }), t('title', 'Name · detail', 'text', { required: true })] },
  faq: { label: 'FAQs', single: 'FAQ', help: '',
    fields: [t('title', 'Question', 'text', { required: true }), t('text', 'Answer', 'textarea', { required: true })] },
};

export const SETTINGS_SCHEMA = [
  { group: 'Brand & contact', fields: [
    t('brand', 'Project name (short, capitals – used in the big lettering)'), t('builder', 'Builder / developer name'), t('address', 'Address line'),
    t('possession', 'Possession text'), t('startPrice', 'Starting price (hero)'), t('configLine', 'Configurations line (e.g. 2 · 3 · 4 BHK)'), t('rera', 'RERA number'),
    t('phone', 'Phone (display)'), t('whatsapp', 'WhatsApp number (digits with country code, no +)'), t('email', 'Email'), t('hours', 'Opening hours')] },
  { group: 'Page text', fields: [
    t('heroLead', 'Hero paragraph', 'textarea'), t('aboutText', 'About the project', 'textarea'), t('ticks', 'About bullets (one per line)', 'textarea'),
    t('campaignText', 'Campaign line (dark full-screen section)', 'textarea'), t('builderText', 'About the builder', 'textarea'),
    t('footerNote', 'Footer note', 'textarea'), t('disclaimer', 'Disclaimer popup text', 'textarea')] },
  { group: 'Section photos', fields: [
    t('img_loader', 'Loading screen photo (optional)', 'image'), t('img_about_front', 'About – main photo (front)', 'image'),
    t('img_about_back', 'About – main photo (revealed on scroll)', 'image'), t('img_about_secondary', 'About – small photo', 'image'),
    t('img_campaign', 'Full-screen campaign photo', 'image'), t('img_location', 'Location section background (optional)', 'image'), t('img_builder', 'Builder photo', 'image')] },
  { group: 'SEO', fields: [t('metaTitle', 'Page title'), t('metaDesc', 'Meta description', 'textarea')] },
];
export const SETTING_TYPES = Object.fromEntries(SETTINGS_SCHEMA.flatMap(g => g.fields.map(f => [f.key, f.type])));

/* ---------- value cleaning ---------- */
export const cleanStr = (v, max = 2000) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replaceAll('\0', '').trim().slice(0, max);
export function cleanImage(v) {
  v = cleanStr(v, 500);
  if (!v) return '';
  if (v.startsWith(config.uploadUrl + '/') && !v.includes('..')) return v;
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v;                      // remote https image URL
  return fail('Image must be an uploaded file or an https:// URL');
}

export const rowToApi = r => {
  let meta = {}; try { meta = r.meta ? JSON.parse(r.meta) || {} : {}; } catch { /* ignore bad meta */ }
  return { id: r.id, kind: r.kind, title: r.title, image: r.image, image2: r.image2, active: !!r.active, sort: r.sort_order, ...meta };
};

/** Split incoming data into columns + meta by the kind's field list. existingMeta keeps hidden keys (scene, seed). */
export function splitItem(kind, input, existingMeta = {}) {
  const def = KINDS[kind]; if (!def) fail('Unknown kind', 404);
  const cols = { title: '', image: '', image2: '' }, meta = { ...existingMeta };
  for (const f of def.fields) {
    let val = input[f.key] ?? '';
    if (f.type === 'image') val = cleanImage(val);
    else if (f.type === 'number') {
      if (val === '' || val === null || !Number.isFinite(Number(val))) { if (f.required) fail(`${f.label} must be a number`); val = ''; } else val = String(Number(val));
    } else val = cleanStr(val, f.type === 'textarea' ? 4000 : 255);
    if (f.required && val === '') {
      if (f.type !== 'image') fail(`${f.label} is required`);
      else if (!existingMeta.scene) fail(`${f.label} is required`);       // seeded items may keep their built-in artwork
    }
    if (f.key in cols) cols[f.key] = val; else meta[f.key] = val;
  }
  return [cols, meta];
}

export async function getSettings() {
  const out = Object.fromEntries(Object.keys(SETTING_TYPES).map(k => [k, '']));
  const [rows] = await pool.query('SELECT k, v FROM settings');
  for (const r of rows) if (r.k in out) out[r.k] = r.v ?? '';
  return out;
}
export async function itemsOf(kind, onlyActive) {
  const [rows] = await pool.execute(`SELECT * FROM items WHERE kind=?${onlyActive ? ' AND active=1' : ''} ORDER BY sort_order, id`, [kind]);
  return rows.map(rowToApi);
}

/* ---------- uploads ---------- */
const ext_by_magic = b => b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg'
  : b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'png'
  : b.subarray(0, 3).toString('latin1') === 'GIF' ? 'gif'
  : b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'webp' : null;

let sharpP; const getSharp = () => (sharpP ||= import('sharp').then(m => m.default).catch(() => null));

/** Validates the real file type from its bytes, decodes it (when sharp is available), shrinks big images, stores it. */
export async function saveImage(buffer) {
  const ext = ext_by_magic(buffer);
  if (!ext) fail('Only JPG, PNG, WebP or GIF images are allowed');
  let data = buffer;
  const sharp = await getSharp();
  if (sharp) {
    try {
      const img = sharp(buffer, { failOn: 'error' }), meta = await img.metadata();
      if (ext !== 'gif' && meta.width > 2600) data = await sharp(buffer).rotate().resize({ width: 2600 }).toFormat(ext === 'jpg' ? 'jpeg' : ext, { quality: 85 }).toBuffer();
    } catch { fail('That file is not a valid image'); }
  }
  await fs.promises.mkdir(config.uploadDir, { recursive: true });
  const name = `${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  await fs.promises.writeFile(path.join(config.uploadDir, name), data, { mode: 0o644 });
  return { name, url: `${config.uploadUrl}/${name}`, size: data.length };
}
export const safeUploadName = n => (/^[A-Za-z0-9._-]+\.(jpg|png|webp|gif)$/.test(n) && !n.includes('..') ? n : null);
