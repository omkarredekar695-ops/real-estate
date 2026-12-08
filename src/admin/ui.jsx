import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { loadPhotos, scenePhoto, isPending } from '../site/photos.js';

/* ---- licensed local photography shown for seeded items that have no uploaded photo yet ---- */
loadPhotos();
export const art = (title, scene) => scenePhoto(title, scene);
export { isPending };

/* ---- toasts ---- */
export const toast = (msg, type = 'ok') => window.dispatchEvent(new CustomEvent('toast', { detail: { msg, type, id: Math.random() } }));
export function Toasts() {
  const [list, setList] = useState([]);
  useEffect(() => {
    const h = e => { setList(l => [...l, e.detail]); setTimeout(() => setList(l => l.filter(x => x.id !== e.detail.id)), 3800); };
    window.addEventListener('toast', h); return () => window.removeEventListener('toast', h);
  }, []);
  return <div className="toasts" role="status">{list.map(t => <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>)}</div>;
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close">×</button></div>
        {children}
      </div>
    </div>
  );
}

/* ---- upload helper ---- */
export async function uploadFile(file) {
  const form = new FormData(); form.append('file', file);
  return api('/admin/upload', { method: 'POST', form });
}

export function ImageField({ value, onChange, fallback }) {
  const [busy, setBusy] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef();
  const send = async file => {
    if (!file) return;
    setBusy(true);
    try { const r = await uploadFile(file); onChange(r.url); toast('Photo uploaded'); }
    catch (e) { toast(e.message, 'err'); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  const src = value || fallback;
  return (
    <div className="imgfield">
      <div className={`imgbox${drag ? ' drag' : ''}`} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); send(e.dataTransfer.files[0]); }}>
        {src ? <img src={src} alt="" /> : <span>Drop a photo here</span>}
        {!value && fallback && <em>{isPending(fallback) ? 'Photo needed' : 'Default photo'}</em>}
        {busy && <div className="spin">Uploading…</div>}
      </div>
      <div className="imgbtns">
        <button type="button" className="btn small" onClick={() => input.current.click()} disabled={busy}>{value ? 'Replace photo' : 'Upload photo'}</button>
        {value && <button type="button" className="btn small ghost" onClick={() => onChange('')}>Remove</button>}
        <button type="button" className="btn small ghost" onClick={() => setShowUrl(s => !s)}>Use URL</button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={e => send(e.target.files[0])} />
      </div>
      {showUrl && <input className="in" placeholder="https://… direct link to an image" defaultValue={value?.startsWith('http') ? value : ''} onBlur={e => e.target.value && onChange(e.target.value.trim())} />}
    </div>
  );
}

export function Field({ f, value, onChange, fallback }) {
  const id = 'f-' + f.key;
  return (
    <div className={`field${f.type === 'image' ? ' full' : ''}`}>
      <label htmlFor={id}>{f.label}{f.required && <b> *</b>}</label>
      {f.type === 'image' ? <ImageField value={value} onChange={onChange} fallback={fallback} />
        : f.type === 'textarea' ? <textarea id={id} className="in" rows={4} value={value ?? ''} onChange={e => onChange(e.target.value)} />
        : <input id={id} className="in" type={f.type === 'number' ? 'number' : 'text'} step="any" value={value ?? ''} onChange={e => onChange(e.target.value)} />}
    </div>
  );
}

export const confirmBox = msg => window.confirm(msg);
