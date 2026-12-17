import { CheckCircle2, Clock, Hand, XCircle, Rocket, ExternalLink, ListChecks } from 'lucide-react';
import { api, useApi, STATUS } from '../api.js';
import { useAppState, PageHeader, NeedProduct } from '../App.jsx';
import { Button, Card, CardHeader, Badge, Progress, Empty, toast } from '../components/ui.jsx';

export default function Overview() {
  const { product, productId, go, setup, setupLeft } = useAppState();
  const stats = useApi(productId ? `/stats?product_id=${productId}` : null, { interval: 3000, initial: { by: {}, daily: [] } });
  const subs = useApi(productId ? `/submissions?product_id=${productId}` : null, { interval: 3000, initial: [] });
  const events = useApi('/events', { interval: 4000, initial: [] });
  const banner = setupLeft > 0 && setup?.data && !setup.data.guide_dismissed && (
    <div className="px-8 mb-6"><div className="rounded-xl border bg-primary/5 border-primary/20 p-4 flex items-center gap-4">
      <ListChecks className="text-primary shrink-0" size={20} />
      <div className="flex-1 text-sm"><div className="font-medium">Finish setting up</div><div className="text-muted-foreground">{setupLeft} required step{setupLeft > 1 ? 's' : ''} left. The guide walks you through each one.</div></div>
      <Button size="sm" onClick={() => go('guide')}>Open setup guide</Button>
    </div></div>);
  if (!product) return <><PageHeader title="Overview" />{banner}<NeedProduct /></>;

  const by = stats.data?.by || {};
  const done = (by.submitted || 0) + (by.live || 0);
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  const needs = subs.data.filter(s => s.status === 'needs_you');
  const act = async (id, a) => { try { await api(`/submissions/${id}/${a}`, { method: 'POST' }); subs.reload(); } catch (e) { toast(e.message, 'error'); } };

  const tiles = [
    { label: 'Submitted', value: done, icon: CheckCircle2, note: `${by.live || 0} confirmed live` },
    { label: 'Needs you', value: by.needs_you || 0, icon: Hand, note: 'Login, CAPTCHA or review' },
    { label: 'In queue', value: (by.queued || 0) + (by.running || 0), icon: Clock, note: `${stats.data?.directories || 0} directories enabled` },
    { label: 'Failed / skipped', value: (by.failed || 0) + (by.skipped || 0), icon: XCircle, note: 'Dead pages, paid-only' },
  ];
  const maxDay = Math.max(1, ...(stats.data?.daily || []).map(d => d.n));

  return (
    <div className="pb-16">
      <PageHeader title={`${product.name || 'Untitled'} — launch overview`} description={product.url}>
        <Button onClick={() => go('launch')}><Rocket size={15} /> New launch</Button>
      </PageHeader>
      {banner}

      <div className="px-8 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {tiles.map(t => (
            <Card key={t.label} className="p-5">
              <div className="flex items-center justify-between text-sm text-muted-foreground">{t.label}<t.icon size={16} /></div>
              <div className="text-3xl font-semibold mt-2 tabular-nums">{t.value}</div>
              <div className="text-xs text-muted-foreground mt-1">{t.note}</div>
            </Card>
          ))}
        </div>

        {total > 0 && (
          <Card className="p-5">
            <div className="flex justify-between text-sm"><span className="font-medium">Launch progress</span><span className="text-muted-foreground">{done} of {total} directories</span></div>
            <Progress value={(done / total) * 100} className="mt-3 h-2.5" />
          </Card>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-6 items-start">
          <Card>
            <CardHeader title="Waiting for you" description="These tabs are open in the launch browser. Help each one, then the runner continues."
              action={needs.length > 0 && <Button size="sm" variant="outline" onClick={() => go('board')}>All submissions</Button>} />
            {needs.length === 0 ? <Empty icon={CheckCircle2} title="Nothing waiting">When a site needs a login or a CAPTCHA, it shows up here.</Empty> : (
              <div className="divide-y">
                {needs.slice(0, 8).map(s => (
                  <div key={s.id} className="px-5 py-3 flex items-center gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-sm">{s.directory}</div>
                      <div className="text-xs text-muted-foreground line-clamp-2">{s.message}</div>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <Button size="sm" onClick={() => act(s.id, 'open')}><ExternalLink size={13} /> Open</Button>
                      <Button size="sm" variant="outline" onClick={() => act(s.id, 'done')}>Done</Button>
                      <Button size="sm" variant="outline" onClick={() => act(s.id, 'retry')}>Retry</Button>
                      <Button size="sm" variant="ghost" onClick={() => act(s.id, 'skip')}>Skip</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader title="Submitted per day" />
              <div className="px-5 pb-5 h-36 flex items-end gap-1.5">
                {(stats.data?.daily || []).length === 0 && <div className="text-sm text-muted-foreground self-center mx-auto">No submissions yet</div>}
                {(stats.data?.daily || []).map(d => (
                  <div key={d.day} className="flex-1 flex flex-col items-center gap-1 group">
                    <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 tabular-nums">{d.n}</span>
                    <div className="w-full rounded-t bg-primary" style={{ height: `${(d.n / maxDay) * 100}px` }} title={`${d.day}: ${d.n}`} />
                    <span className="text-[10px] text-muted-foreground">{d.day.slice(5)}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <CardHeader title="Activity" />
              <div className="px-5 pb-4 max-h-80 overflow-auto space-y-2.5">
                {events.data.length === 0 && <div className="text-sm text-muted-foreground">Nothing yet.</div>}
                {events.data.slice(0, 30).map(e => (
                  <div key={e.id} className="text-xs leading-relaxed">
                    <span className="text-muted-foreground tabular-nums mr-2">{e.at.slice(11, 16)}</span>
                    {e.directory && <b className="font-medium">{e.directory}: </b>}{e.text}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

