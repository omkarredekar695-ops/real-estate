# Changes in this revision
Visual/UX (frontend/src/site): `site.css`, `theme.js`, `engine.js`, `Landing.jsx`; `frontend/index.html` (first-paint colour, theme-color).
- Ivory / charcoal / champagne-gold palette via CSS variables; gold buttons with dark text; readable gold text on light and dark sections.
- Solid charcoal navigation bar; Builder menu item removed (Builder section kept); mobile menu ends with an Enquire Now button.
- Hero: removed letters A/U/R/S, "Sky residences", possession line and "AURELIS / 2·3·4 BHK"; headline sized from viewport width+height; photo strip now positioned from the headline's measured bottom edge so they cannot overlap.
- One image radius and one box radius; floor-plan cards no longer overflow; pause button and sticky Enquire pill given clear backgrounds/edges.
- Enquiry form: inline error messages instead of alert(), double-submit guard.
Server (backward compatible, no schema change): `server/src/index.js` (duplicate-lead guard within 2 minutes, `GET /api/health`), `server/src/lib.js` (optional `DB_SSL`).
Added: `.env.example`, `DEPLOY.md`, this file. The admin panel styling was not changed.
