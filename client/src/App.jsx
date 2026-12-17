import { createContext, useContext, useEffect, useState } from 'react';
import { LayoutDashboard, Package, List, Rocket, KanbanSquare, Mail, Settings as Cog, ListChecks, Moon, Sun, Play, Square } from 'lucide-react';
import { api, useApi } from './api.js';
import { Button, Toaster, cn, toast } from './components/ui.jsx';
import Overview from './pages/Overview.jsx';
import Products from './pages/Products.jsx';
import Directories from './pages/Directories.jsx';
import Launch from './pages/Launch.jsx';
import Board from './pages/Board.jsx';
import Settings from './pages/Settings.jsx';
import Inbox from './pages/Inbox.jsx';
import Guide, { setupSteps } from './pages/Guide.jsx';

const PAGES = [
  { id: 'guide', label: 'Setup guide', icon: ListChecks, el: Guide },
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, el: Overview },
  { id: 'product', label: 'Product profile', icon: Package, el: Products },
  { id: 'launch', label: 'Launch', icon: Rocket, el: Launch },
  { id: 'board', label: 'Submissions', icon: KanbanSquare, el: Board },
  { id: 'inbox', label: 'Inbox', icon: Mail, el: Inbox },
  { id: 'directories', label: 'Directories', icon: List, el: Directories },
  { id: 'settings', label: 'Settings', icon: Cog, el: Settings },
];

const Ctx = createContext(null);
export const useAppState = () => useContext(Ctx);

function usePage() {
  const get = () => window.location.hash.replace('#/', '') || (localStorage.getItem('productId') ? 'overview' : 'guide');
  const [page, setPage] = useState(get);
  useEffect(() => {
    const h = () => setPage(get());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  return [page, p => { window.location.hash = `/${p}`; }];
}

export default function App() {
  const [page, go] = usePage();
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');
  const products = useApi('/products', { initial: [] });
  const [productId, setProductId] = useState(() => Number(localStorage.getItem('productId')) || null);
  const runner = useApi('/runner', { interval: 2000, initial: {} });
  const setup = useApi('/setup', { interval: 8000 });

  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => {
    if (products.data?.length && !products.data.some(p => p.id === productId)) setProductId(products.data[0].id);
  }, [products.data, productId]);
  useEffect(() => { if (productId) localStorage.setItem('productId', productId); }, [productId]);

  const product = products.data?.find(p => p.id === productId) || null;
  const setupLeft = setupSteps(setup.data, product).filter(x => x.required && !x.done).length;
  const Page = (PAGES.find(p => p.id === page) || PAGES[0]).el;
  const r = runner.data || {};

  const toggleRunner = async () => {
    try {
      await api(r.running ? '/runner/stop' : '/runner/start', { method: 'POST' });
      toast(r.running ? 'Stopping after the current directory' : 'Runner started');
      runner.reload();
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <Ctx.Provider value={{ products, product, productId, setProductId, runner, go, setup, setupLeft }}>
      <div className="flex h-screen overflow-hidden">
        <aside className="w-60 shrink-0 bg-sidebar text-sidebar-foreground border-r border-sidebar-border flex flex-col">
          <div className="h-14 flex items-center gap-2.5 px-5 border-b border-sidebar-border">
            <div className="h-7 w-7 rounded-md bg-primary flex items-center justify-center text-primary-foreground">
              <svg width="16" height="16" viewBox="0 0 32 32"><path d="M8 17l5 5 11-13" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <span className="font-semibold tracking-tight">One Click Listings</span>
          </div>

          <div className="px-3 pt-4">
            <div className="text-xs font-medium text-muted-foreground px-2 mb-1.5">Product</div>
            <select value={productId || ''} onChange={e => setProductId(Number(e.target.value))}
              className="w-full h-9 rounded-md border bg-sidebar-accent px-2 text-sm">
              {!products.data?.length && <option value="">No product yet</option>}
              {products.data?.map(p => <option key={p.id} value={p.id}>{p.name || `Untitled #${p.id}`}</option>)}
            </select>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-0.5">
            {PAGES.map(p => (
              <button key={p.id} onClick={() => go(p.id)}
                className={cn('w-full flex items-center gap-2.5 rounded-md px-2.5 h-9 text-sm transition-colors cursor-pointer',
                  page === p.id ? 'bg-sidebar-accent text-sidebar-primary font-medium border border-sidebar-border' : 'hover:bg-sidebar-accent/60')}>
                <p.icon size={16} /> {p.label}
                {p.id === 'guide' && setupLeft > 0 && <span className="ml-auto text-[11px] rounded-full bg-primary text-primary-foreground px-1.5 min-w-5 text-center">{setupLeft}</span>}
              </button>
            ))}
          </nav>

          <div className="m-3 rounded-lg border border-sidebar-border bg-sidebar-accent p-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <span className={cn('h-2 w-2 rounded-full', r.running ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/40')} />
              {r.running ? 'Runner working' : 'Runner idle'}
            </div>
            <div className="text-xs text-muted-foreground mt-1 min-h-8 line-clamp-2">
              {r.running && r.current ? <>{r.current.directory && <b className="text-foreground font-medium">{r.current.directory}: </b>}{r.current.step}</> : r.browserOpen ? 'Browser open' : 'Browser closed'}
              {r.parked?.length ? <div className="text-amber-600 dark:text-amber-400">{r.parked.length} tab(s) waiting for you</div> : null}
            </div>
            <Button size="sm" variant={r.running ? 'outline' : 'default'} className="w-full mt-2" onClick={toggleRunner}>
              {r.running ? <><Square size={13} /> Stop</> : <><Play size={13} /> Start runner</>}
            </Button>
          </div>

          <div className="flex items-center justify-between px-4 pb-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">{r.aiMapping ? 'AI matching on' : 'Keyword matching'}</span>
            <button className="p-1.5 rounded-md hover:bg-sidebar-accent cursor-pointer" onClick={() => setDark(!dark)} aria-label="Toggle theme">
              {dark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </aside>

        <main className="flex-1 overflow-auto">
          <Page />
        </main>
      </div>
      <Toaster />
    </Ctx.Provider>
  );
}

export function PageHeader({ title, description, children }) {
  return (
    <div className="flex items-end justify-between gap-4 px-8 pt-8 pb-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

export function NeedProduct() {
  const { go } = useAppState();
  return (
    <div className="px-8">
      <div className="rounded-xl border border-dashed p-10 text-center">
        <div className="font-medium">Create your product profile first</div>
        <p className="text-sm text-muted-foreground mt-1">It is the one form every directory submission is filled from.</p>
        <Button className="mt-4" onClick={() => go('product')}><Package size={15} /> Create product</Button>
      </div>
    </div>
  );
}
