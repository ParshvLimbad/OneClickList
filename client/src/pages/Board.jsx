import { useState } from 'react';
import { ExternalLink, RotateCcw, Check, SkipForward, Image as ImageIcon, BadgeCheck } from 'lucide-react';
import { api, useApi, STATUS } from '../api.js';
import { useAppState, PageHeader, NeedProduct } from '../App.jsx';
import { Button, Card, Badge, Modal, toast, cn } from '../components/ui.jsx';

const COLUMNS = [
  { id: 'queue', title: 'Queued', match: ['queued', 'running'] },
  { id: 'needs', title: 'Needs you', match: ['needs_you'] },
  { id: 'done', title: 'Submitted', match: ['submitted', 'live'] },
  { id: 'fail', title: 'Failed / skipped', match: ['failed', 'skipped'] },
];

export default function Board() {
  const { product, productId, runner } = useAppState();
  const subs = useApi(productId ? `/submissions?product_id=${productId}` : null, { interval: 2000, initial: [] });
  const [shot, setShot] = useState(null);
  const [detail, setDetail] = useState(null);
  if (!product) return <><PageHeader title="Submissions" /><NeedProduct /></>;

  const act = async (id, a) => {
    try { await api(`/submissions/${id}/${a}`, { method: 'POST' }); subs.reload(); runner.reload(); }
    catch (e) { toast(e.message, 'error'); }
  };
  const bulk = async action => { await api('/submissions/bulk', { body: { product_id: productId, action } }); subs.reload(); };

  return (
    <div className="pb-10 flex flex-col h-full">
      <PageHeader title="Submissions" description="Every directory in this product's launch, with a screenshot of each step.">
        <Button variant="outline" size="sm" onClick={() => bulk('retry_failed')}><RotateCcw size={13} /> Retry failed</Button>
        <Button variant="outline" size="sm" onClick={() => confirm('Remove everything still queued?') && bulk('clear_queue')}>Clear queue</Button>
      </PageHeader>
      <div className="px-8 grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4 flex-1 min-h-0">
        {COLUMNS.map(col => {
          const items = subs.data.filter(s => col.match.includes(s.status));
          return (
            <div key={col.id} className="rounded-xl bg-muted/60 border flex flex-col min-h-64 max-h-[calc(100vh-150px)]">
              <div className="flex items-center justify-between px-4 h-11 border-b">
                <span className="text-sm font-medium">{col.title}</span>
                <Badge tone={col.id === 'needs' && items.length ? 'amber' : 'muted'}>{items.length}</Badge>
              </div>
              <div className="p-2.5 space-y-2.5 overflow-auto">
                {items.map(s => (
                  <Card key={s.id} className={cn('p-3', s.status === 'running' && 'ring-2 ring-primary/50')}>
                    <div className="flex items-start justify-between gap-2">
                      <button className="text-sm font-medium text-left hover:underline cursor-pointer" onClick={() => setDetail(s)}>{s.directory}</button>
                      <Badge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Badge>
                    </div>
                    {s.message && <p className="text-xs text-muted-foreground mt-1.5 line-clamp-3">{s.message}</p>}
                    <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                      {s.status === 'needs_you' && <>
                        <Button size="sm" onClick={() => act(s.id, 'open')}><ExternalLink size={12} /> Open</Button>
                        <Button size="sm" variant="outline" onClick={() => act(s.id, 'done')}><Check size={12} /> Done</Button>
                        <Button size="sm" variant="outline" onClick={() => act(s.id, 'retry')}><RotateCcw size={12} /></Button>
                        <Button size="sm" variant="ghost" onClick={() => act(s.id, 'skip')}><SkipForward size={12} /></Button>
                      </>}
                      {s.status === 'submitted' && <Button size="sm" variant="outline" onClick={() => act(s.id, 'live')}><BadgeCheck size={12} /> Mark live</Button>}
                      {['failed', 'skipped'].includes(s.status) && <Button size="sm" variant="outline" onClick={() => act(s.id, 'retry')}><RotateCcw size={12} /> Retry</Button>}
                      {s.status === 'queued' && <Button size="sm" variant="ghost" onClick={() => act(s.id, 'skip')}><SkipForward size={12} /> Skip</Button>}
                      {s.screenshot && <button className="ml-auto text-muted-foreground hover:text-foreground cursor-pointer" title="Screenshot" onClick={() => setShot(s.screenshot)}><ImageIcon size={15} /></button>}
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={!!shot} onClose={() => setShot(null)} wide>
        {shot && <img src={`/files/screenshots/${shot}`} className="w-full" />}
      </Modal>
      <Modal open={!!detail} onClose={() => setDetail(null)}>
        {detail && <Detail s={subs.data.find(x => x.id === detail.id) || detail} onShot={setShot} />}
      </Modal>
    </div>
  );
}

function Detail({ s, onShot }) {
  let fields = [];
  try { fields = JSON.parse(s.filled_fields || '[]'); } catch {}
  return (
    <div className="p-6">
      <div className="flex items-center gap-2"><h3 className="font-semibold">{s.directory}</h3><Badge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Badge></div>
      <a href={s.submit_url} target="_blank" className="text-xs text-primary break-all">{s.submit_url}</a>
      <p className="text-sm mt-3">{s.message}</p>
      <div className="text-xs text-muted-foreground mt-1">Attempts: {s.attempts} · Updated {s.updated_at}</div>
      {fields.length > 0 && (
        <div className="mt-4">
          <div className="text-sm font-medium mb-2">Fields filled</div>
          <div className="rounded-md border divide-y text-xs max-h-72 overflow-auto">
            {fields.map((f, i) => (
              <div key={i} className="px-3 py-2 grid grid-cols-[140px_1fr] gap-3">
                <span className="text-muted-foreground truncate">{f.label}</span>
                <span className={f.action === 'error' ? 'text-destructive' : ''}>{f.action === 'fill' || f.action === 'select' ? f.value : f.action === 'error' ? `Error: ${f.value}` : f.action.replace('_', ' ')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {s.screenshot && <img src={`/files/screenshots/${s.screenshot}`} onClick={() => onShot(s.screenshot)} className="mt-4 rounded-md border cursor-zoom-in" />}
    </div>
  );
}
