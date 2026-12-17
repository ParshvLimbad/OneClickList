import { RefreshCw, Mail, Loader2, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { api, useApi } from '../api.js';
import { useAppState, PageHeader } from '../App.jsx';
import { Button, Card, Badge, Empty, toast } from '../components/ui.jsx';

export default function Inbox() {
  const { go } = useAppState();
  const inbox = useApi('/inbox', { interval: 10000, initial: { status: {}, emails: [] } });
  const [busy, setBusy] = useState(false);
  const st = inbox.data.status || {};
  const check = async () => {
    setBusy(true);
    try { const s = await api('/inbox/check', { method: 'POST' }); if (s.lastError) toast(s.lastError, 'error'); else toast('Inbox checked'); inbox.reload(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const tone = a => a.startsWith('opened') ? 'green' : a.startsWith('code') ? 'amber' : a.startsWith('link failed') ? 'red' : a === 'matched' ? 'blue' : 'muted';
  return (
    <div className="pb-16">
      <PageHeader title="Inbox" description={st.configured ? `Checked every minute${st.lastRun ? ` · last ${new Date(st.lastRun).toLocaleTimeString()}` : ''}` : 'Not connected yet'}>
        <Button variant="outline" onClick={check} disabled={busy || !st.configured}>{busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Check now</Button>
      </PageHeader>
      <div className="px-8 space-y-4">
        {st.lastError && <div className="rounded-md bg-red-500/10 text-red-700 dark:text-red-300 text-sm p-3">Inbox error: {st.lastError}</div>}
        {!st.configured ? (
          <Card><Empty icon={Mail} title="Connect your listings inbox">Set a catch-all domain and the inbox login in Settings. Then confirmation emails get matched to directories and their links opened for you.
            <div className="mt-4"><Button onClick={() => go('settings')}>Open Settings</Button></div></Empty></Card>
        ) : (
          <Card className="overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-muted-foreground text-xs"><tr className="text-left">
                <th className="px-4 py-2.5 font-medium">Received</th><th className="px-4 py-2.5 font-medium">From / subject</th>
                <th className="px-4 py-2.5 font-medium">Directory</th><th className="px-4 py-2.5 font-medium">What happened</th></tr></thead>
              <tbody className="divide-y">
                {inbox.data.emails.map(e => (
                  <tr key={e.id} className="align-top">
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(e.received_at).toLocaleString()}</td>
                    <td className="px-4 py-3"><div className="font-medium">{e.subject || '(no subject)'}</div><div className="text-xs text-muted-foreground">{e.from_addr} → {e.to_addr}</div></td>
                    <td className="px-4 py-3">{e.directory || <span className="text-muted-foreground">—</span>}</td>
                    <td className="px-4 py-3"><Badge tone={tone(e.action)}>{e.action}</Badge>
                      {e.link && <a href={e.link} target="_blank" className="block text-xs text-primary mt-1 max-w-56 truncate">{e.link} <ExternalLink size={10} className="inline" /></a>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!inbox.data.emails.length && <div className="p-10 text-center text-sm text-muted-foreground">No emails yet.</div>}
          </Card>
        )}
      </div>
    </div>
  );
}
