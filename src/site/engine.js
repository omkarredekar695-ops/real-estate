// Scroll-motion engine ported from the original app.js. React renders the page skeleton;
// this module fills the data-driven blocks from the API and runs the animations.
import { plan } from './scenes.js';
import { TONES, DARK_TONE } from './theme.js';
import { itemPhoto, settingPhoto, slotPhoto, scenePhoto, uniquePhotos, guard, PENDING } from './photos.js';

export function start(API) {
const S = API.settings, I = API.items;
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const DATA = {
  stats: I.stat.map(x => [x.num, x.suffix || '', x.title]),
  builderStats: I.bstat.map(x => [x.num, x.suffix || '', x.title]),
  amenities: I.amenity,
  configs: I.config.map(c => ({ type: c.title, area: c.area || '', price: c.price || '', pts: lines(c.points), img: c.image, plan: c.image2, scene: c.scene })),
  gallery: I.gallery,
  location: I.location.map(x => [x.num, x.unit || '', x.title]),
  quotes: I.quote.map(x => [x.text, x.title]),
  faqs: I.faq.map(x => [x.title, x.text]),
  whatsapp: (S.whatsapp || '').replace(/\D/g, ''),
};

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const seg = (p, a, b) => smooth(clamp((p - a) / (b - a)));
const rgb = h => h.match(/[a-f\d]{2}/gi).map(v => parseInt(v, 16));
const mq = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = mq.matches, paused = reduced;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- photography (database image -> licensed local photo -> neutral placeholder; see photos.js) ---------- */
const pic = (it, fb = 'interior') => itemPhoto(it, fb);
const slot = (key, fb) => settingPhoto(S[key], fb);

const RIBALL = I.ribbon.length ? I.ribbon : [{ title: 'Residence', scene: 'dusk' }];
const RIBPICK = uniquePhotos(RIBALL, 'dusk', { strict: true });
const RIBS = RIBALL.filter((_, i) => RIBPICK[i]), RIBSRC = RIBPICK.filter(Boolean);   // never show the same photo twice in the strip
const HERO = Math.floor(RIBS.length / 2), N = RIBS.length;
const IMG = { dusk: slot('img_about_front', 'tower-dusk'), night: slot('img_campaign', 'skyline-night'), facade: slot('img_builder', 'building-detail') };

/* ---------- build DOM ---------- */
const ribbon = $('#ribbon');
const cards = RIBS.map((r, i) => {
  const b = document.createElement('button'), src = RIBSRC[i], cap = r.title || '';
  b.className = 'ribbon-card'; b.dataset.img = src; b.dataset.cap = cap; b.dataset.cursor = 'VIEW';
  b.setAttribute('aria-label', `View ${cap}`);
  b.innerHTML = `<img src="${esc(src)}" alt="${esc(cap)}" draggable="false"><span class="ribbon-card-label">${esc(cap.toUpperCase())}</span>`;
  guard(b.querySelector('img'), 'tower-dusk'); ribbon.append(b); return b;
});
const setPhoto = (el, src, fbSlot) => { guard(el, fbSlot).src = src; };
setPhoto($('.focus-back'), slot('img_about_back', 'living-room'), 'living-room'); setPhoto($('.focus-front'), IMG.dusk, 'tower-dusk');
setPhoto($('.focus-secondary img'), slot('img_about_secondary', 'rooftop-garden'), 'rooftop-garden'); setPhoto($('.campaign-photo'), IMG.night, 'skyline-night');
setPhoto($('.builder-photo img'), IMG.facade, 'building-detail'); setPhoto($('#loader-img'), S.img_loader || RIBSRC[HERO], 'tower-dusk');

$('#stats').innerHTML = DATA.stats.map(([n, s, l]) => `<div class="stat reveal"><b data-count="${+n || 0}" data-suf="${esc(s)}">0${esc(s)}</b><span>${esc(l)}</span></div>`).join('');
$('#builder-stats').innerHTML = DATA.builderStats.map(([n, s, l]) => `<div class="stat reveal" style="grid-column:auto"><b data-count="${+n || 0}" data-suf="${esc(s)}">0${esc(s)}</b><span>${esc(l)}</span></div>`).join('');
$('#builder-stats').style.gridTemplateColumns = `repeat(${Math.max(1, DATA.builderStats.length)},1fr)`;

const archive = $('#archive');
const AMEN = DATA.amenities.slice(0, 8), AMENSRC = uniquePhotos(AMEN, 'interior');
const archCards = AMEN.map((a, i) => {
  const b = document.createElement('button'); b.className = 'archive-card'; b.dataset.cursor = 'VIEW';
  b.dataset.img = AMENSRC[i]; b.dataset.cap = a.title;
  b.innerHTML = `<img src="${esc(b.dataset.img)}" alt="${esc(a.title)}" loading="lazy"><span>${esc(a.title)}<span>0${i + 1}</span></span>`;
  guard(b.querySelector('img'), 'rooftop-terrace'); b.setAttribute('aria-label', `View ${a.title}`); archive.append(b); return b;
});

// room previews beside the technical plans: real interior photos only (never the placeholder)
const real = slot => { const p = slotPhoto(slot); return p === PENDING ? '' : p; };
const PLANPIC = [() => real('living-room'), () => real('bedroom'), () => real('kitchen'), () => real('bathroom')];
const planArt = c => c.plan ? `<img class="plan-img" src="${esc(c.plan)}" alt="${esc(c.type)} floor plan" loading="lazy">` : plan(c.type);
$('#plans-track').innerHTML =
  `<div class="plan-card intro"><small>Configurations</small><h3>Find the home<br>that fits you.</h3><p class="lead">Scroll to explore the layouts.</p></div>` +
  DATA.configs.map((c, i) => { c.img = c.img || PLANPIC[i % PLANPIC.length](); return `<article class="plan-card"><div class="plan-art">${planArt(c)}</div><div class="plan-info">${c.img ? `<button class="plan-photo" data-img="${esc(c.img)}" data-cap="${esc(c.type)}" data-cursor="VIEW" aria-label="View ${esc(c.type)} photo"><img src="${esc(c.img)}" alt="${esc(c.type)}" loading="lazy"></button>` : ''}<small>${esc(c.type)}</small><h3>${esc(c.area)}</h3><ul>${c.pts.map(p => `<li>${esc(p)}</li>`).join('')}</ul><b style="font-family:var(--serif);font-size:1.6rem;font-weight:400">${esc(c.price)}</b><div style="margin-top:16px"><button class="btn btn-line magnetic" data-open="enquire" data-config="${esc(c.type)}">Enquire</button></div></div></article>`; }).join('') +
  `<div class="plan-card end"><small>Next</small><h3>Walk the<br>floor in person.</h3><button class="btn btn-gold magnetic" data-open="visit">Schedule site visit</button></div>`;
$$('#plans-track .plan-photo img').forEach(i => guard(i, 'living-room'));

const GALSRC = uniquePhotos(DATA.gallery, 'dusk');
$('#gallery-grid').innerHTML = DATA.gallery.map((g, i) => {
  const src = GALSRC[i];
  return `<button class="g ${i < 7 ? 'g' + (i + 1) : 'gx'} img-mask" data-cursor="VIEW" data-img="${esc(src)}" data-cap="${esc(g.title)}" aria-label="View ${esc(g.title)}"><img class="parallax" data-speed="0.07" src="${esc(src)}" alt="${esc(g.title)}" loading="lazy"><span>${esc(g.title)}</span></button>`;
}).join('');
$$('#gallery-grid img').forEach(i => guard(i, 'tower-dusk'));

$('#loc-list').innerHTML = DATA.location.map(([n, u, l]) => `<li class="reveal"><b>${esc(n)}<small> ${esc(u)}</small></b><span>${esc(l)}</span></li>`).join('');
const locImg = settingPhoto(S.img_location, 'aerial-city');
$('.loc-bg').style.backgroundImage = `url("${locImg.replace(/["\\()\s]/g, encodeURIComponent)}")`;
// background images can't fire <img> errors, so probe once and fall back to the placeholder
{ const probe = new Image(); probe.onerror = () => { $('.loc-bg').style.backgroundImage = `url("${slotPhoto('aerial-city')}")`; }; probe.src = locImg; }

$('#price-table').innerHTML = `<div class="price-row head"><span>Configuration</span><span>Carpet area</span><span>Starting price</span><span></span></div>` +
  DATA.configs.map(c => `<div class="price-row"><h3>${esc(c.type)}</h3><span>${esc(c.area)}</span><span class="p">${esc(c.price)}</span><button class="btn btn-line magnetic" data-open="enquire" data-config="${esc(c.type)}">Request price sheet</button></div>`).join('');
$('#quotes').innerHTML = DATA.quotes.map(([q, a]) => `<blockquote class="quote reveal"><p>${esc(q)}</p><cite>${esc(a)}</cite></blockquote>`).join('');
$('#faq-list').innerHTML = DATA.faqs.map(([q, a]) => `<div class="faq-item"><button class="faq-q" aria-expanded="false">${esc(q)}<i></i></button><div class="faq-a"><div><p>${esc(a)}</p></div></div></div>`).join('');
$$('.faq-q').forEach(b => b.addEventListener('click', () => { const it = b.parentElement, o = it.classList.toggle('open'); b.setAttribute('aria-expanded', o); }));
const BRAND = (S.brand || 'AURELIS').toUpperCase();
$('#wordmark').innerHTML = [...BRAND].map(c => `<span>${esc(c)}</span>`).join('');
$('#loader .loader-word').innerHTML = [...BRAND].map((c, i) => `<span style="--i:${i}">${esc(c)}</span>`).join('');

/* ---------- split headings ---------- */
function splitHeading(el) {
  let i = 0;
  const walk = node => [...node.childNodes].forEach(n => {
    if (n.nodeType === 3) {
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(t => {
        if (!t) return;
        if (/^\s+$/.test(t)) frag.append(' ');
        else { const w = document.createElement('span'); w.className = 'w'; const in_ = document.createElement('span'); in_.textContent = t; in_.style.setProperty('--i', i++); w.append(in_); frag.append(w); }
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
  });
  walk(el);
}
$$('.split').forEach(splitHeading);

/* ---------- reveal on view ---------- */
const sceneParents = '.hero-spread,.focus-copy,.campaign-message,.hero-title,.archive-heading';
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('visible'); io.unobserve(e.target);
  const c = e.target.querySelector('[data-count]') || (e.target.dataset.count ? e.target : null);
  if (c) countUp(c);
}), { threshold: .12 });
$$('.reveal,.split,.img-mask').forEach(el => { if (!el.closest(sceneParents)) io.observe(el); else if (el.closest('.archive-heading')) io.observe(el); });
function countUp(el) {
  const to = +el.dataset.count, suf = el.dataset.suf || '', t0 = performance.now(), dec = to % 1 ? 1 : 0;
  const step = t => { const p = reduced ? 1 : seg((t - t0) / 1400, 0, 1); el.textContent = (to * p).toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + suf; if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- dialog / forms ---------- */
const dlg = $('#dlg'), dlgBody = $('#dlg-body'), dlgInner = $('.dlg-inner');
const configOpts = [...DATA.configs.map(c => c.type), 'Not sure yet'];
const fld = (name, label, type = 'text', extra = '', full = false) => `<div class="f${full ? ' full' : ''}"><label for="{id}-${name}">${label}</label>${type === 'select' ? `<select id="{id}-${name}" name="${name}">${extra}</select>` : type === 'textarea' ? `<textarea id="{id}-${name}" name="${name}" rows="2" ${extra}></textarea>` : `<input id="{id}-${name}" name="${name}" type="${type}" ${extra}>`}<span class="msg"></span></div>`;
const cfgSel = `<option value="">Select</option>` + configOpts.map(o => `<option>${esc(o)}</option>`).join('');
const timeSel = `<option value="">Select</option>` + ['10:00 AM', '12:00 PM', '2:00 PM', '4:00 PM', '6:00 PM'].map(o => `<option>${o}</option>`).join('');
const FORMS = {
  enquire: fld('name', 'Name', 'text', 'autocomplete="name" required') + fld('phone', 'Phone', 'tel', 'autocomplete="tel" required') + fld('email', 'Email', 'email', 'autocomplete="email"') + fld('config', 'Interested in', 'select', cfgSel) + fld('message', 'Message', 'textarea', '', true) + '<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="form-error" role="alert"></p><button class="btn btn-gold magnetic" type="submit">Send enquiry</button>',
  visit: fld('name', 'Name', 'text', 'autocomplete="name" required') + fld('phone', 'Phone', 'tel', 'autocomplete="tel" required') + fld('email', 'Email', 'email', 'autocomplete="email"') + fld('config', 'Configuration', 'select', cfgSel) + fld('date', 'Preferred date', 'date', 'required') + fld('time', 'Preferred time', 'select', timeSel) + fld('message', 'Message', 'textarea', '', true) + '<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="form-error" role="alert"></p><button class="btn btn-gold magnetic" type="submit">Book site visit</button>',
};
function mountForm(form, type, id, onDone, preset = {}) {
  form.innerHTML = FORMS[type].replaceAll('{id}', id);
  const d = form.elements.date; if (d) { const t = new Date(); d.min = t.toISOString().slice(0, 10); }
  if (preset.config && form.elements.config) form.elements.config.value = preset.config;
  const err = (el, m) => { el.closest('.f').classList.toggle('err', !!m); el.closest('.f').querySelector('.msg').textContent = m || ''; return !m; };
  form.onsubmit = e => {
    e.preventDefault();
    const f = form.elements; let ok = true;
    ok = err(f.name, f.name.value.trim().length < 2 ? 'Please enter your name' : '') && ok;
    ok = err(f.phone, /^\+?[\d\s-]{8,16}$/.test(f.phone.value.trim()) ? '' : 'Enter a valid phone number') && ok;
    ok = err(f.email, f.email.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value) ? 'Enter a valid email' : '') && ok;
    if (type === 'visit') { ok = err(f.date, f.date.value ? '' : 'Pick a date') && ok; ok = err(f.time, f.time.value ? '' : 'Pick a time') && ok; }
    if (!ok) return;
    const rec = Object.fromEntries(new FormData(form)); rec.type = type; rec.source = preset.source || 'home';
    if (form.dataset.busy) return;                                   // ignore double clicks / repeated Enter while a request is in flight
    const msgBox = form.querySelector('.form-error'); msgBox.textContent = '';
    const btn = form.querySelector('button[type=submit]'); form.dataset.busy = '1'; btn.disabled = true; const label = btn.textContent; btn.textContent = 'Sending…';
    fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec) })
      .then(async r => { const j = await r.json().catch(() => ({})); if (r.ok) return onDone(rec); if (j.fields) Object.entries(j.fields).forEach(([k, m]) => f[k] && err(f[k], m)); else msgBox.textContent = j.error || 'Something went wrong. Please try again.'; })
      .catch(() => { msgBox.textContent = 'Network problem. Please check your connection and try again.'; })
      .finally(() => { delete form.dataset.busy; btn.disabled = false; btn.textContent = label; });
  };
}
const thanksHTML = (type, rec) => `<div class="thanks"><div class="tick">✓</div><h3>Thank you, ${esc(rec.name.split(' ')[0])}.</h3><p>${type === 'visit' ? `Your visit request for ${esc(rec.date)} at ${esc(rec.time)} is noted.` : 'Your enquiry is noted.'} Our team will contact you shortly.</p>${DATA.whatsapp ? `<a class="btn btn-gold" target="_blank" rel="noopener" href="https://wa.me/${DATA.whatsapp}?text=${encodeURIComponent('Hi, I just enquired about ' + S.brand + '.')}">Continue on WhatsApp</a>` : ''}</div>`;

