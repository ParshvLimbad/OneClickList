import { useState } from 'react';
import { CheckCircle2, Circle, ChevronDown, Globe, Package, Image, Mail, Sparkles, FlaskConical, Rocket, ExternalLink, Loader2 } from 'lucide-react';
import { api, useApi } from '../api.js';
import { useAppState, PageHeader } from '../App.jsx';
import { Button, Card, Badge, Progress, cn, toast } from '../components/ui.jsx';
import { profileCompleteness } from '../../../shared/profile.js';

// Shared with the sidebar badge and the Overview banner.
export function setupSteps(s, product) {
  if (!s) return [];
  const complete = product ? profileCompleteness(product) : 0;
  return [
    { id: 'chrome', required: true, done: s.chrome },
    { id: 'product', required: true, done: s.products > 0 && complete >= 70, complete },
    { id: 'media', required: false, done: !!s.product?.logo && s.product?.screenshots > 0 },
    { id: 'inbox', required: false, done: !!s.catchall_domain && s.inbox_password_set && s.inbox_ok },
    { id: 'ai', required: false, done: s.ai },
    { id: 'test', required: false, done: s.submitted > 0 },
    { id: 'launch', required: true, done: s.submissions > 0 },
  ];
}

const Ext = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2 inline-flex items-center gap-0.5">{children}<ExternalLink size={11} /></a>;
const Code = ({ children }) => <code className="bg-muted px-1.5 py-0.5 rounded text-[0.8rem]">{children}</code>;

