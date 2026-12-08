import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Toasts, toast } from './ui.jsx';
import { ItemsPage, SettingsPage, LeadsPage, MediaPage, AccountPage } from './Pages.jsx';

function Login({ onDone }) {
  const [d, setD] = useState({ username: '', password: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await api('/admin/login', { method: 'POST', body: d }); onDone(r.user); } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <div className="login"><form onSubmit={submit} className="login-card">
      <div className="logo">AURELIS<small>Admin panel</small></div>
      <label>Username<input className="in" autoFocus autoComplete="username" value={d.username} onChange={e => setD({ ...d, username: e.target.value })} required /></label>
      <label>Password<input className="in" type="password" autoComplete="current-password" value={d.password} onChange={e => setD({ ...d, password: e.target.value })} required /></label>
      {err && <p className="error">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <a className="muted small" href="/">← Back to website</a>
    </form><Toasts /></div>
  );
}

function Dashboard({ go, kinds }) {
  const [d, setD] = useState(null);
  useEffect(() => { api('/admin/dashboard').then(setD).catch(e => toast(e.message, 'err')); }, []);
  if (!d) return <p className="muted">Loading…</p>;
  const stat = (n, l, to) => <button className="stat" onClick={() => go(to)}><b>{n ?? 0}</b><span>{l}</span></button>;
  return (
    <div>
      <div className="page-head"><div><h1>Dashboard</h1><p className="muted">Manage everything on the website from here. Changes go live immediately.</p></div><a className="btn ghost" href="/" target="_blank" rel="noopener">View website ↗</a></div>
      <div className="stats">
        {stat(d.leads.fresh, 'New enquiries', 'leads')}{stat(d.leads.total, 'Total enquiries', 'leads')}{stat(d.leads.visits, 'Site visit requests', 'leads')}{stat(d.leads.week, 'Last 7 days', 'leads')}
        {stat(d.counts.config, 'Properties / plans', 'config')}{stat(d.counts.gallery, 'Gallery photos', 'gallery')}{stat(d.counts.ribbon, 'Hero photos', 'ribbon')}{stat(d.media, 'Uploaded files', 'media')}
      </div>
      <section className="panel"><h2>Put real photos on the site</h2>
        <p className="muted">The site shows the licensed photographs in <code>frontend/public/photos</code> until you upload your own. Anything you upload here always takes priority:</p>
        <ol className="steps">
          <li><button className="link" onClick={() => go('ribbon')}>Hero photos</button> – the scrolling ribbon on the first screen</li>
          <li><button className="link" onClick={() => go('photos')}>Section photos</button> – about, full-screen campaign, builder and loading screen</li>
          <li><button className="link" onClick={() => go('amenity')}>Amenities</button> and <button className="link" onClick={() => go('gallery')}>Gallery</button> – use “Upload several photos” to add many at once</li>
          <li><button className="link" onClick={() => go('config')}>Properties / Floor plans</button> – photo and floor-plan image for each unit type</li>
        </ol></section>
      <section className="panel"><h2>Recent enquiries</h2>
        {!d.recent.length ? <p className="muted">No enquiries yet.</p> : <div className="table-wrap"><table><tbody>{d.recent.map(r => (
          <tr key={r.id}><td className="nowrap">{r.created_at}</td><td><b>{r.name}</b></td><td>{r.phone}</td><td>{r.config || '—'}</td><td><span className={`tag ${r.type}`}>{r.type === 'visit' ? 'Site visit' : 'Enquiry'}</span></td><td><span className={`pill ${r.status}`}>{r.status}</span></td></tr>))}</tbody></table></div>}
      </section>
    </div>
  );
}

const NAV = [
  ['Overview', [['dashboard', 'Dashboard', '▦'], ['leads', 'Enquiries', '✉']]],
  ['Website content', [['settings', 'Site settings', '⚙'], ['photos', 'Section photos', '▣'], ['ribbon', 'Hero photos', '▤'], ['amenity', 'Amenities', '✦'], ['config', 'Properties / Floor plans', '⌂'], ['gallery', 'Gallery', '▥'], ['stat', 'Project highlights', '#'], ['location', 'Location', '⌖'], ['bstat', 'Builder stats', '★'], ['quote', 'Testimonials', '❝'], ['faq', 'FAQs', '?']]],
  ['Library', [['media', 'Media library', '▨'], ['account', 'Account', '☺']]],
];

export default function AdminApp() {
  const [user, setUser] = useState(undefined);
  const [schema, setSchema] = useState(null);
  const [page, setPage] = useState((location.hash || '#dashboard').slice(1).replace(/^\//, ''));
  const [menu, setMenu] = useState(false);
  const go = p => { location.hash = p; setPage(p); setMenu(false); window.scrollTo(0, 0); };

  useEffect(() => { api('/admin/me').then(r => setUser(r.user)).catch(() => setUser(null)); }, []);
  useEffect(() => { if (user) api('/admin/schema').then(setSchema).catch(e => toast(e.message, 'err')); }, [user]);
  useEffect(() => { const h = () => setPage((location.hash || '#dashboard').slice(1)); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);

  if (user === undefined) return null;
  if (!user) return <Login onDone={setUser} />;
  const logout = async () => { await api('/admin/logout', { method: 'POST' }).catch(() => {}); setUser(null); };

  let body = null;
  if (schema) {
    if (page === 'dashboard') body = <Dashboard go={go} kinds={schema.kinds} />;
    else if (page === 'leads') body = <LeadsPage />;
    else if (page === 'settings') body = <SettingsPage key="s" schema={schema.settings} groups={['Brand & contact', 'Page text', 'SEO']} title="Site settings" help="Names, contact details and the text shown across the page." />;
    else if (page === 'photos') body = <SettingsPage key="p" schema={schema.settings} groups={['Section photos']} title="Section photos" help="Single large photos used in the About, campaign, location and builder sections. Leave empty to use the default photograph for that section." />;
    else if (page === 'media') body = <MediaPage />;
    else if (page === 'account') body = <AccountPage />;
    else if (schema.kinds[page]) body = <ItemsPage key={page} kind={page} def={schema.kinds[page]} />;
    else body = <Dashboard go={go} kinds={schema.kinds} />;
  }

  return (
    <div className="shell">
      <aside className={`side${menu ? ' open' : ''}`}>
        <div className="logo">AURELIS<small>Admin panel</small></div>
        <nav>{NAV.map(([h, items]) => <div key={h}><h4>{h}</h4>{items.map(([k, l, ic]) => <button key={k} className={page === k ? 'on' : ''} onClick={() => go(k)}><i>{ic}</i>{l}</button>)}</div>)}</nav>
        <div className="side-foot"><a href="/" target="_blank" rel="noopener">View website ↗</a><button onClick={logout}>Sign out ({user})</button></div>
      </aside>
      <div className="main">
        <div className="topbar"><button className="icon-btn" onClick={() => setMenu(m => !m)} aria-label="Menu">☰</button><b>AURELIS Admin</b></div>
        <div className="content">{body || <p className="muted">Loading…</p>}</div>
      </div>
      <Toasts />
    </div>
  );
}
