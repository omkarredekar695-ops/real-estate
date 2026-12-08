// Installer:  npm run setup -- [admin-username] [admin-password]
// Creates tables, seeds the original Aurelis content (once) and creates the first admin.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool, ROOT, SETTING_TYPES } from './lib.js';

const schema = fs.readFileSync(path.join(ROOT, 'database', 'schema.sql'), 'utf8');
for (const sql of schema.split(';').map(s => s.trim()).filter(Boolean)) await pool.query(sql);
console.log('Tables ready.');

/* ---- default settings ---- */
const settings = {
  brand: 'AURELIS', builder: 'Halden Developers', address: 'Skyline Avenue, Your City', possession: 'Possession: to be announced',
  startPrice: '₹ X.XX Cr*', configLine: '2 · 3 · 4 BHK', rera: 'To be added', phone: '+00 00000 00000', whatsapp: '000000000000',
  email: 'hello@aurelis.example', hours: 'Mon–Sun · 10 am – 7 pm',
  heroLead: 'Sky residences of 2, 3 and 4 bedrooms, set above landscaped podium gardens, with a private club and a rooftop sky terrace.',
  aboutText: 'Aurelis Heights is a single-tower residential project. Replace this paragraph with your builder-approved description, land area, tower count, floors and unit numbers once they are confirmed.',
  ticks: 'Double-height entrance lobby\nLandscaped podium with trails and courts\nSky terrace with lounge and fire pit',
  campaignText: 'Wake above the clouds and come home to a skyline of your own.',
  builderText: 'Replace this with the builder’s real story, track record, completed projects, certifications and awards.',
  footerNote: '© Halden Developers. All figures are indicative.',
  disclaimer: 'Images, prices, areas, distances, floors, possession dates, RERA details and statistics on this site are indicative and do not constitute an offer. Please confirm all details with the developer.',
  metaTitle: 'Aurelis Heights — Sky Residences by Halden Developers',
  metaDesc: 'Aurelis Heights: luxury sky residences. Explore the tower, amenities, floor plans, location and book a site visit.',
};
for (const k of Object.keys(SETTING_TYPES)) await pool.execute('INSERT IGNORE INTO settings (k, v) VALUES (?, ?)', [k, settings[k] ?? '']);

/* ---- default items (only if empty). `scene` = which licensed photo (frontend/public/photos) shows until one is uploaded; captions refine it ---- */
const [[{ n: count }]] = await pool.query('SELECT COUNT(*) n FROM items');
if (count === 0) {
  const order = {};
  const add = (kind, title, meta = {}) => pool.execute('INSERT INTO items (kind,title,image,meta,sort_order) VALUES (?,?,?,?,?)', [kind, title, '', JSON.stringify(meta), (order[kind] = (order[kind] || 0) + 1)]);
  for (const [t, s] of [['Infinity pool', 'pool'], ['Living room', 'interior'], ['Grand lobby', 'lobby'], ['Sky terrace', 'terrace'], ['Podium garden', 'garden'], ['Tower at dusk', 'dusk'], ['Night skyline', 'night'], ['Master bedroom', 'interior'], ['Designer kitchen', 'interior'], ['Facade detail', 'facade'], ['First light', 'dawn']]) await add('ribbon', t, { scene: s });
  for (const [n, s, seed] of [['Sky terrace', 'terrace', 4], ['Infinity pool', 'pool', 2], ['Podium garden', 'garden', 5], ['Grand lobby', 'lobby', 3], ['Private club', 'interior', 8], ['Fitness studio', 'interior', 6], ['Kids’ play', 'garden', 9], ['Co-working lounge', 'interior', 12]]) await add('amenity', n, { scene: s, seed });
  for (const [t, a, pts] of [['2 BHK', 'XXX sq.ft*', '2 bedrooms · 2 baths\nSky deck\nIsland kitchen'], ['3 BHK', 'XXXX sq.ft*', '3 bedrooms · 3 baths\nDressing + study nook\nWraparound deck'], ['4 BHK', 'XXXX sq.ft*', '4 bedrooms · 4 baths\nPrivate lift lobby\nGrand living + sky deck']]) await add('config', t, { area: a, price: '₹ X.XX Cr*', points: pts });
  for (const [n, s, seed] of [['Tower at dusk', 'dusk', 3], ['Residence', 'interior', 4], ['Master bedroom', 'interior', 2], ['Pool deck', 'pool', 5], ['Sky terrace', 'terrace', 7], ['Lobby', 'lobby', 6], ['Facade detail', 'facade', 9]]) await add('gallery', n, { scene: s, seed });
  for (const [n, s, l] of [[42, '', 'Floors*'], [3.5, '', 'Acre site*'], [28, '+', 'Amenities*'], [70, '%', 'Open space*']]) await add('stat', l, { num: String(n), suffix: s });
  for (const [n, s, l] of [[15, '+', 'Years*'], [12, '', 'Projects*'], [5000, '+', 'Homes*']]) await add('bstat', l, { num: String(n), suffix: s });
  for (const [n, u, l] of [['10', 'min*', 'Metro station'], ['15', 'min*', 'Business district'], ['20', 'min*', 'International airport'], ['05', 'min*', 'Schools & hospitals'], ['08', 'min*', 'Shopping & dining'], ['12', 'min*', 'Waterfront & parks']]) await add('location', l, { num: n, unit: u });
  for (const [q, a] of [['“Placeholder testimonial. Replace with a real, permitted customer quote.”', 'Resident name · Tower'], ['“The views, the plans, the finish — everything felt considered.”', 'Sample reviewer*']]) await add('quote', a, { text: q });
  for (const [q, a] of [['What configurations are available?', 'Placeholder: 2, 3 and 4 BHK sky residences. Edit this answer with the confirmed unit mix.'], ['What is the possession timeline?', 'Possession date to be announced. Add the RERA-registered date here once confirmed.'], ['Is the project RERA registered?', 'RERA registration number: to be added. Publish only the verified number.'], ['Can I schedule a site visit?', 'Yes. Use the “Schedule site visit” button and pick a date and time.']]) await add('faq', q, { text: a });
  console.log('Default content seeded.');
}

/* ---- first admin ---- */
const [[{ n: admins }]] = await pool.query('SELECT COUNT(*) n FROM admins');
if (admins === 0) {
  const user = process.argv[2] || 'admin';
  const pass = process.argv[3] || crypto.randomBytes(12).toString('base64url').slice(0, 14);
  await pool.execute('INSERT INTO admins (username, password_hash) VALUES (?, ?)', [user, await bcrypt.hash(pass, 11)]);
  console.log(`\nAdmin created.\n  Username: ${user}\n  Password: ${pass}\n  (change it from Admin → Account after signing in)`);
} else console.log('Admin already exists – left unchanged.');

await pool.end();
