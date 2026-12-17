import { useEffect, useRef, useState } from 'react';
import { Plus, Sparkles, Upload, Trash2, Save, ImageIcon, Loader2 } from 'lucide-react';
import { PROFILE_SECTIONS, profileCompleteness } from '../../../shared/profile.js';
import { api } from '../api.js';
import { useAppState, PageHeader } from '../App.jsx';
import { Button, Card, CardHeader, Input, Textarea, Select, Label, Progress, toast } from '../components/ui.jsx';

export default function Products() {
  const { product, products, setProductId } = useAppState();
  const [form, setForm] = useState(product || {});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [writing, setWriting] = useState(false);
  const loadedId = useRef(null);

  useEffect(() => {
    if (product && (loadedId.current !== product.id || !dirty)) { setForm(product); loadedId.current = product.id; setDirty(false); }
  }, [product]); // eslint-disable-line

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setDirty(true); };

  const create = async () => {
    const p = await api('/products', { body: { name: '', pricing: 'Free' } });
    await products.reload();
    setProductId(p.id);
    toast('New product created');
  };
  if (!product) {
    return (
      <div>
        <PageHeader title="Product profile" description="Fill this once. Every directory form is filled from it." />
        <div className="px-8"><Button onClick={create}><Plus size={15} /> Create your first product</Button></div>
      </div>
    );
  }

  const save = async () => {
    setSaving(true);
    try {
      const { logo, screenshots, ...data } = form;
      await api(`/products/${product.id}`, { method: 'PUT', body: data });
      await products.reload();
      setDirty(false);
      toast('Profile saved');
    } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  };

  const writeKit = async () => {
    if (dirty) await save();
    setWriting(true);
    try {
      const kit = await api(`/products/${product.id}/write-kit`, { method: 'POST' });
      setForm(f => {
        const next = { ...f };
        for (const [k, v] of Object.entries(kit)) if (v) next[k] = v;
        return next;
      });
      setDirty(true);
      toast('Listing copy written — review it, then Save');
    } catch (e) { toast(e.message, 'error'); } finally { setWriting(false); }
  };

  const uploadFile = async (file, kind) => {
    const fd = new FormData();
    fd.append('kind', kind);
    fd.append('file', file);
    try { await api(`/products/${product.id}/files`, { body: fd }); await products.reload(); }
    catch (e) { toast(e.message, 'error'); }
  };
  const removeFile = async name => { await api(`/products/${product.id}/files/${name}`, { method: 'DELETE' }); products.reload(); };
  const del = async () => {
    if (!confirm(`Delete "${product.name || 'this product'}" and all its submission records?`)) return;
    await api(`/products/${product.id}`, { method: 'DELETE' });
    await products.reload();
  };

  const pct = profileCompleteness({ ...form, logo: product.logo, screenshots: product.screenshots });

  return (
    <div className="pb-24">
      <PageHeader title={form.name || 'Untitled product'} description="Fill this once. Every directory form is filled from it.">
        <Button variant="outline" onClick={create}><Plus size={15} /> New product</Button>
        <Button variant="outline" onClick={writeKit} disabled={writing}>
          {writing ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} Write copy from my site
        </Button>
        <Button onClick={save} disabled={!dirty || saving}><Save size={15} /> {saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}</Button>
      </PageHeader>

      <div className="px-8 grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6 items-start">
        <div className="space-y-6">
          {PROFILE_SECTIONS.map(sec => (
            <Card key={sec.title}>
              <CardHeader title={sec.title} />
              <div className="px-5 pb-5 grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
                {sec.fields.map(f => {
                  const wide = f.type === 'textarea' || ['tagline', 'url'].includes(f.key);
                  const v = form[f.key] ?? '';
                  return (
                    <div key={f.key} className={wide ? 'md:col-span-2' : ''}>
                      <Label hint={f.hint} required={f.required} max={f.max} count={String(v).length}>{f.label}</Label>
                      {f.type === 'textarea' ? (
                        <Textarea rows={f.rows || 3} value={v} placeholder={f.placeholder} onChange={e => set(f.key, e.target.value)} />
                      ) : f.type === 'select' ? (
                        <Select value={v} onChange={e => set(f.key, e.target.value)}>
                          <option value="">Choose…</option>
                          {f.options.map(o => <option key={o}>{o}</option>)}
                        </Select>
                      ) : (
                        <Input type={f.type || 'text'} value={v} placeholder={f.placeholder} onChange={e => set(f.key, e.target.value)} />
                      )}
                      {f.max && f.hint && <p className="text-xs text-muted-foreground mt-1">{f.hint}</p>}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
          <div className="flex justify-between">
            <Button variant="ghost" className="text-destructive" onClick={del}><Trash2 size={15} /> Delete product</Button>
            <Button onClick={save} disabled={!dirty || saving}><Save size={15} /> Save profile</Button>
          </div>
        </div>

        <div className="space-y-6 xl:sticky xl:top-6">
          <Card className="p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium">Profile completeness</span>
              <span className="text-2xl font-semibold">{pct}%</span>
            </div>
            <Progress value={pct} className="mt-3" />
            <p className="text-xs text-muted-foreground mt-3">More complete profiles fill more fields, so fewer directories stop to ask you.</p>
          </Card>

          <Card>
            <CardHeader title="Logo" description="Square PNG, 256px or larger" />
            <div className="px-5 pb-5 flex items-center gap-4">
              <div className="h-20 w-20 rounded-lg border bg-muted flex items-center justify-center overflow-hidden">
                {product.logo ? <img src={`/files/uploads/${product.logo}`} className="h-full w-full object-contain" /> : <ImageIcon className="text-muted-foreground" />}
              </div>
              <div className="flex flex-col gap-2">
                <FilePick label={product.logo ? 'Replace' : 'Upload logo'} onFile={f => uploadFile(f, 'logo')} />
                {product.logo && <Button size="sm" variant="ghost" onClick={() => removeFile(product.logo)}>Remove</Button>}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Screenshots" description="1280×800 or similar. The first one is used most." />
            <div className="px-5 pb-5">
              <div className="grid grid-cols-2 gap-2">
                {(product.screenshots || []).map(s => (
                  <div key={s} className="group relative aspect-video rounded-md border overflow-hidden bg-muted">
                    <img src={`/files/uploads/${s}`} className="h-full w-full object-cover" />
                    <button onClick={() => removeFile(s)} className="absolute top-1 right-1 hidden group-hover:flex h-6 w-6 items-center justify-center rounded bg-black/60 text-white cursor-pointer"><Trash2 size={12} /></button>
                  </div>
                ))}
              </div>
              <FilePick className="mt-3 w-full" label="Add screenshot" onFile={f => uploadFile(f, 'screenshot')} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function FilePick({ label, onFile, className }) {
  const ref = useRef();
  return (
    <>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      <Button size="sm" variant="outline" className={className} onClick={() => ref.current.click()}><Upload size={13} /> {label}</Button>
    </>
  );
}
