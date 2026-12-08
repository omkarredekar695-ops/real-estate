// Tiny fetch wrapper. The custom header is required by the API for every admin write (CSRF defence).
export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = { 'X-Requested-With': 'aurelis' };
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch('/api' + path, { method, headers, body: payload, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || `Request failed (${res.status})`); e.status = res.status; e.fields = data.fields; throw e; }
  return data;
}
