// Photographic image layer. Replaces the old procedural SVG artwork.
//
// Resolution order for any image slot:
//   1. an image configured in the database / admin (upload or https URL)  -> always wins
//   2. a licensed photograph stored in  frontend/public/photos/  (listed in photos/manifest.json)
//   3. the closest related photograph that does exist (e.g. gym -> clubhouse -> living room)
//   4. a neutral tonal placeholder (_pending.jpg) - never an illustration, never a broken icon
//
// File names are the "slots" below. Drop a .jpg/.webp with that name into public/photos and run
// `npm run photos` (also runs automatically before `npm run build`).

export const PENDING = '/photos/_pending.jpg';

/** slot -> human description (also used by scripts/photos.mjs and the admin help text) */
export const SLOTS = {
  'tower-dusk': 'Luxury residential tower exterior at dusk (portrait, ≥ 1600 px tall)',
  'tower-day': 'Modern residential tower, daylight / first light',
  'skyline-night': 'City skyline with a lit residential skyscraper at night (landscape, ≥ 2400 px wide)',
  'infinity-pool': 'Infinity pool with city view',
  'living-room': 'Luxury living room with floor-to-ceiling windows',
  'bedroom': 'Master bedroom',
  'kitchen': 'Designer kitchen / dining',
  'bathroom': 'Premium bathroom / walk-in wardrobe',
  'lobby': 'Grand residential entrance lobby',
  'rooftop-terrace': 'Rooftop / sky terrace with city view',
  'rooftop-garden': 'Landscaped podium or rooftop garden',
  'gym': 'Fitness studio / gym',
  'clubhouse': 'Clubhouse / private club interior',
  'lounge': 'Co-working or residents’ lounge',
  'kids-play': 'Children’s play area',
  'aerial-city': 'Aerial city / neighbourhood (landscape, ≥ 2400 px wide)',
  'building-detail': 'Facade, balcony or architectural detail',
};

/** legacy `scene` keys stored in existing databases -> ordered photo slots to try */
const SCENE = {
  dusk: ['tower-dusk', 'tower-day'],
  night: ['skyline-night', 'tower-dusk'],
  dawn: ['tower-day', 'tower-dusk'],
  facade: ['building-detail', 'tower-day', 'tower-dusk'],
  pool: ['infinity-pool', 'rooftop-terrace'],
  garden: ['rooftop-garden', 'rooftop-terrace'],
  interior: ['living-room', 'bedroom', 'kitchen'],
  lobby: ['lobby', 'living-room'],
  terrace: ['rooftop-terrace', 'rooftop-garden', 'skyline-night'],
};
/** fallbacks between slots, so one missing file never leaves a hole */
const NEAR = {
  'gym': ['clubhouse', 'living-room'], 'clubhouse': ['lounge', 'living-room'], 'lounge': ['clubhouse', 'living-room'],
  'kids-play': ['rooftop-garden'], 'bathroom': ['bedroom', 'living-room'], 'kitchen': ['living-room'], 'bedroom': ['living-room'],
  'aerial-city': ['skyline-night', 'tower-dusk'], 'infinity-pool': ['rooftop-terrace'], 'lobby': ['living-room'], 'tower-day': ['tower-dusk'],
};
/** caption keywords -> slot. Lets existing items (whose stored scene is generic) get a matching photo. */
const WORDS = [
  [/infinity|pool|deck|swim/i, 'infinity-pool'], [/gym|fitness|workout|wellness|spa/i, 'gym'],
  [/kid|play|child/i, 'kids-play'], [/co-?working|lounge|library/i, 'lounge'], [/club/i, 'clubhouse'],
  [/lobby|arrival|entrance|foyer/i, 'lobby'], [/sky terrace|terrace|rooftop|roof/i, 'rooftop-terrace'],
  [/garden|podium|landscape|park|lawn/i, 'rooftop-garden'], [/bed|suite|master/i, 'bedroom'],
  [/kitchen|dining|pantry/i, 'kitchen'], [/bath|wardrobe|dressing/i, 'bathroom'],
  [/night|skyline/i, 'skyline-night'], [/dusk|tower|exterior|elevation|first light|dawn/i, 'tower-dusk'],
  [/facade|detail|balcon/i, 'building-detail'], [/residence|living|interior|home/i, 'living-room'], [/aerial|location|neighbo/i, 'aerial-city'],
];