export default function Guide() {
  const { product, products, go } = useAppState();
  const setup = useApi('/setup', { interval: 5000 });
  const s = setup.data;
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const steps = setupSteps(s, product);
  const byId = Object.fromEntries(steps.map(x => [x.id, x]));
  const doneCount = steps.filter(x => x.done).length;
  const firstOpen = steps.find(x => !x.done)?.id;
  const current = open === null ? firstOpen : open;

  const addTestForm = async () => {
    setBusy(true);
    try {
      const dirs = await api('/directories');
      let d = dirs.find(x => x.submit_url.endsWith('/test-directory'));
      if (!d) d = await api('/directories', { body: { name: 'Practice form (local)', submit_url: `${location.origin}/test-directory`, category: 'Test', auth: 'none', captcha: 'none', notes: 'Fake form on your own computer' } });
      toast('Practice form added. On Launch, pick only "Practice form (local)".');
      go('launch');
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  const STEPS = [
    {
      id: 'chrome', icon: Globe, title: 'Google Chrome is installed',
      why: 'The app fills forms in a real Chrome window, so sites treat it like a normal visitor.',
      body: s && (s.chrome
        ? <p>Found{ s.chrome_custom ? ' (custom path from Settings)' : '' }. Nothing to do.</p>
        : <ol className="list-decimal pl-5 space-y-1">
            <li>Install Chrome from <Ext href="https://www.google.com/chrome/">google.com/chrome</Ext>.</li>
            <li>If it is installed somewhere unusual, set its path in Settings → Launch browser.</li>
          </ol>),
      action: !s?.chrome && <Button variant="outline" onClick={() => go('settings')}>Open Settings</Button>,
    },
    {
      id: 'product', icon: Package, title: 'Fill in your product profile',
      why: 'One form, written once. Every directory is filled from it.',
      body: <>
        <p>Fill at least the name, website, tagline, short and long description, category, tags, pricing, contact email and your first name.</p>
        <p className="mt-2">{s?.products ? <>Profile is <b>{byId.product?.complete}%</b> complete — aim for 70% or more.</> : 'No product yet.'}</p>
        <p className="mt-2 text-muted-foreground">Tip: write the tagline under 60 characters. Many sites cut it off there.</p>
      </>,
      action: <Button variant={byId.product?.done ? 'outline' : 'default'} onClick={() => go('product')}>{s?.products ? 'Edit profile' : 'Create product'}</Button>,
    },
    {
      id: 'media', icon: Image, title: 'Add a logo and screenshots',
      why: 'Most directories ask for a logo, and listings with images get far more clicks.',
      body: <ul className="list-disc pl-5 space-y-1">
        <li>Logo: square PNG, at least 256 × 256. {s?.product?.logo ? <Badge tone="green">added</Badge> : <Badge tone="amber">missing</Badge>}</li>
        <li>Screenshots: 1–3 wide images (1280 × 800 works everywhere). {s?.product?.screenshots ? <Badge tone="green">{s.product.screenshots} added</Badge> : <Badge tone="amber">none</Badge>}</li>
      </ul>,
      action: <Button variant="outline" onClick={() => go('product')}>Upload images</Button>,
    },
    {
      id: 'inbox', icon: Mail, title: 'Connect a verification inbox', optional: true,
      why: 'Many directories email a confirm link or a code. The app can click and type those for you, and each site gets its own address so you can see who emails you later.',
      body: s && <div className="space-y-3">
        <div>
          <div className="font-medium">1. A Gmail just for listings</div>
          <ol className="list-[lower-alpha] pl-5 space-y-0.5 mt-1">
            <li>Create a new Gmail account.</li>
            <li>Turn on <Ext href="https://myaccount.google.com/signinoptions/two-step-verification">2-Step Verification</Ext>.</li>
            <li>Create an <Ext href="https://myaccount.google.com/apppasswords">App password</Ext> and copy the 16 letters. Never share it.</li>
          </ol>
        </div>
        <div>
          <div className="font-medium">2. Catch-all forwarding on your domain (Cloudflare, free)</div>
          <ol className="list-[lower-alpha] pl-5 space-y-0.5 mt-1">
            <li>Cloudflare → your domain → <b>Email → Email Routing</b> → enable. If it says old MX records conflict, delete those MX records (and the old <Code>v=spf1</Code> TXT) under DNS, then enable again.</li>
            <li><b>Destination addresses</b> → add the Gmail → click the link Cloudflare emails to it.</li>
            <li><b>Routing rules → Catch-all</b> → Edit → <i>Send to an email</i> → the Gmail → turn it on.</li>
          </ol>
        </div>
        <div>
          <div className="font-medium">3. Tell the app</div>
          <p className="mt-1">Settings → Verification inbox: your domain, the Gmail address and the app password. Then email <Code>test@{s.catchall_domain || 'yourdomain.com'}</Code> from another account and press <i>Check now</i> on the Inbox page.</p>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Badge tone={s.catchall_domain ? 'green' : 'muted'}>Domain {s.catchall_domain || 'not set'}</Badge>
          <Badge tone={s.inbox_password_set ? 'green' : 'muted'}>App password {s.inbox_password_set ? 'saved' : 'not set'}</Badge>
          <Badge tone={s.inbox_ok ? 'green' : s.inbox_error ? 'red' : 'muted'}>{s.inbox_ok ? `Connected · ${s.inbox_emails} emails read` : s.inbox_error ? 'Login failed' : 'Not connected'}</Badge>
        </div>
        {s.inbox_error && <p className="text-red-600 dark:text-red-400 text-xs">{s.inbox_error}</p>}
      </div>,
      action: <><Button variant="outline" onClick={() => go('settings')}>Open Settings</Button><Button variant="ghost" onClick={() => go('inbox')}>Inbox</Button></>,
    },
    {
      id: 'ai', icon: Sparkles, title: 'Turn on AI form matching', optional: true,
      why: 'Without it, fields are matched by keywords, which works on most sites. With an Anthropic API key, Claude reads odd forms and writes a fitting description per site. Costs a few cents per launch.',
      body: <p>Get a key at <Ext href="https://console.anthropic.com/settings/keys">console.anthropic.com</Ext> and paste it in Settings → Anthropic API key.</p>,
      action: <Button variant="outline" onClick={() => go('settings')}>Open Settings</Button>,
    },
    {
      id: 'test', icon: FlaskConical, title: 'Do a practice run', optional: true,
      why: 'Watch the app fill a fake form on your own computer before it touches real sites.',
      body: <ol className="list-decimal pl-5 space-y-1">
        <li>Click <b>Add practice form</b>. It adds a fake directory that only exists on this computer.</li>
        <li>On Launch, select only <b>Practice form (local)</b> and start.</li>
        <li>A Chrome window opens and fills it. Check the result on Submissions.</li>
      </ol>,
      action: <Button variant="outline" disabled={busy} onClick={addTestForm}>{busy ? <Loader2 size={15} className="animate-spin" /> : <FlaskConical size={15} />} Add practice form</Button>,
    },
    {
      id: 'launch', icon: Rocket, title: 'Launch to real directories',
      why: `${s?.directories ?? '…'} checked directories are ready.`,
      body: <ul className="list-disc pl-5 space-y-1">
        <li>Start with a small batch (20–30) in categories that fit your product.</li>
        <li>Keep <b>auto-submit off</b> at first{s && <> — it is currently <b>{s.auto_submit ? 'on' : 'off'}</b></>}. Each form is filled and left open so you can check it and press the site's own submit button.</li>
        <li>Tabs that need a login or CAPTCHA wait under <b>Needs you</b>. Logins are remembered for next time.</li>
        <li>Once the fills look right, switch auto-submit on in Settings and launch the rest.</li>
      </ul>,
      action: <Button onClick={() => go('launch')} disabled={!byId.product?.done}><Rocket size={15} /> Go to Launch</Button>,
    },
  ];

  const dismiss = async v => { await api('/settings', { method: 'PUT', body: { guide_dismissed: v } }); setup.reload(); };

  return (
    <div className="pb-16">
      <PageHeader title="Setup guide" description="About 10 minutes. Steps tick themselves off as you finish them." />
      <div className="px-8 max-w-3xl space-y-4">
        <Card className="p-5">
          <div className="flex justify-between text-sm"><span className="font-medium">{doneCount} of {steps.length} done</span>
            <span className="text-muted-foreground">{steps.filter(x => x.required && !x.done).length ? `${steps.filter(x => x.required && !x.done).length} required left` : 'All required steps done'}</span></div>
          <Progress value={steps.length ? (doneCount / steps.length) * 100 : 0} className="mt-3 h-2" />
        </Card>

        {STEPS.map((st, i) => {
          const state = byId[st.id] || {};
          const isOpen = current === st.id;
          return (
            <Card key={st.id} className={cn('overflow-hidden transition-shadow', isOpen && 'ring-1 ring-primary/30')}>
              <button className="w-full flex items-center gap-4 px-5 py-4 text-left cursor-pointer" onClick={() => setOpen(isOpen ? '' : st.id)}>
                {state.done ? <CheckCircle2 className="text-emerald-500 shrink-0" size={22} /> : <Circle className="text-muted-foreground/50 shrink-0" size={22} />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                    <span className={cn('font-medium', state.done && 'text-muted-foreground')}>{st.title}</span>
                    {st.optional && <Badge>optional</Badge>}
                  </div>
                  {!isOpen && <div className="text-xs text-muted-foreground mt-0.5 truncate">{st.why}</div>}
                </div>
                <st.icon size={17} className="text-muted-foreground shrink-0" />
                <ChevronDown size={16} className={cn('text-muted-foreground transition-transform shrink-0', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="px-5 pb-5 pl-[3.75rem] text-sm space-y-3">
                  <p className="text-muted-foreground">{st.why}</p>
                  <div>{st.body}</div>
                  {st.action && <div className="flex gap-2 pt-1">{st.action}</div>}
                </div>
              )}
            </Card>
          );
        })}

        {s && <div className="text-xs text-muted-foreground text-center pt-2">
          {s.guide_dismissed
            ? <button className="underline cursor-pointer" onClick={() => dismiss(false)}>Show the setup reminder on Overview again</button>
            : <button className="underline cursor-pointer" onClick={() => dismiss(true)}>Hide the setup reminder on Overview</button>}
        </div>}
      </div>
    </div>
  );
}
