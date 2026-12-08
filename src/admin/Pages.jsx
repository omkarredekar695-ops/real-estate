import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { Field, Modal, ImageField, toast, uploadFile, art, isPending, confirmBox } from './ui.jsx';

/* ======================= generic items manager ======================= */
const summary = (def, it) => def.fields.filter(f => f.type !== 'image' && f.key !== 'title').map(f => it[f.key]).filter(Boolean).join(' · ');
const isPhotoKind = def => def.fields.some(f => f.type === 'image') && def.fields.filter(f => f.type !== 'image' && f.key !== 'title').length === 0;

export function ItemsPage({ kind, def }) {
  const [items, setItems] = useState(null);
  const [edit, setEdit] = useState(null);       // null | {} (new) | item
  const [busy, setBusy] = useState(false);
  const bulk = useRef();

  const load = useCallback(() => api('/admin/items?kind=' + kind).then(setItems).catch(e => toast(e.message, 'err')), [kind]);
  useEffect(() => { setItems(null); load(); }, [load]);

  const move = async (i, d) => {
    const a = [...items], j = i + d; if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]]; setItems(a);
    try { await api('/admin/items/reorder', { method: 'POST', body: { ids: a.map(x => x.id) } }); } catch (e) { toast(e.message, 'err'); load(); }
  };
  const remove = async it => {
    if (!confirmBox(`Delete “${it.title || 'this item'}”? This cannot be undone.`)) return;
    try { await api('/admin/items/' + it.id, { method: 'DELETE' }); setItems(l => l.filter(x => x.id !== it.id)); toast('Deleted'); } catch (e) { toast(e.message, 'err'); }
  };
  const toggle = async it => {
    try { const n = await api('/admin/items/' + it.id, { method: 'PUT', body: { active: !it.active } }); setItems(l => l.map(x => x.id === it.id ? n : x)); } catch (e) { toast(e.message, 'err'); }
  };
  const bulkUpload = async files => {
    setBusy(true); let ok = 0;
    for (const file of [...files]) {
      try { const r = await uploadFile(file); await api('/admin/items', { method: 'POST', body: { kind, title: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 80), image: r.url } }); ok++; }
      catch (e) { toast(`${file.name}: ${e.message}`, 'err'); }
    }
    setBusy(false); bulk.current.value = ''; if (ok) toast(`${ok} photo${ok > 1 ? 's' : ''} added – rename the captions below`); load();
  };

  const thumbKey = def.fields.find(f => f.type === 'image')?.key;
  return (
    <div>
      <div className="page-head">
        <div><h1>{def.label}</h1>{def.help && <p className="muted">{def.help}</p>}</div>
        <div className="row">
          {isPhotoKind(def) && <><button className="btn ghost" onClick={() => bulk.current.click()} disabled={busy}>{busy ? 'Uploading…' : 'Upload several photos'}</button>
            <input ref={bulk} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={e => e.target.files.length && bulkUpload(e.target.files)} /></>}
          <button className="btn" onClick={() => setEdit({})}>+ Add {def.single}</button>
        </div>
      </div>
      {!items ? <p className="muted">Loading…</p> : !items.length ? <div className="empty">Nothing here yet. Click “Add {def.single}”.</div> : (
        <div className={thumbKey ? 'cards' : 'rows'}>
          {items.map((it, i) => (
            <div key={it.id} className={`card${it.active ? '' : ' off'}`}>
              {thumbKey && <div className="thumb">{(it[thumbKey] || (it.scene && kind !== 'config')) ? <img src={it[thumbKey] || art(it.title, it.scene)} alt="" loading="lazy" /> : <span>No photo</span>}
                {!it[thumbKey] && it.scene && kind !== 'config' && <em>{isPending(art(it.title, it.scene)) ? 'Photo needed' : 'Default photo'}</em>}</div>}
              <div className="card-body">
                <b>{it.title || it.text?.slice(0, 60) || '—'}</b>
                {summary(def, it) && <p className="muted clip">{summary(def, it)}</p>}
                {def.fields.some(f => f.key === 'image2') && <p className="muted">{it.image2 ? '✓ floor plan image' : 'Drawn floor plan'}{it.image ? ' · ✓ photo' : ''}</p>}
              </div>
              <div className="card-actions">
                <button className="icon-btn" title="Move up" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button className="icon-btn" title="Move down" onClick={() => move(i, 1)} disabled={i === items.length - 1}>↓</button>
                <button className="btn small ghost" onClick={() => toggle(it)}>{it.active ? 'Hide' : 'Show'}</button>
                <button className="btn small" onClick={() => setEdit(it)}>Edit</button>
                <button className="btn small danger" onClick={() => remove(it)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && <ItemModal kind={kind} def={def} item={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function ItemModal({ kind, def, item, onClose, onSaved }) {
  const [d, setD] = useState(() => ({ ...item }));
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async e => {
    e.preventDefault(); setErr(''); setSaving(true);
    try {
      if (item.id) await api('/admin/items/' + item.id, { method: 'PUT', body: d });
      else await api('/admin/items', { method: 'POST', body: { ...d, kind } });
      toast('Saved'); onSaved();
    } catch (e2) { setErr(e2.message); } finally { setSaving(false); }
  };
  return (
    <Modal title={(item.id ? 'Edit ' : 'Add ') + def.single} onClose={onClose} wide={def.fields.length > 3}>
      <form onSubmit={save} className="form-grid">
        {def.fields.map(f => <Field key={f.key} f={f} value={d[f.key]} onChange={v => setD(s => ({ ...s, [f.key]: v }))} fallback={f.type === 'image' && f.key === 'image' && item.scene && kind !== 'config' ? art(item.title, item.scene) : ''} />)}
        {err && <p className="error full">{err}</p>}
        <div className="modal-foot full"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></div>
      </form>
    </Modal>
  );
}

/* ======================= settings ======================= */
export function SettingsPage({ groups, title, help, schema }) {
  const [vals, setVals] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { api('/admin/settings').then(setVals).catch(e => toast(e.message, 'err')); }, []);
  const sections = schema.filter(g => groups.includes(g.group));
  const save = async () => {
    setSaving(true);
    try { const body = {}; sections.forEach(g => g.fields.forEach(f => body[f.key] = vals[f.key])); setVals(await api('/admin/settings', { method: 'PUT', body })); toast('Saved – the live site is updated'); }
    catch (e) { toast(e.message, 'err'); } finally { setSaving(false); }
  };
  const fall = { img_about_front: 'dusk', img_about_back: 'interior', img_about_secondary: 'garden', img_campaign: 'night', img_builder: 'facade' };
  return (
    <div>
      <div className="page-head"><div><h1>{title}</h1>{help && <p className="muted">{help}</p>}</div><button className="btn" onClick={save} disabled={saving || !vals}>{saving ? 'Saving…' : 'Save changes'}</button></div>
      {!vals ? <p className="muted">Loading…</p> : sections.map(g => (
        <section key={g.group} className="panel"><h2>{g.group}</h2>
          <div className="form-grid">{g.fields.map(f => <Field key={f.key} f={f} value={vals[f.key]} onChange={v => setVals(s => ({ ...s, [f.key]: v }))} fallback={fall[f.key] ? art(fall[f.key]) : ''} />)}</div>
        </section>))}
      {vals && <div className="savebar"><button className="btn" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>}
    </div>
  );
}

/* ======================= enquiries ======================= */
export function LeadsPage() {
  const [rows, setRows] = useState(null);
  const [f, setF] = useState({ type: '', status: '', q: '' });
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const load = useCallback(() => api('/admin/leads?' + qs).then(setRows).catch(e => toast(e.message, 'err')), [qs]);
  useEffect(() => { const t = setTimeout(load, f.q ? 300 : 0); return () => clearTimeout(t); }, [load]);
  const setStatus = async (r, status) => { try { await api('/admin/leads/' + r.id, { method: 'PUT', body: { status } }); setRows(l => l.map(x => x.id === r.id ? { ...x, status } : x)); } catch (e) { toast(e.message, 'err'); } };
  const del = async r => { if (!confirmBox(`Delete the enquiry from ${r.name}?`)) return; try { await api('/admin/leads/' + r.id, { method: 'DELETE' }); setRows(l => l.filter(x => x.id !== r.id)); } catch (e) { toast(e.message, 'err'); } };
  return (
    <div>
      <div className="page-head"><div><h1>Enquiries & site visits</h1><p className="muted">Everything submitted through the website forms.</p></div>
        <a className="btn ghost" href={`/api/admin/leads/export?${qs}`}>Export CSV</a></div>
      <div className="filters">
        <select className="in" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="">All types</option><option value="enquire">Enquiries</option><option value="visit">Site visits</option></select>
        <select className="in" value={f.status} onChange={e => setF({ ...f, status: e.target.value })}><option value="">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select>
        <input className="in" placeholder="Search name, phone, email" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
      </div>
      {!rows ? <p className="muted">Loading…</p> : !rows.length ? <div className="empty">No enquiries yet.</div> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Received</th><th>Type</th><th>Contact</th><th>Interest</th><th>Message</th><th>Status</th><th></th></tr></thead>
          <tbody>{rows.map(r => (
            <tr key={r.id}>
              <td className="nowrap">{r.created_at}</td>
              <td><span className={`tag ${r.type}`}>{r.type === 'visit' ? 'Site visit' : 'Enquiry'}</span>{r.type === 'visit' && <div className="muted small">{r.visit_date} {r.visit_time}</div>}</td>
              <td><b>{r.name}</b><div className="small"><a href={`tel:${r.phone}`}>{r.phone}</a></div>{r.email && <div className="small"><a href={`mailto:${r.email}`}>{r.email}</a></div>}</td>
              <td>{r.config || '—'}</td><td className="msg">{r.message || '—'}</td>
              <td><select className={`in st ${r.status}`} value={r.status} onChange={e => setStatus(r, e.target.value)}><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option></select></td>
              <td><button className="icon-btn" title="Delete" onClick={() => del(r)}>🗑</button></td>
            </tr>))}</tbody></table></div>)}
    </div>
  );
}

/* ======================= media library ======================= */
export function MediaPage() {
  const [files, setFiles] = useState(null);
  const [busy, setBusy] = useState(false);
  const input = useRef();
  const load = () => api('/admin/media').then(setFiles).catch(e => toast(e.message, 'err'));
  useEffect(() => { load(); }, []);
  const upload = async list => { setBusy(true); for (const f of [...list]) { try { await uploadFile(f); } catch (e) { toast(`${f.name}: ${e.message}`, 'err'); } } setBusy(false); input.current.value = ''; load(); };
  const del = async f => { if (!confirmBox('Delete this file? If it is used on the site, that photo will disappear.')) return; try { await api('/admin/media/' + encodeURIComponent(f.name), { method: 'DELETE' }); load(); } catch (e) { toast(e.message, 'err'); } };
  const copy = async f => { try { await navigator.clipboard.writeText(location.origin + f.url); toast('Link copied'); } catch { toast(f.url); } };
  return (
    <div>
      <div className="page-head"><div><h1>Media library</h1><p className="muted">Every photo uploaded to the site. Deleting a file here removes it from the server.</p></div>
        <button className="btn" onClick={() => input.current.click()} disabled={busy}>{busy ? 'Uploading…' : 'Upload photos'}</button>
        <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={e => e.target.files.length && upload(e.target.files)} /></div>
      {!files ? <p className="muted">Loading…</p> : !files.length ? <div className="empty">No uploads yet.</div> : (
        <div className="media-grid">{files.map(f => (
          <figure key={f.name}><img src={f.url} alt="" loading="lazy" />
            <figcaption><span>{Math.round(f.size / 1024)} KB</span><span><button className="icon-btn" onClick={() => copy(f)} title="Copy link">⧉</button><button className="icon-btn" onClick={() => del(f)} title="Delete">🗑</button></span></figcaption></figure>))}</div>)}
    </div>
  );
}

/* ======================= account ======================= */
export function AccountPage() {
  const [d, setD] = useState({ current: '', new: '', again: '' });
  const [busy, setBusy] = useState(false);
  const save = async e => {
    e.preventDefault();
    if (d.new !== d.again) return toast('New passwords do not match', 'err');
    setBusy(true);
    try { await api('/admin/password', { method: 'POST', body: { current: d.current, new: d.new } }); toast('Password changed'); setD({ current: '', new: '', again: '' }); }
    catch (e2) { toast(e2.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <div><div className="page-head"><div><h1>Account</h1></div></div>
      <section className="panel narrow"><h2>Change password</h2>
        <form onSubmit={save} className="form-grid one">
          {[['current', 'Current password'], ['new', 'New password (min 8 characters)'], ['again', 'Repeat new password']].map(([k, l]) => (
            <div className="field" key={k}><label>{l}</label><input className="in" type="password" autoComplete={k === 'current' ? 'current-password' : 'new-password'} value={d[k]} onChange={e => setD({ ...d, [k]: e.target.value })} required /></div>))}
          <div><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button></div>
        </form></section></div>
  );
}