let present = {};            // slot -> '/photos/<file>'
let loaded = false;

/** Fetches photos/manifest.json once. Never throws: a missing manifest just means "no local photos yet". */
export async function loadPhotos() {
  if (loaded) return present;
  loaded = true;
  try {
    const r = await fetch('/photos/manifest.json', { cache: 'no-cache' });
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
      const m = await r.json();
      for (const [slot, file] of Object.entries(m.files || {})) if (SLOTS[slot] && /^[\w.-]+$/.test(file)) present[slot] = '/photos/' + file;
    }
  } catch { /* keep placeholders */ }
  return present;
}

const firstPresent = slots => { for (const s of slots) if (present[s]) return present[s]; };
const chain = slot => [slot, ...(NEAR[slot] || []), 'living-room', 'tower-dusk'];

/** best local photo for a slot name, or PENDING */
export const slotPhoto = slot => firstPresent(chain(slot)) || PENDING;

/** local photo for a caption + legacy scene (no database image involved) */
export function sceneSlot(title = '', scene = 'interior', preferScene = false) {
  const byWord = WORDS.find(([re]) => re.test(title));
  const byScene = SCENE[scene] || SCENE.interior;
  if (preferScene || !byWord) return byScene[0];
  return byWord[1];
}
export function scenePhoto(title, scene, preferScene) {
  const slot = sceneSlot(title, scene, preferScene);
  return firstPresent([...chain(slot), ...(SCENE[scene] || [])]) || PENDING;
}

/** image for a database item: its own configured image first, otherwise the matching licensed photo */
export const itemPhoto = (it, fallbackScene = 'interior') => it.image || scenePhoto(it.title, it.scene || fallbackScene, false);

/** image for a single-photo setting (img_about_front etc.) */
export const settingPhoto = (value, slot) => value || slotPhoto(slot);

/** true when `src` is the neutral placeholder (used by the admin to label empty slots) */
export const isPending = src => src === PENDING;

/**
 * Attach to an <img>: if its source fails, swap once to the closest local photo, then to the placeholder.
 * Never leaves a broken-image icon.
 */
export function guard(img, slot = 'living-room') {
  img.addEventListener('error', () => {
    const tried = (img.dataset.tried || '').split('|');
    const next = [slotPhoto(slot), PENDING].find(s => !tried.includes(s) && !img.src.endsWith(s));
    img.dataset.tried = [...tried, img.getAttribute('src')].join('|');
    if (next) img.src = next;
  });
  return img;
}

/**
 * Give every item in ONE section a different photo (no repeats inside a section).
 * Items with their own admin image keep it. Others get their best-matching local photo; if that is already
 * taken, the next closest unused one. With `strict`, an item that finds no unused photo gets null (caller drops it).
 */
export function uniquePhotos(items, fallbackScene = 'interior', { strict = false } = {}) {
  const all = [...new Set(Object.values(present))];
  const used = new Set(items.map(it => it.image).filter(Boolean));
  const out = items.map(it => it.image || null);
  const wants = items.map(it => { const slot = sceneSlot(it.title, it.scene || fallbackScene, false); return [slot, ...(NEAR[slot] || []), ...(SCENE[it.scene || fallbackScene] || []), 'living-room', 'tower-dusk'].map(s => present[s]).filter(Boolean); });
  // pass 1: exact matches first, so a caption like "Master bedroom" wins its own photo; pass 2: closest unused for the rest
  for (const exact of [true, false]) items.forEach((it, i) => {
    if (out[i]) return;
    const pick = exact ? (wants[i][0] && !used.has(wants[i][0]) ? wants[i][0] : null) : ([...wants[i], ...all].find(src => !used.has(src)) || null);
    if (pick) { out[i] = pick; used.add(pick); }
  });
  return out.map((src, i) => src || (strict ? null : scenePhoto(items[i].title, items[i].scene || fallbackScene)));
}
