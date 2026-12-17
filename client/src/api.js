import { useCallback, useEffect, useRef, useState } from 'react';

export async function api(path, opts = {}) {
  const init = { method: opts.method || (opts.body ? 'POST' : 'GET'), headers: {} };
  if (opts.body instanceof FormData) init.body = opts.body;
  else if (opts.body !== undefined) { init.body = JSON.stringify(opts.body); init.headers['content-type'] = 'application/json'; }
  const r = await fetch(`/api${path}`, init);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
  return data;
}

// Fetch + optional polling.
export function useApi(path, { interval = 0, initial = null } = {}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState(null);
  const pathRef = useRef(path);
  pathRef.current = path;
  const reload = useCallback(async () => {
    if (!pathRef.current) return;
    try { setData(await api(pathRef.current)); setError(null); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => {
    reload();
    if (!interval) return;
    const t = setInterval(reload, interval);
    return () => clearInterval(t);
  }, [path, interval, reload]);
  return { data, error, reload, setData };
}

export const STATUS = {
  queued: { label: 'Queued', tone: 'muted' },
  running: { label: 'Filling', tone: 'blue' },
  needs_you: { label: 'Needs you', tone: 'amber' },
  submitted: { label: 'Submitted', tone: 'green' },
  live: { label: 'Live', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
  skipped: { label: 'Skipped', tone: 'muted' },
};
