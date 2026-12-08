# Licensed photography

Put one photograph per slot here, named exactly as below (`.webp` preferred, `.jpg` also works),
then run `npm run photos` (it also runs before `npm run build` and `npm run dev`).
Only use images you own or hold a licence for. Photos uploaded in the admin always override these.

Recommended: 2400 px on the long side, sRGB, ≤ 400 KB each (WebP quality ~78). Portrait for tower/lobby/interior
slots, landscape for `skyline-night` and `aerial-city`. Use one consistent colour grade across the set.

Slots are listed in `src/site/photos.js` (`SLOTS`); `npm run photos` prints the ones still missing.
`_pending.jpg` is the neutral tonal placeholder shown only while a slot has no photograph.
