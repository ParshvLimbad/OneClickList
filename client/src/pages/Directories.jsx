import { useMemo, useState } from 'react';
import { Plus, Upload, RefreshCw, Search, Trash2, Pencil, ExternalLink, Loader2 } from 'lucide-react';
import { api, useApi } from '../api.js';
import { PageHeader } from '../App.jsx';
import { Button, Card, Input, Select, Textarea, Badge, Modal, Label, toast, cn } from '../components/ui.jsx';

const AUTH = { none: ['No login', 'green'], account: ['Account', 'amber'], google: ['Google only', 'amber'], unknown: ['?', 'muted'] };
const CAP = { none: ['None', 'green'], yes: ['CAPTCHA', 'amber'], unknown: ['?', 'muted'] };

export default function Directories() {
  const dirs = useApi('/directories', { initial: [] });
  const check = useApi('/directories/check', { interval: 3000, initial: { running: false } });
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [show, setShow] = useState('all');
  const [edit, setEdit] = useState(null);
  const [importing, setImporting] = useState(false);

  const cats = useMemo(() => [...new Set(dirs.data.map(d => d.category))].sort(), [dirs.data]);
  const list = dirs.data.filter(d =>
    (!q || `${d.name} ${d.submit_url}`.toLowerCase().includes(q.toLowerCase()))
    && (!cat || d.category === cat)
    && (show === 'all' || (show === 'on' ? d.enabled : !d.enabled)));

  const runCheck = async () => {
    await api('/directories/check', { body: {} });
    toast('Checking every submit URL in the background…');
    check.reload();
    const t = setInterval(async () => { const s = await api('/directories/check'); dirs.reload(); if (!s.running) { clearInterval(t); toast('URL check finished'); } }, 3000);
  };
  const toggle = async d => { await api(`/directories/${d.id}`, { method: 'PUT', body: { enabled: d.enabled ? 0 : 1 } }); dirs.reload(); };
  const del = async d => { if (!confirm(`Delete ${d.name}?`)) return; await api(`/directories/${d.id}`, { method: 'DELETE' }); dirs.reload(); };

  return (
    <div className="pb-16">
      <PageHeader title="Directories" description={`${dirs.data.filter(d => d.enabled).length} enabled of ${dirs.data.length}. Add your own, import a list, and check URLs.`}>
        <Button variant="outline" onClick={runCheck} disabled={check.data?.running}>
          {check.data?.running ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Check URLs
        </Button>
        <Button variant="outline" onClick={() => setImporting(true)}><Upload size={15} /> Import</Button>
        <Button onClick={() => setEdit({ enabled: 1, auth: 'unknown', captcha: 'unknown', cost: 'free', dofollow: 'unknown', category: 'General' })}><Plus size={15} /> Add</Button>
      </PageHeader>

      <div className="px-8">
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1 max-w-sm">
            <Search size={15} className="absolute left-3 top-2.5 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search directories" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <Select className="w-48" value={cat} onChange={e => setCat(e.target.value)}>
            <option value="">All categories</option>
            {cats.map(c => <option key={c}>{c}</option>)}
          </Select>
          <Select className="w-36" value={show} onChange={e => setShow(e.target.value)}>
            <option value="all">All</option><option value="on">Enabled</option><option value="off">Disabled</option>
          </Select>
        </div>

        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-muted-foreground text-xs">
              <tr className="text-left">
                <th className="px-4 py-2.5 font-medium w-12">On</th>
                <th className="px-4 py-2.5 font-medium">Directory</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="px-4 py-2.5 font-medium">Login</th>
                <th className="px-4 py-2.5 font-medium">CAPTCHA</th>
                <th className="px-4 py-2.5 font-medium">Cost</th>
                <th className="px-4 py-2.5 font-medium">Last check</th>
                <th className="px-4 py-2.5 font-medium text-right">Listed</th>
                <th className="w-20" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {list.map(d => (
                <tr key={d.id} className={cn('hover:bg-muted/30', !d.enabled && 'opacity-50')}>
                  <td className="px-4 py-2.5"><input type="checkbox" checked={!!d.enabled} onChange={() => toggle(d)} className="accent-[var(--primary)] h-4 w-4 cursor-pointer" /></td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium">{d.name}</div>
                    <a href={d.submit_url} target="_blank" className="text-xs text-muted-foreground hover:text-primary inline-flex items-center gap-1 max-w-xs truncate">{d.submit_url.replace(/^https?:\/\/(www\.)?/, '')} <ExternalLink size={10} /></a>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{d.category}</td>
                  <td className="px-4 py-2.5"><Badge tone={(AUTH[d.auth] || AUTH.unknown)[1]}>{(AUTH[d.auth] || AUTH.unknown)[0]}</Badge></td>
                  <td className="px-4 py-2.5"><Badge tone={(CAP[d.captcha] || CAP.unknown)[1]}>{(CAP[d.captcha] || CAP.unknown)[0]}</Badge></td>
                  <td className="px-4 py-2.5 capitalize text-muted-foreground">{d.cost}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-48 truncate" title={d.last_check_status || ''}>{d.last_check_status || 'Not checked'}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{d.accepted || 0}</td>
                  <td className="px-2 py-2.5 text-right whitespace-nowrap">
                    <Button size="icon" variant="ghost" onClick={() => setEdit(d)}><Pencil size={14} /></Button>
                    <Button size="icon" variant="ghost" onClick={() => del(d)}><Trash2 size={14} /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <div className="p-10 text-center text-sm text-muted-foreground">No directories match.</div>}
        </Card>
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)}>{edit && <EditDir d={edit} done={() => { setEdit(null); dirs.reload(); }} />}</Modal>
      <Modal open={importing} onClose={() => setImporting(false)}>{importing && <ImportDirs done={() => { setImporting(false); dirs.reload(); }} />}</Modal>
    </div>
  );
}

function EditDir({ d, done }) {
  const [f, setF] = useState(d);
  const set = (k, v) => setF(x => ({ ...x, [k]: v }));
  const save = async () => {
    try {
      if (f.id) await api(`/directories/${f.id}`, { method: 'PUT', body: f });
      else await api('/directories', { body: f });
      done();
    } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <div className="p-6 space-y-4">
      <h3 className="font-semibold">{f.id ? 'Edit directory' : 'Add directory'}</h3>
      <div><Label>Name</Label><Input value={f.name || ''} onChange={e => set('name', e.target.value)} /></div>
      <div><Label hint="The page with the submission form">Submit URL</Label><Input value={f.submit_url || ''} onChange={e => set('submit_url', e.target.value)} placeholder="https://example.com/submit" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Category</Label><Input value={f.category || ''} onChange={e => set('category', e.target.value)} /></div>
        <div><Label>Cost</Label><Select value={f.cost} onChange={e => set('cost', e.target.value)}><option value="free">Free</option><option value="freemium">Free + paid boost</option><option value="paid">Paid only</option></Select></div>
        <div><Label>Login</Label><Select value={f.auth} onChange={e => set('auth', e.target.value)}><option value="unknown">Unknown</option><option value="none">No login</option><option value="account">Account needed</option><option value="google">Google sign-in only</option></Select></div>
        <div><Label>CAPTCHA</Label><Select value={f.captcha} onChange={e => set('captcha', e.target.value)}><option value="unknown">Unknown</option><option value="none">None</option><option value="yes">Yes</option></Select></div>
        <div><Label>Dofollow link</Label><Select value={f.dofollow} onChange={e => set('dofollow', e.target.value)}><option value="unknown">Unknown</option><option value="yes">Yes</option><option value="no">No</option></Select></div>
        <div><Label hint="Optional">Domain rating</Label><Input type="number" value={f.dr ?? ''} onChange={e => set('dr', e.target.value === '' ? null : Number(e.target.value))} /></div>
      </div>
      <div><Label>Notes</Label><Textarea rows={2} value={f.notes || ''} onChange={e => set('notes', e.target.value)} /></div>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={done}>Cancel</Button><Button onClick={save}>Save</Button></div>
    </div>
  );
}

function ImportDirs({ done }) {
  const [text, setText] = useState('');
  const go = async () => {
    try { const r = await api('/directories/import', { body: { text } }); toast(`Added ${r.added} directories`); done(); }
    catch (e) { toast(e.message, 'error'); }
  };
  return (
    <div className="p-6 space-y-3">
      <h3 className="font-semibold">Import directories</h3>
      <p className="text-sm text-muted-foreground">One per line: <code className="text-xs bg-muted px-1 rounded">Name, https://site.com/submit, Category</code>. Only the URL is required. Duplicates are ignored.</p>
      <Textarea rows={10} value={text} onChange={e => setText(e.target.value)} placeholder={'Example Directory, https://example.com/submit, SaaS catalog\nhttps://another.com/add-tool'} />
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={done}>Cancel</Button><Button onClick={go} disabled={!text.trim()}>Import</Button></div>
    </div>
  );
}
