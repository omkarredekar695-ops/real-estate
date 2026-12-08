import React, { memo, useEffect } from 'react';
import { start } from './engine.js';
import { loadPhotos } from './photos.js';

const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
// Primary navigation: [section id, label]. Enquire Now is the separate button next to it.
const NAV = [['about', 'Project'], ['amenities', 'Amenities'], ['plans', 'Floor Plans'], ['gallery', 'Gallery'], ['location', 'Location'], ['pricing', 'Pricing']];
const tel = s => String(s || '').replace(/[^\d+]/g, '');

// The scroll engine takes over the DOM inside this component after mount, so it must render once and never update.
function Landing({ data }) {
  const S = data.settings;
  const brand = (S.brand || 'AURELIS').toUpperCase();

  useEffect(() => {
    if (window.__siteStarted) { location.reload(); return; }   // dev hot-reload safety
    window.__siteStarted = true;
    document.title = S.metaTitle || `${brand} — ${S.builder}`;
    const setMeta = (sel, attrs) => { let m = document.head.querySelector(sel); if (!m) { m = document.createElement('meta'); document.head.append(m); } Object.entries(attrs).forEach(([k, v]) => m.setAttribute(k, v)); };
    setMeta('meta[name=description]', { name: 'description', content: S.metaDesc || '' });
    setMeta('meta[property="og:title"]', { property: 'og:title', content: S.metaTitle || brand });
    setMeta('meta[property="og:description"]', { property: 'og:description', content: S.metaDesc || '' });
    const ld = document.createElement('script'); ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Residence', name: S.brand, description: S.metaDesc, address: { '@type': 'PostalAddress', streetAddress: S.address } });
    document.head.append(ld);
    loadPhotos().finally(() => start(data));   // read the local-photo manifest first so every slot resolves once
  }, []);

  return (<>
    <div id="loader" aria-hidden="true">
      <div className="loader-word"></div>
      <div className="loader-frame"><img id="loader-img" alt="" /></div>
      <div className="loader-count"><b id="loader-n">0</b>%</div>
    </div>

    <div className="page-progress"><span></span></div>
    <div className="cursor" aria-hidden="true"><i></i><span></span></div>

    <header id="header">
      <a className="brand" href="#top" aria-label={`${S.brand} home`}>{brand}<small>by {S.builder}</small></a>
      <nav className="nav" aria-label="Primary">
        {NAV.map(([h, t]) => <a key={h} href={`#${h}`}><span data-t={t}>{t}</span></a>)}
      </nav>
      <button className="btn btn-gold magnetic" data-open="enquire">Enquire now</button>
      <button className="menu-btn" aria-label="Menu" aria-expanded="false"><i></i><i></i></button>
    </header>

    <div className="mobile-menu" id="mobile-menu">
      {NAV.map(([h, t]) => <a key={h} href={`#${h}`}>{t}</a>)}
      <button className="btn btn-gold" data-open="enquire">Enquire now</button>
    </div>

    <main id="top">
      {/* 1. HERO */}
      <section className="chapter hero" id="hero">
        <div className="stage">
          <div className="hero-top"><span>{S.address}</span></div>
          <div className="ribbon" id="ribbon"></div>
          <div className="hero-title"><h1>Live <em>above</em><br />the ordinary.</h1></div>
          <div className="hero-bottom"><span className="hint">Drag or scroll</span></div>
          <div className="hero-spread" aria-hidden="true">
            <div className="spread-copy">
              <p className="eyebrow">{S.brand}</p>
              <h2 className="split">A tower that<br />meets the sky <em>halfway.</em></h2>
              <p className="lead reveal">{S.heroLead}</p>
              <dl className="facts reveal">
                <div><dt>Starting</dt><dd>{S.startPrice}</dd></div>
                <div><dt>Configurations</dt><dd>{S.configLine}</dd></div>
                <div><dt>RERA</dt><dd>{S.rera}</dd></div>
              </dl>
              <div className="cta-row reveal">
                <button className="btn btn-gold magnetic" data-open="enquire">Enquire now</button>
                <button className="btn btn-line magnetic" data-open="visit">Schedule site visit</button>
                <button className="btn btn-text magnetic" data-brochure>Download brochure ↓</button>
              </div>
            </div>
          </div>
          <div className="scene-index">01 — Arrival</div>
        </div>
      </section>

      {/* 2. ABOUT */}
      <section className="chapter focus" id="about">
        <div className="stage">
          <span className="mark tl"></span><span className="mark tr"></span><span className="mark bl"></span><span className="mark br"></span>
          <p className="focus-side left">About the project</p><p className="focus-side right">Tower · Podium · Sky</p>
          <figure className="focus-photo"><img className="focus-back" alt="Residence interior" /><img className="focus-front" alt={`${S.brand} exterior`} /></figure>
          <figure className="focus-secondary"><img alt="Project amenity" /></figure>
          <div className="focus-copy">
            <p className="eyebrow">About the project</p>
            <h2 className="split">Designed around <em>light, air</em> and horizon.</h2>
            <p className="lead reveal">{S.aboutText}</p>
            <ul className="ticks reveal">{lines(S.ticks).map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
          <div className="scene-index">02 — Project</div>
        </div>
      </section>

      {/* 3. CAMPAIGN */}
      <section className="chapter campaign" id="campaign">
        <div className="stage">
          <img className="campaign-photo" alt={`${S.brand} at night`} />
          <div className="campaign-shade"></div>
          <div className="word word-one">ABOVE</div><div className="word word-two">the city</div>
          <div className="campaign-message">
            <p className="eyebrow">Sky living</p>
            <h2 className="split">Evenings that<br /><em>belong to you.</em></h2>
            <p className="lead">{S.campaignText}</p>
            <button className="btn btn-gold magnetic" data-open="visit">Book a private visit</button>
          </div>
        </div>
      </section>

      {/* 4. HIGHLIGHTS */}
      <section className="band highlights" id="highlights" data-tone="#ffffff">
        <div className="wrap">
          <p className="eyebrow">Project highlights</p>
          <h2 className="mega split">The feeling.<br /><em>The finish.</em><br />The forever.</h2>
          <div className="stat-grid" id="stats"></div>
          <p className="fine reveal">* Indicative values. Please confirm project details with the developer.</p>
        </div>
      </section>

      {/* 5. AMENITIES */}
      <section className="chapter archive" id="amenities">
        <div className="stage">
          <div className="archive-heading"><p className="eyebrow">Amenities</p><h2 className="split">Everything,<br /><em>within reach.</em></h2></div>
          <div className="crosshair"></div>
          <div id="archive"></div>
        </div>
      </section>

      {/* 6. FLOOR PLANS */}
      <section className="chapter plans" id="plans">
        <div className="stage">
          <div className="plans-head"><p className="eyebrow">Configurations &amp; floor plans</p><h2 className="split">Rooms that <em>breathe.</em></h2></div>
          <div className="plans-track" id="plans-track"></div>
          <div className="plans-bar"><span></span></div>
        </div>
      </section>

      {/* 7. GALLERY */}
      <section className="band gallery" id="gallery" data-tone="#f4efe6">
        <div className="wrap">
          <p className="eyebrow">Gallery</p>
          <h2 className="split">Moments, <em>framed.</em></h2>
          <div className="gallery-grid" id="gallery-grid"></div>
        </div>
      </section>

      {/* 8. LOCATION */}
      <section className="band location" id="location" data-tone="#1b1d22">
        <div className="loc-map" id="loc-map"><div className="loc-bg parallax" data-speed="-0.08"></div></div>
        <div className="wrap loc-wrap">
          <p className="eyebrow">Location advantages</p>
          <h2 className="split">Close to <em>everything</em> that matters.</h2>
          <ul className="loc-list" id="loc-list"></ul>
          <p className="fine">Travel times are approximate and may vary with traffic.</p>
        </div>
      </section>

      {/* 9. PRICING */}
      <section className="band pricing" id="pricing" data-tone="#ffffff">
        <div className="wrap">
          <p className="eyebrow">Pricing</p>
          <h2 className="split">Transparent. <em>Considered.</em></h2>
          <div className="price-table reveal" id="price-table"></div>
          <p className="fine">* Prices, carpet areas and taxes are indicative and not an offer. Final pricing to be confirmed by the developer. RERA registration: {S.rera}.</p>
        </div>
      </section>

      {/* 10. BUILDER */}
      <section className="band builder" id="builder" data-tone="#f4efe6">
        <div className="wrap two">
          <div>
            <p className="eyebrow">About the builder</p>
            <h2 className="split">{S.builder}</h2>
            <p className="lead reveal">{S.builderText}</p>
            <div className="stat-grid small" id="builder-stats"></div>
          </div>
          <figure className="builder-photo parallax" data-speed="0.06"><img alt="Builder showcase" /></figure>
        </div>
        <div className="wrap">
          <p className="eyebrow" style={{ marginTop: 96 }}>Testimonials</p>
          <div className="quotes" id="quotes"></div>
        </div>
      </section>

      {/* 11. FAQ */}
      <section className="band faq" id="faq" data-tone="#ffffff">
        <div className="wrap narrow">
          <p className="eyebrow">FAQs</p>
          <h2 className="split">Good questions, <em>clear answers.</em></h2>
          <div id="faq-list"></div>
        </div>
      </section>

      {/* 12. CONTACT */}
      <section className="band contact" id="contact" data-tone="#1b1d22">
        <div className="wrap two">
          <div>
            <p className="eyebrow">Contact</p>
            <h2 className="split">Let’s find your <em>home in the sky.</em></h2>
            <p className="lead reveal">Share your details and our team will reach out.</p>
            <ul className="contact-list reveal">
              <li>Sales gallery: {S.address}</li>
              {S.phone && <li><a href={`tel:${tel(S.phone)}`}>{S.phone}</a></li>}
              {S.email && <li><a href={`mailto:${S.email}`}>{S.email}</a></li>}
              {S.hours && <li>{S.hours}</li>}
            </ul>
          </div>
          <div className="form-card reveal">
            <div className="tabs" role="tablist"><button className="on" data-tab="enquire" role="tab">Enquiry</button><button data-tab="visit" role="tab">Site visit</button><i></i></div>
            <form id="form-enquire" className="form" noValidate></form>
            <form id="form-visit" className="form" noValidate hidden></form>
            <div className="thanks" id="thanks" hidden></div>
          </div>
        </div>
      </section>
    </main>

    <footer className="footer">
      <div className="wrap foot-links"><a href="#about">Project</a><a href="#amenities">Amenities</a><a href="#plans">Floor plans</a><a href="#location">Location</a><a href="#contact">Contact</a><button data-open="disclaimer">Disclaimer</button></div>
      <div className="wordmark" id="wordmark" aria-label={brand}></div>
      <p className="fine center">{S.footerNote}</p>
    </footer>

    <button className="motion-control" aria-label="Pause ambient motion" title="Pause ambient motion">Ⅱ</button>
    <button className="sticky-cta magnetic" data-open="enquire">Enquire <span>→</span></button>
    <div className="mobile-bar"><a href={`tel:${tel(S.phone)}`}>Call</a><button data-open="visit">Site visit</button><button data-open="enquire" className="gold">Enquire</button></div>

    <dialog id="dlg"><div className="dlg-inner"><button className="dlg-x" aria-label="Close">×</button><div id="dlg-body"></div></div></dialog>
  </>);
}

export default memo(Landing, () => true);
