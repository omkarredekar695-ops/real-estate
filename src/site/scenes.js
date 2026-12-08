// Technical floor-plan drawings. These are functional diagrams (shown when a unit type has no uploaded
// plan image) - all property photography lives in photos.js.
// Stylised floor plans. Rooms are [x, y, w, h, label] on a 400 x 300 canvas.
const PLANS = {
  '2 BHK': [[10, 10, 150, 130, 'Living'], [160, 10, 110, 90, 'Kitchen'], [270, 10, 120, 130, 'Bedroom 1'], [10, 140, 110, 150, 'Bedroom 2'], [120, 140, 90, 70, 'Bath'], [210, 100, 60, 40, 'Utility'], [210, 140, 180, 150, 'Balcony / Deck'], [120, 210, 90, 80, 'Dining']],
  '3 BHK': [[10, 10, 170, 130, 'Living'], [180, 10, 90, 90, 'Kitchen'], [270, 10, 120, 110, 'Master'], [10, 140, 120, 150, 'Bedroom 2'], [130, 140, 100, 70, 'Bath'], [130, 210, 100, 80, 'Bedroom 3'], [230, 120, 160, 40, 'Dressing'], [230, 160, 160, 130, 'Balcony / Deck'], [180, 100, 90, 40, 'Utility']],
  '4 BHK': [[10, 10, 190, 120, 'Grand Living'], [200, 10, 80, 90, 'Kitchen'], [280, 10, 110, 120, 'Master'], [10, 130, 110, 160, 'Bedroom 2'], [120, 130, 100, 80, 'Bedroom 3'], [120, 210, 100, 80, 'Bedroom 4'], [220, 130, 80, 70, 'Study'], [300, 130, 90, 70, 'Bath'], [220, 200, 170, 90, 'Sky Deck'], [200, 100, 80, 30, 'Pantry']],
};
export const planTypes = Object.keys(PLANS);
export function plan(type) {
  const rooms = PLANS[type];
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" role="img" aria-label="${type} floor plan (illustrative)">`;
  rooms.forEach(([x, y, w, h, l], i) => {
    s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${l.includes('Balcony') || l.includes('Deck') ? 'rgba(184,147,90,.12)' : 'rgba(255,255,255,.04)'}" stroke="currentColor" stroke-width="2.4"/>`;
    s += `<text x="${x + w / 2}" y="${y + h / 2 + 3}" text-anchor="middle" font-size="9" letter-spacing="1" fill="currentColor" opacity=".85" font-family="Manrope,system-ui,sans-serif">${l.toUpperCase()}</text>`;
    if (i < 6) s += `<path d="M${x + 8} ${y + h} a14 14 0 0 1 14 -14" stroke="#b8935a" fill="none" stroke-width="1.5"/>`;
  });
  return s + '</svg>';
}
