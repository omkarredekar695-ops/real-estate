import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api.js';

const isAdmin = location.pathname.replace(/\/+$/, '').startsWith('/admin');

function Site() {
  const [Landing, setLanding] = useState(null);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    import('./site/site.css');
    Promise.all([import('./site/Landing.jsx'), api('/public')])
      .then(([m, d]) => { setLanding(() => m.default); setData(d); })
      .catch(e => setErr(e.message));
  }, []);
  if (err) return <p style={{ padding: 40, fontFamily: 'sans-serif' }}>Could not load the site: {err}</p>;
  return Landing && data ? <Landing data={data} /> : null;
}

function Admin() {
  const [App, setApp] = useState(null);
  useEffect(() => {
    document.body.classList.remove('loading');
    import('./admin/admin.css'); import('./admin/AdminApp.jsx').then(m => setApp(() => m.default));
  }, []);
  return App ? <App /> : null;
}

// NOTE: no <StrictMode> on the public site – the scroll engine mutates the DOM once and must not mount twice.
createRoot(document.getElementById('root')).render(isAdmin ? <Admin /> : <Site />);
