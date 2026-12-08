// Page background colours. The scroll engine blends between these as you move down the page.
// ACTIVE picks the light palette; the dark sections (campaign, plans, location, contact) use DARK.
export const ACTIVE = 'ivory';

const DARK = '#1b1d22';   // deep charcoal

const PRESETS = {
  sage:  { a: '#CFDCCB', b: '#E1EADD', c: '#BCCDB7' },
  sand:  { a: '#E3D3B8', b: '#ECDFC7', c: '#D8C5A3' },
  blush: { a: '#ECD3CC', b: '#F4E3DE', c: '#DDBFB6' },
  sky:   { a: '#CFDCEA', b: '#E0E9F3', c: '#B8CBE0' },
  stone: { a: '#D6C7AE', b: '#E8DFD0', c: '#B9A78C' },
  navy:  { a: '#DCE6F0', b: '#EEF3F8', c: '#B8CBE0' },   // previous pale-blue theme (kept so it can be switched back)

  // Warm ivory (current): main background, secondary, and a slightly deeper sand for alternating sections
  ivory: { a: '#F7F2E8', b: '#FBF8F2', c: '#EDE5D3' },
};

const P = PRESETS[ACTIVE] || PRESETS.ivory;

export const TONES = {
  hero: P.a,
  about: P.b,
  campaign: DARK,
  highlights: P.a,
  amenities: P.c,
  plans: DARK,
  gallery: P.b,
  location: DARK,
  pricing: P.a,
  builder: P.c,
  faq: P.b,
  contact: DARK,
};

export const DARK_TONE = DARK;
export const FIRST_PAINT = P.a;