function openDialog(type, preset = {}) {
  dlgInner.classList.remove('light');
  if (type === 'disclaimer') dlgBody.innerHTML = `<h3>Disclaimer</h3><p class="lead" style="color:var(--muted)">${esc(S.disclaimer)}</p>`;
  else {
    dlgBody.innerHTML = `<h3>${type === 'visit' ? 'Schedule a site visit' : 'Enquire now'}</h3><p class="lead" style="margin-top:6px;color:var(--muted)">${type === 'visit' ? 'Choose a date and time that suits you.' : 'Tell us a little and we’ll be in touch.'}</p><form class="form" novalidate></form>`;
    mountForm($('form', dlgBody), type, 'dlg', rec => { dlgBody.innerHTML = thanksHTML(type, rec); }, preset);
  }
  show();
}
function openLightbox(src, cap) { dlgInner.classList.add('light'); dlgBody.innerHTML = `<img src="${esc(src)}" alt="${esc(cap)}">`; guard($('img', dlgBody), 'living-room'); show(); }
function show() { if (!dlg.open) dlg.showModal(); document.body.classList.add('modal'); }
dlg.addEventListener('close', () => document.body.classList.remove('modal'));
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
$('.dlg-x').addEventListener('click', () => dlg.close());

// inline contact forms
const tabs = $('.tabs'), fe = $('#form-enquire'), fv = $('#form-visit'), th = $('#thanks');
mountForm(fe, 'enquire', 'c1', rec => done('enquire', rec)); mountForm(fv, 'visit', 'c2', rec => done('visit', rec));
function done(type, rec) { fe.hidden = fv.hidden = true; tabs.hidden = true; th.hidden = false; th.innerHTML = thanksHTML(type, rec) + '<button class="btn btn-line" id="thanks-back" style="margin-top:12px">Send another</button>'; $('#thanks-back').onclick = () => { th.hidden = tabs.hidden = false; mountForm(fe, 'enquire', 'c1', r => done('enquire', r)); mountForm(fv, 'visit', 'c2', r => done('visit', r)); setTab(type); }; }
function setTab(t) { tabs.classList.toggle('visit', t === 'visit'); $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); fe.hidden = t !== 'enquire'; fv.hidden = t !== 'visit'; }
$$('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o) { if (o.closest('dialog')) return; e.preventDefault(); menu.classList.remove('open'); mbtn.setAttribute('aria-expanded', false); openDialog(o.dataset.open, { config: o.dataset.config, source: o.closest('section')?.id || 'header' }); return; }
  const l = e.target.closest('[data-img]'); if (l) { if (l.classList.contains('ribbon-card') && dragDistance > 7) return; openLightbox(l.dataset.img, l.dataset.cap); return; }
  if (e.target.closest('[data-brochure]')) { e.preventDefault(); brochure(); }
});
function brochure() {
  const rows = DATA.configs.map(c => `<tr><td>${esc(c.type)}</td><td>${esc(c.area)}</td><td>${esc(c.price)}</td></tr>`).join('');
  const html = `<!doctype html><meta charset="utf-8"><title>${esc(S.brand)} brochure</title><body style="font-family:Georgia,serif;max-width:720px;margin:48px auto;color:#1b1d22"><h1>${esc(S.brand)}</h1><p>By ${esc(S.builder)} · ${esc(S.address)}</p><table border="1" cellpadding="10" style="border-collapse:collapse;width:100%"><tr><th>Config</th><th>Carpet area*</th><th>Starting price*</th></tr>${rows}</table><p><small>RERA: ${esc(S.rera)}. Indicative values; please confirm with the developer.</small></p></body>`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'brochure.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- menu, anchors, smooth wheel ---------- */
const menu = $('#mobile-menu'), mbtn = $('.menu-btn');
mbtn.addEventListener('click', () => { const o = menu.classList.toggle('open'); mbtn.setAttribute('aria-expanded', o); });
let target = scrollY, lastSet = scrollY, smoothOn = fine && !reduced;
const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
addEventListener('wheel', e => {
  if (!smoothOn || document.body.classList.contains('modal') || e.ctrlKey) return;
  e.preventDefault(); target = clamp(target + e.deltaY * (e.deltaMode === 1 ? 32 : 1), 0, maxScroll());
}, { passive: false });
addEventListener('scroll', () => { if (Math.abs(scrollY - lastSet) > 3) target = scrollY; }, { passive: true });
function goTo(y) { menu.classList.remove('open'); mbtn.setAttribute('aria-expanded', false); if (smoothOn) target = clamp(y, 0, maxScroll()); else scrollTo({ top: y }); }
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const el = $(a.getAttribute('href')); if (!el) return; e.preventDefault();
  goTo(a.getAttribute('href') === '#top' ? 0 : el.getBoundingClientRect().top + scrollY - (el.classList.contains('chapter') ? 0 : $('#header').offsetHeight));
}));

