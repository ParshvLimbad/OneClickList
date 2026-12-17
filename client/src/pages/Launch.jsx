import { useMemo, useState } from 'react';
import { Rocket, Lock, ShieldAlert, Globe } from 'lucide-react';
import { api, useApi } from '../api.js';
import { useAppState, PageHeader, NeedProduct } from '../App.jsx';
import { Button, Card, CardHeader, Switch, Badge, toast, cn } from '../components/ui.jsx';
import { profileCompleteness } from '../../../shared/profile.js';

export default function Launch() {
  const { product, productId, go, runner } = useAppState();
  const dirs = useApi('/directories', { initial: [] });
  const subs = useApi(productId ? `/submissions?product_id=${productId}` : null, { initial: [] });
  const [cats, setCats] = useState(null);
  const [skipLogin, setSkipLogin] = useState(false);
  const [skipCaptcha, setSkipCaptcha] = useState(false);
  const [skipPaid, setSkipPaid] = useState(true);
  const [busy, setBusy] = useState(false);

  const already = useMemo(() => new Set(subs.data.map(s => s.directory_id)), [subs.data]);
  const enabled = dirs.data.filter(d => d.enabled);
  const allCats = useMemo(() => {
    const m = {};
    for (const d of enabled) m[d.category] = (m[d.category] || 0) + 1;
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [dirs.data]);
  const selectedCats = cats || new Set(allCats.map(c => c[0]));

  const chosen = enabled.filter(d =>
    selectedCats.has(d.category) && !already.has(d.id)
    && !(skipLogin && ['account', 'google'].includes(d.auth))
    && !(skipCaptcha && d.captcha === 'yes')
    && !(skipPaid && d.cost === 'paid'));

  if (!product) return <><PageHeader title="Launch" /><NeedProduct /></>;
  const pct = profileCompleteness(product);

  const toggleCat = c => {
    const s = new Set(selectedCats);
    s.has(c) ? s.delete(c) : s.add(c);
    setCats(s);
  };
  const launch = async () => {
    setBusy(true);
    try {
      const r = await api('/launch', { body: { product_id: productId, directory_ids: chosen.map(d => d.id) } });
      toast(`Queued ${r.queued} directories — the launch browser is opening`);
      runner.reload();
      go('board');
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  const loginCount = chosen.filter(d => ['account', 'google'].includes(d.auth)).length;
  const captchaCount = chosen.filter(d => d.captcha === 'yes').length;

  return (
    <div className="pb-16">
      <PageHeader title="Launch" description={`Submit ${product.name || 'your product'} to every directory you pick, in one go.`} />
      <div className="px-8 grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Categories" description="Pick the kinds of directories that fit your product."
              action={<div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setCats(new Set(allCats.map(c => c[0])))}>All</Button>
                <Button size="sm" variant="ghost" onClick={() => setCats(new Set())}>None</Button>
              </div>} />
            <div className="px-5 pb-5 flex flex-wrap gap-2">
              {allCats.map(([c, n]) => (
                <button key={c} onClick={() => toggleCat(c)}
                  className={cn('h-8 rounded-full border px-3 text-sm cursor-pointer transition-colors',
                    selectedCats.has(c) ? 'bg-secondary text-secondary-foreground border-primary/40' : 'text-muted-foreground hover:bg-accent')}>
                  {c} <span className="opacity-60 ml-1">{n}</span>
                </button>
              ))}
            </div>
          </Card>
          <Card className="px-5 divide-y">
            <Switch checked={skipLogin} onChange={setSkipLogin} label="Skip sites that need an account"
              description="Leave on the first time if you want the fastest batch. Turn off to include them: you log in once per site and it is remembered." />
            <Switch checked={skipCaptcha} onChange={setSkipCaptcha} label="Skip sites with a CAPTCHA"
              description="The form still gets filled for you; you only tick the box and press submit." />
            <Switch checked={skipPaid} onChange={setSkipPaid} label="Skip paid-only directories" />
          </Card>
        </div>

        <Card className="p-5 xl:sticky xl:top-6">
          <div className="text-sm text-muted-foreground">Ready to submit</div>
          <div className="text-4xl font-semibold mt-1 tabular-nums">{chosen.length}</div>
          <div className="text-sm text-muted-foreground">directories{already.size ? ` (${already.size} already in this product's launch are left out)` : ''}</div>
          <div className="mt-4 space-y-2 text-sm">
            <Row icon={Globe} label="Fill and submit on their own" value={chosen.filter(d => !['account', 'google'].includes(d.auth) && d.captcha !== 'yes').length} />
            <Row icon={Lock} label="Need you to log in once" value={loginCount} />
            <Row icon={ShieldAlert} label="Need a CAPTCHA click" value={captchaCount} />
          </div>
          <p className="text-xs text-muted-foreground mt-3">Counts come from the last URL check. Unknown sites are found out while running.</p>
          {pct < 70 && <div className="mt-4 rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs p-3">Your profile is {pct}% complete. Fill in more on the Product profile page so fewer forms stop to ask you.</div>}
          <Button size="lg" className="w-full mt-5" disabled={!chosen.length || busy} onClick={launch}>
            <Rocket size={16} /> Launch on {chosen.length} directories
          </Button>
          <p className="text-xs text-muted-foreground mt-3">A Chrome window opens and works through the list. Keep this dashboard open to help where it asks.</p>
        </Card>
      </div>
    </div>
  );
}

function Row({ icon: Icon, label, value }) {
  return <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-muted-foreground"><Icon size={14} /> {label}</span><Badge>{value}</Badge></div>;
}
