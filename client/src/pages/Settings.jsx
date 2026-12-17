import { useEffect, useState } from 'react';
import { Globe as Chrome, KeyRound } from 'lucide-react';
import { api, useApi } from '../api.js';
import { PageHeader } from '../App.jsx';
import { Button, Card, CardHeader, Input, Label, Switch, toast } from '../components/ui.jsx';

export default function Settings() {
  const s = useApi('/settings', { initial: null });
  const [f, setF] = useState(null);
  const [key, setKey] = useState('');
  const [pw, setPw] = useState('');
  useEffect(() => { if (s.data) setF(s.data); }, [s.data]);
  if (!f) return null;

  const save = async (patch) => {
    const next = { ...f, ...patch };
    setF(next);
    try { await api('/settings', { method: 'PUT', body: patch }); s.reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const saveKey = async () => { await api('/settings', { method: 'PUT', body: { anthropic_api_key: key } }); setKey(''); s.reload(); toast(key ? 'API key saved' : 'API key removed'); };
  const openBrowser = async () => { try { await api('/browser/open', { body: { url: 'https://accounts.google.com' } }); toast('Launch browser opened'); } catch (e) { toast(e.message, 'error'); } };

  return (
    <div className="pb-16">
      <PageHeader title="Settings" />
      <div className="px-8 max-w-3xl space-y-6">
        <Card>
          <CardHeader title="Verification inbox" description="Directories email confirmation links. Give each directory its own address on a catch-all domain, and the app reads the inbox and clicks the links for you." />
          <div className="px-5 pb-5 space-y-4">
            <div><Label hint="Every address @ this domain must reach the inbox below">Catch-all domain</Label>
              <Input value={f.catchall_domain} placeholder="example.com" onChange={e => setF({ ...f, catchall_domain: e.target.value })} onBlur={e => save({ catchall_domain: e.target.value.trim() })} />
              <p className="text-xs text-muted-foreground mt-1">{f.catchall_domain ? <>Example: SaaSHub gets <code className="bg-muted px-1 rounded">saashub@{f.catchall_domain}</code> instead of your profile email.</> : 'Empty: your profile contact email is used everywhere.'}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Inbox email (IMAP login)</Label><Input value={f.inbox_user} placeholder="mylistings@gmail.com" onChange={e => setF({ ...f, inbox_user: e.target.value })} onBlur={e => save({ inbox_user: e.target.value.trim() })} /></div>
              <div><Label hint="Gmail: imap.gmail.com">IMAP server</Label><Input value={f.inbox_host} onChange={e => setF({ ...f, inbox_host: e.target.value })} onBlur={e => save({ inbox_host: e.target.value.trim() })} /></div>
            </div>
            <div><Label hint={f.inbox_password_set ? 'Set' : 'Not set'}>App password</Label>
              <div className="flex gap-2">
                <Input type="password" placeholder={f.inbox_password_set ? '•••• •••• •••• ••••' : '16-character Gmail app password'} value={pw} onChange={e => setPw(e.target.value)} />
                <Button onClick={async () => { await save({ inbox_password: pw }); setPw(''); toast(pw ? 'Password saved' : 'Password removed'); }} disabled={!pw && !f.inbox_password_set}>{pw ? 'Save' : 'Remove'}</Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Gmail: turn on 2-step verification, then Google Account → Security → App passwords. Stored only in the local database.</p>
            </div>
            <Switch checked={f.inbox_open_links} onChange={v => save({ inbox_open_links: v })} label="Open verification links automatically"
              description="Only links on the directory's own website that look like confirm / verify / activate are opened." />
          </div>
        </Card>

        <Card>
          <CardHeader title="Submitting" />
          <div className="px-5 pb-2 divide-y">
            <Switch checked={f.auto_submit} onChange={v => save({ auto_submit: v })} label="Auto-submit"
              description="Press the site's submit button after filling, when there is no CAPTCHA and every required field is answered. Off: every form waits for you to review and submit." />
            <Switch checked={f.auto_accept_terms} onChange={v => save({ auto_accept_terms: v })} label="Tick 'I agree to the terms' boxes"
              description="By turning this on you accept each directory's terms when the form asks. Off: those forms wait for you to tick the box." />
            <Switch checked={f.use_ai} onChange={v => save({ use_ai: v })} label="Use AI to match form fields"
              description="Claude reads each form and picks what goes where. Much better on unusual forms. Needs an API key below; otherwise keyword matching is used." />
            <Switch checked={f.close_finished_tabs} onChange={v => save({ close_finished_tabs: v })} label="Close tabs after a confirmed submission" />
          </div>
          <div className="px-5 pb-5 grid grid-cols-2 gap-4">
            <div><Label hint="Tabs waiting for you before the runner pauses">Max open tabs</Label><Input type="number" min={1} max={30} value={f.max_open_tabs} onChange={e => save({ max_open_tabs: Number(e.target.value) || 8 })} /></div>
            <div><Label hint="Pause between directories">Delay (ms)</Label><Input type="number" min={0} step={500} value={f.delay_ms} onChange={e => save({ delay_ms: Number(e.target.value) || 0 })} /></div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Anthropic API key" description="Used for AI field matching and for writing your listing copy. Stored only in the local database on this computer." />
          <div className="px-5 pb-5">
            <div className="text-sm mb-3">{f.anthropic_key_set ? <>Key set <span className="text-muted-foreground">({f.anthropic_key_hint})</span></> : <span className="text-muted-foreground">No key set: keyword matching is used.</span>}</div>
            <div className="flex gap-2">
              <Input type="password" placeholder="sk-ant-…" value={key} onChange={e => setKey(e.target.value)} />
              <Button onClick={saveKey} disabled={!key && !f.anthropic_key_hint?.startsWith('…')}><KeyRound size={15} /> {key ? 'Save key' : 'Remove'}</Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">Create one at console.anthropic.com → API keys. Each form costs roughly a cent or two.</p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Launch browser" description="A separate Chrome profile that remembers your logins to directories. Sign in to Google, GitHub and X here once, so 'Sign in with…' buttons work in one click." />
          <div className="px-5 pb-5 space-y-4">
            <Button variant="outline" onClick={openBrowser}><Chrome size={15} /> Open launch browser</Button>
            <div><Label hint="Leave empty to use installed Chrome">Chrome path</Label><Input value={f.chrome_path} placeholder="C:\Program Files\Google\Chrome\Application\chrome.exe" onChange={e => setF({ ...f, chrome_path: e.target.value })} onBlur={e => save({ chrome_path: e.target.value })} /></div>
          </div>
        </Card>
      </div>
    </div>
  );
}