/* ---------- cursor + magnetic ---------- */
const cur = $('.cursor'); let cx = innerWidth / 2, cy = innerHeight / 2, mx = cx, my = cy;
addEventListener('pointermove', e => {
  mx = e.clientX; my = e.clientY;
  const t = e.target.closest?.('[data-cursor]'); cur.classList.toggle('label', !!t); if (t) cur.querySelector('span').textContent = t.dataset.cursor;
  pointerX = (e.clientX / innerWidth - .5) * 2; pointerY = (e.clientY / innerHeight - .5) * 2;
  const m = e.target.closest?.('.magnetic'); if (m) { const r = m.getBoundingClientRect(); m.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .22}px,${(e.clientY - r.top - r.height / 2) * .3}px)`; }
}, { passive: true });
addEventListener('pointerout', e => { const m = e.target.closest?.('.magnetic'); if (m) m.style.transform = ''; });

/* ---------- scroll-motion engine ---------- */
const chap = { hero: $('#hero'), focus: $('#about'), campaign: $('#campaign'), archive: $('#amenities'), plans: $('#plans') };
// Page background colours live in theme.js (change them there).
let ranges = {}, tones = [], par = [], W = innerWidth, H = innerHeight, pageMax = 1, ribCY = H * .12, ribBH = H * .36;
let pointerX = 0, pointerY = 0, leanX = 0, leanY = 0, phase = 0, dragging = false, dragStart = 0, dragPrev = 0, dragDistance = 0, dragVel = 0, phaseStart = 0, hoverCard = -1, ambient = 0;
let introAt = Infinity, scroll = scrollY, lastT = 0;
const lift = cards.map(() => 0);
cards.forEach((c, i) => { c.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hoverCard = i; }); c.addEventListener('pointerleave', () => { if (hoverCard === i) hoverCard = -1; }); });
function measure() {
  W = innerWidth; H = innerHeight; pageMax = Math.max(1, document.documentElement.scrollHeight - H);
  for (const [k, el] of Object.entries(chap)) ranges[k] = { top: el.offsetTop, len: Math.max(1, el.offsetHeight - H) };
  tones = Object.entries(TONES).map(([id, c]) => { const el = document.getElementById(id === 'about' ? 'about' : id === 'hero' ? 'hero' : id); return el && { top: id === 'hero' ? 0 : el.offsetTop - H * .45, c: rgb(c) }; }).filter(Boolean).sort((a, b) => a.top - b.top);
  const ft = $('.footer'); tones.push({ top: ft.offsetTop - H * .45, c: rgb(DARK_TONE) });
  par = $$('.parallax').map(el => { const p = el.parentElement.getBoundingClientRect(); return { el, top: p.top + scrollY, h: p.height, s: +el.dataset.speed || 0 }; });
  ranges.footer = { top: ft.offsetTop, h: ft.offsetHeight };
  layoutHero();
  layoutArchive();
}
// Photo strip: starts a fixed gap under the headline and ends above the scroll hint / mobile bar, centred in that space.
function layoutHero() {
  const m = W <= 760, ht = $('.hero-title');
  const top = ht.offsetTop + ht.offsetHeight + (m ? 20 : 30), bottom = H - (m ? (H < 520 ? 76 : 120) : 84), avail = Math.max(0, bottom - top);
  ribBH = Math.max(96, Math.min(H * (m ? .34 : .38), avail * .92));
  ribCY = (top + bottom) / 2 - H / 2;
}
let archX = () => 0, archY = () => 0, archTravel = 0;
function layoutArchive() {
  const m = W <= 760, cw = m ? W * .4 : Math.min(W * .25, 380), chh = cw * 1.12, gap = m ? 16 : Math.max(28, W * .028), gx = (W - 2 * cw) / (m ? 3 : 2.6);
  const colX = c => c ? W - gx - cw : gx, top0 = H * .74, rows = Math.ceil(archCards.length / 2);
  archCards.forEach(el => { el.style.width = cw + 'px'; el.style.height = chh + 'px'; });
  archX = i => colX(i % 2); archY = i => top0 + Math.floor(i / 2) * (chh + gap) + (i % 2 ? (m ? 36 : chh * .38) : 0);
  const last = Math.max(...archCards.map((_, i) => archY(i))) + chh;
  archTravel = Math.max(0, last - H * .86);
}
new ResizeObserver(measure).observe(document.body); addEventListener('resize', measure); document.fonts?.ready.then(measure); measure();
const prog = k => clamp((scroll - ranges[k].top) / ranges[k].len);

const heroTitle = $('.hero-title'), heroTop = $('.hero-top'), heroBottom = $('.hero-bottom'), spread = $('.hero-spread');
const fPhoto = $('.focus-photo'), fFront = $('.focus-front'), fSec = $('.focus-secondary'), fCopy = $('.focus-copy'), fSides = $$('.focus-side');
const cPhoto = $('.campaign-photo'), w1 = $('.word-one'), w2 = $('.word-two'), cMsg = $('.campaign-message');
const aHead = $('.archive-heading'), cross = $('.crosshair'), track = $('#plans-track'), pbar = $('.plans-bar span');
const header = $('#header'), bar = $('.page-progress span'), sticky = $('.sticky-cta'), marks = $$('.wordmark span'), indexes = $$('.scene-index');
let lastExpanded = false;

function frame(time) {
  const dt = Math.min(time - lastT || 16, 48); lastT = time;
  const modal = document.body.classList.contains('modal');
  if (smoothOn && Math.abs(target - scrollY) > .5 && !modal) { lastSet = scrollY + (target - scrollY) * (1 - Math.exp(-dt / 75)); scrollTo(0, lastSet); }
  const prev = scroll;
  scroll = reduced ? scrollY : mix(scroll, scrollY, 1 - Math.exp(-dt / (smoothOn ? 40 : 90)));
  if (Math.abs(scroll - scrollY) < .05) scroll = scrollY;
  const mobile = W <= 760, hp = prog('hero'), unfold = seg(hp, .14, .82), out = seg(hp, .05, .35);
  const intro = reduced ? 1 : seg((time - introAt) / 1000, .2, 1.4);

  /* hero ribbon */
  if (!paused && !modal && !dragging && hp < .06) { ambient += dt; phase += dt * .00055 * (1 - .85 * Math.max(...lift)); }
  if (hp > .015) { const t = Math.round(phase / N) * N; phase = mix(phase, t, 1 - Math.exp(-dt / 180)); }
  dragVel *= Math.exp(-dt / 140);
  if (!dragging && !paused && !modal && hp < .06) phase += dragVel / (W / (mobile ? 4 : 7)) * .18;
  leanX = mix(leanX, reduced ? 0 : pointerX, 1 - Math.exp(-dt / 320)); leanY = mix(leanY, reduced ? 0 : pointerY, 1 - Math.exp(-dt / 320));
  const bh = ribBH, bw = Math.min(mobile ? W * .27 : W * .11, bh * .6), gap = bw * (mobile ? 1.11 : 1.124);
  const bend = (reduced ? 0 : Math.sin(ambient / 2600) * .02 + leanY * .02) * (1 - seg(hp, .01, .18));
  const fl = Math.max(...lift);
  cards.forEach((el, i) => {
    let n = ((i - HERO + phase) % N + N) % N; if (n > N / 2) n -= N;
    const an = Math.abs(n);
    lift[i] = mix(lift[i], hoverCard === i && !dragging && hp < .1 ? 1 : 0, 1 - Math.exp(-dt / (hoverCard === i ? 110 : 220)));
    const curve = Math.cos(n * (.17 + bend)), sy = clamp(curve, .3, 1) * (1 + .07 * lift[i]);
    let x = n * gap * (1 - .035 * an) * mix(.15, 1, intro), y = -an * 4 - 12 * lift[i] + ribCY * (1 - unfold);
    let w = bw, h = bh, rot = -n * 6, op = clamp((6.1 - an) * 1.4) * (1 - seg(hp, .13, .55)) * intro * (1 - .35 * clamp(fl - lift[i])), z = Math.round(20 - an) + (lift[i] > .05 ? 20 : 0);
    if (i === HERO && unfold > 0) {
      const tw = W * (mobile ? .88 : .445), th = H * (mobile ? .38 : .73), tcx = W * (mobile ? .06 : .045) + tw / 2 - W / 2, tcy = H * (mobile ? .135 : .16) + th / 2 - H / 2;
      x = mix(x, tcx, unfold); y = mix(y, tcy, unfold); w = mix(bw, tw, unfold); h = mix(bh, th, unfold); rot = mix(rot, 0, unfold); op = intro; z = 25;
      el.style.setProperty('--sy', 1); el.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,0) rotateY(${rot}deg)`;
    } else {
      x += x * unfold * .45; y += unfold * (i % 2 ? 100 : -100);
      el.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,${-an * 28}px) rotateY(${rot}deg) scale(${1 + .0 * lift[i]},${sy})`;
    }
    el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.opacity = op; el.style.zIndex = z;
    const dead = hp > .55 && i !== HERO; el.style.pointerEvents = dead ? 'none' : ''; el.tabIndex = dead ? -1 : 0;
  });
  heroTitle.style.opacity = 1 - out; heroTitle.style.transform = `translateY(${-out * 35}px)`;
  heroTop.style.opacity = heroBottom.style.opacity = 1 - out; heroTop.style.pointerEvents = heroBottom.style.pointerEvents = out > .95 ? 'none' : '';
  const sa = seg(hp, .49, .9); spread.style.opacity = sa; spread.style.transform = `translateY(${(1 - sa) * 60}px)`; spread.classList.toggle('in', sa > .55);
  const ex = sa > .8; if (ex !== lastExpanded) { spread.setAttribute('aria-hidden', String(!ex)); spread.inert = !ex; lastExpanded = ex; }
  spread.style.pointerEvents = ex ? '' : 'none';
  indexes[0].style.opacity = sa; indexes[1].style.opacity = seg(prog('focus'), .5, .94);

  /* focus: mask swap, then expand to editorial */
  const fp = prog('focus'), swap = seg(fp, .1, .45), exp = seg(fp, .5, .94);
  fFront.style.clipPath = `inset(${(1 - swap) * 100}% 0 0 0)`;
  fPhoto.style.width = mix(W * (mobile ? .5 : .25), W * (mobile ? .84 : .43), exp) + 'px'; fPhoto.style.height = mix(H * (mobile ? .5 : .65), H * (mobile ? .4 : .74), exp) + 'px';
  fPhoto.style.transform = `translate(-50%,-50%) translate3d(${-W * (mobile ? 0 : .235) * exp}px,${mobile ? -H * .12 * exp : H * .035 * exp}px,0)`;
  fSec.style.opacity = exp; fSec.style.transform = `translateY(${60 * (1 - exp)}px)`; fCopy.style.opacity = exp; fCopy.style.transform = `translateY(${25 * (1 - exp)}px)`; fCopy.classList.toggle('in', exp > .45);
  fCopy.style.pointerEvents = exp > .8 ? '' : 'none'; fSides.forEach(el => el.style.opacity = 1 - seg(fp, .4, .64));

  /* campaign: words split apart */
  const cp = prog('campaign'), split = seg(cp, .15, .72), msg = seg(cp, .52, .86);
  cPhoto.style.transform = `scale(${mix(1.04, 1.17, cp)}) translateY(${-cp * 3}%)`;
  w1.style.transform = `translate(-50%,-90%) translate(${-W * .27 * split}px,${-H * .3 * split}px) scale(${mix(1, mobile ? .6 : .5, split)})`;
  w2.style.transform = `translate(-50%,-5%) translate(${W * .27 * split}px,${H * .31 * split}px) scale(${mix(1, mobile ? .8 : .7, split)})`;
  cMsg.style.opacity = msg; cMsg.style.transform = `translate(-50%,${mix(-38, -50, msg)}%)`; cMsg.style.pointerEvents = msg > .8 ? '' : 'none'; cMsg.classList.toggle('in', msg > .3);

  /* amenities: two big columns of rounded photos that drift upward - laid out in px so no two photos ever overlap */
  const ap = prog('archive');
  archCards.forEach((el, i) => {
    el.style.left = archX(i) + 'px'; el.style.top = archY(i) + 'px';
    el.style.transform = `translateY(${-ap * archTravel}px)`;
  });
  cross.style.transform = `translate(-50%,-50%) rotate(${reduced ? 0 : ap * 270}deg)`;
  aHead.style.opacity = 1 - seg(ap, .06, .3); aHead.style.transform = `translate(-50%,-50%) translateY(${-ap * 100}px)`;

  /* floor plans: horizontal scroll */
  const pp = seg(prog('plans'), .04, .96), tw = track.scrollWidth, shift = Math.max(0, tw - W);
  track.style.transform = `translateX(${-pp * shift}px)`; pbar.style.transform = `scaleX(${pp})`;

  /* parallax (uses CSS `translate` so hover transforms still work) */
  par.forEach(({ el, top, h, s }) => { const d = scroll + H / 2 - top - h / 2; if (Math.abs(d) < H + h) el.style.translate = `0 ${reduced ? 0 : clamp(d * s, -90, 90)}px`; });

  /* footer wordmark */
  const fv = clamp((scroll + H - ranges.footer.top) / (ranges.footer.h * .85));
  marks.forEach((m, i) => m.style.transform = `translateY(${(1 - seg(fv, i * .06, .5 + i * .06)) * 105}%)`);

  /* page tone + ink */
  let tone = tones[tones.length - 1].c;
  for (let i = 0; i < tones.length - 1; i++) if (scroll <= tones[i + 1].top + H * .25) { const t = seg(scroll, tones[i + 1].top - H * .5, tones[i + 1].top + H * .25); tone = tones[i].c.map((v, j) => mix(v, tones[i + 1].c[j], t)); break; }
  const L = (.299 * tone[0] + .587 * tone[1] + .114 * tone[2]) / 255, k = seg(L, .25, .55), ink = [mix(246, 27, k), mix(241, 29, k), mix(231, 34, k)].map(Math.round).join(',');
  const st = document.body.style; st.setProperty('--page', `rgb(${tone.map(Math.round)})`); st.setProperty('--ink', `rgb(${ink})`); st.setProperty('--muted', `rgba(${ink},.68)`); st.setProperty('--goldtext', L < .4 ? '#e3cc9b' : '#7a5c1f'); st.setProperty('--rule', `rgba(${ink},.18)`); st.setProperty('--card', L < .4 ? 'rgba(255,255,255,.05)' : 'rgba(255,250,240,.6)');
  header.classList.toggle('scrolled', scroll > H * .12); bar.style.transform = `scaleX(${clamp(scroll / pageMax)})`;
  const inContact = scroll + H > $('#contact').offsetTop + 200;
  sticky.classList.toggle('show', hp > .6 && !inContact);
  cur.style.display = fine ? '' : 'none'; cx = mix(cx, mx, 1 - Math.exp(-dt / 60)); cy = mix(cy, my, 1 - Math.exp(-dt / 60)); cur.style.transform = `translate(${cx}px,${cy}px)`;
  requestAnimationFrame(frame);
}

/* ribbon drag */
ribbon.addEventListener('pointerdown', e => { if (prog('hero') > .12) return; dragging = true; dragStart = dragPrev = e.clientX; dragDistance = 0; phaseStart = phase; ribbon.classList.add('dragging'); });
addEventListener('pointermove', e => { if (!dragging) return; dragVel = e.clientX - dragPrev; dragPrev = e.clientX; dragDistance = Math.abs(e.clientX - dragStart); phase = phaseStart + (e.clientX - dragStart) / (W / (W <= 760 ? 4 : 7)); }, { passive: true });
const endDrag = () => { dragging = false; ribbon.classList.remove('dragging'); setTimeout(() => dragDistance = 0, 30); };
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
ribbon.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { phase += e.key === 'ArrowLeft' ? 1 : -1; e.preventDefault(); } });
const pauseBtn = $('.motion-control');
const pauseUI = () => { pauseBtn.textContent = paused ? '▶' : 'Ⅱ'; pauseBtn.setAttribute('aria-label', paused ? 'Play ambient motion' : 'Pause ambient motion'); };
pauseBtn.addEventListener('click', () => { paused = !paused; pauseUI(); }); pauseUI();

/* ---------- loader ---------- */
const loader = $('#loader'), ln = $('#loader-n'), lImg = $('#loader-img'); const order = RIBSRC.length > 1 ? RIBSRC.slice(0, 6) : [RIBSRC[0]];
requestAnimationFrame(() => loader.classList.add('go'));
const L0 = performance.now(), LEN = reduced ? 200 : 2100;
(function tick(t) {
  const p = clamp((t - L0) / LEN); ln.textContent = Math.round(smooth(p) * 100); if (!S.img_loader) lImg.src = order[Math.min(order.length - 1, Math.floor(p * order.length))];
  if (p < 1) return requestAnimationFrame(tick);
  loader.classList.add('done'); document.body.classList.remove('loading'); introAt = performance.now() + 250; setTimeout(() => loader.remove(), 1400);
})(L0);
requestAnimationFrame(frame);

}
