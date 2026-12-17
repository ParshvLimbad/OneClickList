import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Globe as Chrome, Moon, Sun, Copy, Check, Star, ArrowRight, ListChecks, Mail, Sparkles, ShieldCheck,
  HardDrive, KanbanSquare, MousePointerClick, PenLine, Rocket, LogIn, Plus, CheckCircle2, Loader2, Hand,
} from 'lucide-react';
import { TypingText, TypingTextCursor } from '@animate-ui/react/primitives/texts/typing';
import { RotatingText, RotatingTextContainer } from '@animate-ui/react/primitives/texts/rotating';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import { ShimmeringText } from '@animate-ui/react/primitives/texts/shimmering';
import { HighlightText } from '@animate-ui/react/primitives/texts/highlight';
import { Slide } from '@animate-ui/react/primitives/effects/slide';
import { Fade } from '@animate-ui/react/primitives/effects/fade';
import { Tilt, TiltContent } from '@animate-ui/react/primitives/effects/tilt';
import { Magnetic } from '@animate-ui/react/primitives/effects/magnetic';
import { RippleButton, RippleButtonRipples } from '@animate-ui/react/primitives/buttons/ripple';
import { CopyButton, CopyButtonIcon } from '@animate-ui/react/primitives/buttons/copy';
import { GithubStars, GithubStarsIcon, GithubStarsNumber, GithubStarsLogo } from '@animate-ui/react/primitives/github-stars';

const Github = ({ size = 16 }) => <GithubStarsLogo width={size} height={size} aria-hidden="true" />;
import { Root as Accordion, AccordionItem, AccordionHeader, AccordionTrigger, AccordionContent } from '@animate-ui/react/primitives/radix-ui/accordion';
import DIRECTORY_NAMES from './directories.json';
import STATS from './stats.json';

const REPO = 'https://github.com/ParshvLimbad/OneClickList';
const BASE = import.meta.env.BASE_URL;
const INSTALL = 'git clone https://github.com/ParshvLimbad/OneClickList.git\ncd OneClickList\nnpm install && npm run build\nnpm start';
const cn = (...c) => c.filter(Boolean).join(' ');

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
  }, [dark]);
  return [dark, setDark];
}

function Logo({ className }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 font-semibold tracking-tight', className)}>
      <span className="h-7 w-7 rounded-md bg-primary flex items-center justify-center text-primary-foreground">
        <svg width="16" height="16" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 17l5 5 11-13" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      One Click Listings
    </span>
  );
}

function PrimaryButton({ href, children, className }) {
  return (
    <RippleButton asChild hoverScale={1.03} tapScale={0.97}>
      <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer"
        className={cn('relative overflow-hidden inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-primary text-primary-foreground font-medium text-sm shadow-[0_8px_24px_-8px] shadow-primary/60', className)}>
        {children}
        <RippleButtonRipples color="rgba(255,255,255,0.35)" />
      </a>
    </RippleButton>
  );
}

function Nav() {
  const [dark, setDark] = useTheme();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={cn('fixed top-0 inset-x-0 z-50 transition-colors', scrolled ? 'bg-background/80 backdrop-blur border-b' : 'bg-transparent')}>
      <div className="max-w-6xl mx-auto h-16 px-5 flex items-center gap-6">
        <a href="#top" aria-label="One Click Listings home"><Logo /></a>
        <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground ml-4">
          <a className="hover:text-foreground" href="#features">Features</a>
          <a className="hover:text-foreground" href="#how">How it works</a>
          <a className="hover:text-foreground" href="#directories">Directories</a>
          <a className="hover:text-foreground" href="#faq">FAQ</a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <GithubStars username="ParshvLimbad" repo="OneClickList" asChild>
            <a href={REPO} target="_blank" rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-lg border bg-card text-sm hover:bg-accent">
              <Github size={16} /> Star
              <span className="inline-flex items-center gap-1 text-muted-foreground border-l pl-2">
                <GithubStarsIcon icon={Star} size={14} activeClassName="text-amber-500" />
                <GithubStarsNumber />
              </span>
            </a>
          </GithubStars>
          <button onClick={() => setDark(!dark)} aria-label="Toggle dark mode"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border bg-card hover:bg-accent cursor-pointer">
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
}

// ---------- Hero demo: a fake form being filled, and a queue ticking through directories ----------
const DEMO_FIELDS = [
  ['Tool name', 'Acme Notes'],
  ['Website', 'https://acmenotes.app'],
  ['Tagline', 'Markdown notes that sync everywhere'],
  ['Pricing', 'Freemium'],
];
const DEMO_QUEUE = ['SaaSHub', 'Uneed', 'FutureTools', 'Startup Stash', 'Toolify', 'SaaSCity'];

function HeroDemo() {
  const [cycle, setCycle] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick(x => {
      if (x >= DEMO_QUEUE.length + 2) { setCycle(c => c + 1); return 0; }
      return x + 1;
    }), 1400);
    return () => clearInterval(t);
  }, []);
  const state = i => (i < tick - 1 ? 'done' : i === tick - 1 ? 'running' : i === 2 && tick > 3 ? 'needs' : 'queued');

  return (
    <Tilt maxTilt={6} perspective={1400} className="w-full">
      <TiltContent className="rounded-2xl border bg-card shadow-[0_30px_80px_-30px] shadow-primary/30 overflow-hidden">
        <div className="h-10 border-b flex items-center gap-1.5 px-4 bg-muted/60">
          <span className="h-3 w-3 rounded-full bg-red-400/80" /><span className="h-3 w-3 rounded-full bg-amber-400/80" /><span className="h-3 w-3 rounded-full bg-emerald-400/80" />
          <span className="ml-3 text-xs text-muted-foreground truncate">saashub.com/submit</span>
          <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-primary font-medium"><span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />Filling</span>
        </div>
        <div className="grid sm:grid-cols-[1.25fr_1fr]">
          <div key={cycle} className="p-5 space-y-3 border-b sm:border-b-0 sm:border-r">
            <div className="text-sm font-semibold">Submit your tool</div>
            {DEMO_FIELDS.map(([label, value], i) => (
              <div key={label}>
                <div className="text-[11px] text-muted-foreground mb-1">{label}</div>
                <div className="h-8 rounded-md border bg-background px-2.5 flex items-center text-[13px]">
                  <TypingText text={value} delay={250 + i * 900} duration={35} inView inViewOnce={false}>
                    <TypingTextCursor className="ml-px inline-block h-4 w-px align-middle bg-primary" />
                  </TypingText>
                </div>
              </div>
            ))}
            <motion.div initial={{ opacity: 0.4 }} animate={{ opacity: [0.4, 0.4, 1] }} transition={{ duration: 4, times: [0, 0.85, 1] }}
              className="h-8 rounded-md bg-primary text-primary-foreground text-xs font-medium flex items-center justify-center">Submit tool</motion.div>
          </div>
          <div className="p-4">
            <div className="text-xs text-muted-foreground mb-2">Queue</div>
            <ul className="space-y-1.5">
              {DEMO_QUEUE.map((name, i) => {
                const s = state(i);
                return (
                  <li key={name} className="flex items-center gap-2 text-[13px] h-7">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span key={s} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }}>
                        {s === 'done' ? <CheckCircle2 size={15} className="text-emerald-500" />
                          : s === 'running' ? <Loader2 size={15} className="text-primary animate-spin" />
                          : s === 'needs' ? <Hand size={15} className="text-amber-500" />
                          : <span className="block h-[15px] w-[15px] rounded-full border-2 border-muted-foreground/30" />}
                      </motion.span>
                    </AnimatePresence>
                    <span className={cn('truncate', s === 'queued' && 'text-muted-foreground')}>{name}</span>
                    <span className={cn('ml-auto text-[10px] rounded px-1.5 py-0.5 font-medium',
                      s === 'done' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : s === 'running' ? 'bg-primary/10 text-primary'
                          : s === 'needs' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}>
                      {s === 'done' ? 'Submitted' : s === 'running' ? 'Filling' : s === 'needs' ? 'CAPTCHA' : 'Queued'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </TiltContent>
    </Tilt>
  );
}

function Hero() {
  return (
    <section id="top" className="relative pt-32 pb-20 overflow-hidden">
      <div className="absolute inset-0 grid-bg pointer-events-none" aria-hidden="true" />
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[480px] w-[900px] rounded-full bg-primary/15 blur-3xl pointer-events-none" aria-hidden="true" />
      <div className="relative max-w-6xl mx-auto px-5 grid lg:grid-cols-[1.05fr_1fr] gap-12 items-center">
        <div>
          <Fade>
            <a href={REPO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs mb-6 hover:bg-accent">
              <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 font-medium">MIT</span>
              <ShimmeringText text="Free & open source · runs on your computer" duration={2.2} className="font-medium" />
              <ArrowRight size={12} />
            </a>
          </Fade>
          <Slide direction="up" offset={24}>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
              One form.
              <span className="block">Submitted to</span>
              <RotatingTextContainer text={[`${STATS.total} directories`, 'AI tool lists', 'launch boards', 'SaaS catalogs']} duration={2600} y={-40} className="text-primary">
                <RotatingText />
              </RotatingTextContainer>
            </h1>
          </Slide>
          <Slide direction="up" offset={24} delay={120}>
            <p className="mt-6 text-lg text-muted-foreground max-w-xl leading-relaxed">
              Fill in your product once. One Click Listings opens each directory in your own Chrome, fills the form, and submits it, or leaves it for you to check. Backlinks without the busywork, and without paying a launch service.
            </p>
          </Slide>
          <Slide direction="up" offset={24} delay={220}>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Magnetic strength={0.25} range={120}>
                <div><PrimaryButton href={REPO}><Github size={17} /> Get it on GitHub</PrimaryButton></div>
              </Magnetic>
              <a href="#how" className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border bg-card text-sm font-medium hover:bg-accent">
                How it works <ArrowRight size={15} />
              </a>
            </div>
            <div className="mt-6 flex items-center gap-5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><Chrome size={14} /> Uses your Chrome</span>
              <span className="inline-flex items-center gap-1.5"><HardDrive size={14} /> No account, no server</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck size={14} /> Auto-submit off by default</span>
            </div>
          </Slide>
        </div>
        <Slide direction="left" offset={40} delay={200}>
          <HeroDemo />
        </Slide>
      </div>
    </section>
  );
}

function Stats() {
  const items = [
    { n: STATS.total, label: 'checked directories', note: 'each opened in Chrome' },
    { n: STATS.auth.none, label: 'need no login', note: 'fill and submit straight away' },
    { n: STATS.candidates, label: 'sites tested', note: 'only working ones kept' },
    { n: 0, label: 'dollars', note: 'MIT licensed, forever', prefix: '$' },
  ];
  return (
    <section className="border-y bg-card/50">
      <div className="max-w-6xl mx-auto px-5 grid grid-cols-2 md:grid-cols-4 divide-x divide-border">
        {items.map((s, i) => (
          <div key={s.label} className="px-5 py-8 text-center">
            <div className="text-4xl font-bold tracking-tight tabular-nums">
              {s.prefix}<CountingNumber number={s.n} delay={i * 120} thousandSeparator="," inView inViewOnce />
            </div>
            <div className="mt-1 text-sm font-medium">{s.label}</div>
            <div className="text-xs text-muted-foreground">{s.note}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Marquee() {
  const row = [...DIRECTORY_NAMES, ...DIRECTORY_NAMES];
  return (
    <section id="directories" className="py-20 overflow-hidden">
      <div className="max-w-6xl mx-auto px-5 text-center mb-10">
        <Slide direction="up" offset={16}><h2 className="text-3xl sm:text-4xl font-bold tracking-tight">The list is already done for you</h2></Slide>
        <Fade delay={100}>
          <p className="mt-3 text-muted-foreground max-w-2xl mx-auto">
            {STATS.candidates.toLocaleString()} candidate sites were pulled from 20 public lists and opened one by one in a real browser. Only the {STATS.total} with a working listing form made it in. Add your own any time.
          </p>
        </Fade>
      </div>
      <div className="relative [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
        <div className="marquee flex w-max gap-3">
          {row.map((n, i) => (
            <span key={i} className="shrink-0 rounded-full border bg-card px-4 py-2 text-sm whitespace-nowrap">{n}</span>
          ))}
        </div>
      </div>
      <div className="max-w-4xl mx-auto px-5 mt-10 flex flex-wrap justify-center gap-2">
        {Object.entries(STATS.categories).sort((a, b) => b[1] - a[1]).map(([c, n]) => (
          <span key={c} className="inline-flex items-center gap-2 rounded-md bg-secondary text-secondary-foreground px-3 py-1.5 text-sm">
            {c} <span className="tabular-nums opacity-70">{n}</span>
          </span>
        ))}
      </div>
    </section>
  );
}

const FEATURES = [
  { icon: PenLine, title: 'One product profile', text: 'Name, tagline, descriptions, category, pricing, socials, logo and screenshots. Written once, reused everywhere.' },
  { icon: Chrome, title: 'Your real Chrome', text: 'Runs in your installed Chrome with its own profile. Log in to a directory once and it is remembered for every product.' },
  { icon: Sparkles, title: 'Smart form filling', text: 'Keyword matching out of the box. Add an Anthropic API key and Claude reads unusual forms and fits your copy to each one.' },
  { icon: Hand, title: 'You stay in control', text: 'Auto-submit is off until you trust it. Logins and CAPTCHAs wait in a "Needs you" queue instead of being bypassed.' },
  { icon: Mail, title: 'Verification inbox', text: 'Each directory gets its own address on your domain. Confirmation links are opened and email codes typed in for you.' },
  { icon: KanbanSquare, title: 'Track every listing', text: 'A board of every submission with proof screenshots, statuses and the live URL once your listing is published.' },
];

function Features() {
  return (
    <section id="features" className="py-20 bg-muted/40 border-y">
      <div className="max-w-6xl mx-auto px-5">
        <div className="max-w-2xl">
          <Slide direction="up" offset={16}><h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Everything a launch service does, <HighlightText text="on your own machine" className="rounded px-1 bg-gradient-to-r from-primary/25 to-primary/10" /></h2></Slide>
          <Fade delay={100}><p className="mt-3 text-muted-foreground">No account, no subscription, no telemetry. Your data stays in a local SQLite file.</p></Fade>
        </div>
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((f, i) => (
            <Slide key={f.title} direction="up" offset={24} delay={i * 70}>
              <div className="h-full rounded-xl border bg-card p-6 transition-colors hover:border-primary/40">
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><f.icon size={19} /></div>
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{f.text}</p>
              </div>
            </Slide>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { icon: Plus, title: 'Install and open', text: 'Clone the repo, run it, and open localhost:4321. A setup guide ticks itself off as you go.' },
  { icon: PenLine, title: 'Fill your profile', text: 'One form about your product, plus a logo and a few screenshots.' },
  { icon: ListChecks, title: 'Pick directories', text: 'Choose categories, skip logins or CAPTCHAs if you want the fastest batch.' },
  { icon: MousePointerClick, title: 'Press start', text: 'Chrome works through the queue. Help with the odd login or CAPTCHA, and watch listings go live.' },
];

function How() {
  return (
    <section id="how" className="py-20">
      <div className="max-w-6xl mx-auto px-5">
        <div className="text-center max-w-2xl mx-auto">
          <Slide direction="up" offset={16}><h2 className="text-3xl sm:text-4xl font-bold tracking-tight">From zero to listed in four steps</h2></Slide>
        </div>
        <div className="mt-12 grid md:grid-cols-4 gap-6 relative">
          <div className="hidden md:block absolute top-6 left-[12%] right-[12%] h-px bg-gradient-to-r from-transparent via-border to-transparent" aria-hidden="true" />
          {STEPS.map((s, i) => (
            <Slide key={s.title} direction="up" offset={24} delay={i * 110}>
              <div className="relative text-center">
                <div className="mx-auto h-12 w-12 rounded-full bg-card border-2 border-primary/30 text-primary flex items-center justify-center font-semibold">
                  <s.icon size={19} />
                </div>
                <div className="mt-4 text-xs font-medium text-primary">Step {i + 1}</div>
                <h3 className="mt-1 font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{s.text}</p>
              </div>
            </Slide>
          ))}
        </div>
      </div>
    </section>
  );
}

const SHOTS = [
  { id: 'launch', label: 'Launch', icon: Rocket, src: 'screens/launch.png', alt: 'Launch page: pick directory categories and start' },
  { id: 'guide', label: 'Setup guide', icon: ListChecks, src: 'screens/setup-guide.png', alt: 'Setup guide checklist' },
  { id: 'dirs', label: 'Directories', icon: LogIn, src: 'screens/directories.png', alt: 'Directory list with login and CAPTCHA info' },
];

function Screens() {
  const [active, setActive] = useState('launch');
  const shot = SHOTS.find(s => s.id === active);
  return (
    <section className="py-20 bg-muted/40 border-y">
      <div className="max-w-6xl mx-auto px-5">
        <div className="text-center">
          <Slide direction="up" offset={16}><h2 className="text-3xl sm:text-4xl font-bold tracking-tight">A clean dashboard for the whole launch</h2></Slide>
          <div className="mt-6 inline-flex rounded-lg border bg-card p-1 gap-1">
            {SHOTS.map(s => (
              <button key={s.id} onClick={() => setActive(s.id)}
                className={cn('relative h-9 px-4 rounded-md text-sm inline-flex items-center gap-2 cursor-pointer', active === s.id ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
                {active === s.id && <motion.span layoutId="shot-pill" className="absolute inset-0 rounded-md bg-primary" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                <span className="relative inline-flex items-center gap-2"><s.icon size={15} /> {s.label}</span>
              </button>
            ))}
          </div>
        </div>
        <Fade delay={100}>
          <div className="mt-10 rounded-2xl border bg-card p-2 shadow-[0_30px_80px_-40px] shadow-primary/40">
            <AnimatePresence mode="wait">
              <motion.img key={shot.id} src={BASE + shot.src} alt={shot.alt} width="1440" height="900" loading="lazy"
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.3 }}
                className="w-full h-auto rounded-xl border" />
            </AnimatePresence>
          </div>
        </Fade>
      </div>
    </section>
  );
}

const FAQ = [
  ['Is it really free?', 'Yes. It is open source under the MIT license. The only optional cost is an Anthropic API key for AI form matching, which is a few cents per launch, and keyword matching works without it.'],
  ['Does it get around CAPTCHAs or create accounts?', 'No. When a site needs a login or a CAPTCHA, the tab waits for you under "Needs you". You do that step, and the app carries on. Logins are remembered, so each site only needs one.'],
  ['Will it submit things without me seeing them?', 'Not unless you turn auto-submit on. By default every form is filled and left open so you can read it and press the site\'s own submit button.'],
  ['Where is my data stored?', 'In a data folder next to the app: a SQLite database, the browser profile with your directory logins, and your uploads. Nothing is sent anywhere except the directory sites themselves, your mailbox if you connect one, and the Anthropic API if you add a key.'],
  ['Which operating systems work?', 'Windows, macOS and Linux, with Node.js 22.13 or newer and Google Chrome installed.'],
  ['A directory in the list is broken. What now?', 'Directories change often. Failed submissions are marked so you can disable that site in one click. Please open an issue or a pull request so the list stays fresh for everyone.'],
];

function Faq() {
  return (
    <section id="faq" className="py-20">
      <div className="max-w-3xl mx-auto px-5">
        <Slide direction="up" offset={16}><h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-center">Questions</h2></Slide>
        <Accordion type="single" collapsible className="mt-10 rounded-xl border bg-card divide-y">
          {FAQ.map(([q, a], i) => (
            <AccordionItem key={q} value={`q${i}`}>
              <AccordionHeader>
                <AccordionTrigger className="group w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-medium cursor-pointer hover:text-primary">
                  {q}
                  <Plus size={17} className="shrink-0 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-45" />
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionContent>
                <p className="px-5 pb-5 text-sm text-muted-foreground leading-relaxed">{a}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

function Install() {
  return (
    <section className="py-20">
      <div className="max-w-4xl mx-auto px-5">
        <div className="relative overflow-hidden rounded-2xl border bg-card p-8 sm:p-12">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <Slide direction="up" offset={16}><h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Up and running in a minute</h2></Slide>
            <p className="mt-3 text-muted-foreground">Needs Node.js 22.13+ and Google Chrome. Then open <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">http://localhost:4321</code>.</p>
            <div className="mt-6 rounded-xl border bg-background overflow-hidden">
              <div className="flex items-center justify-between h-10 px-4 border-b bg-muted/60 text-xs text-muted-foreground">
                Terminal
                <CopyButton content={INSTALL} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border bg-card text-foreground hover:bg-accent cursor-pointer">
                  <CopyButtonIcon icon={<Copy size={13} />} copiedIcon={<Check size={13} className="text-emerald-500" />} />
                  <span className="text-xs">Copy</span>
                </CopyButton>
              </div>
              <pre className="p-4 text-sm overflow-x-auto font-mono leading-relaxed">{INSTALL.split('\n').map(l => <div key={l}><span className="text-primary select-none">$ </span>{l}</div>)}</pre>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <PrimaryButton href={REPO}><Github size={17} /> View on GitHub</PrimaryButton>
              <a href={`${REPO}#documentation`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border bg-card text-sm font-medium hover:bg-accent">Read the docs <ArrowRight size={15} /></a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t">
      <div className="max-w-6xl mx-auto px-5 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
        <Logo className="text-foreground" />
        <div className="flex items-center gap-5">
          <a className="hover:text-foreground" href={REPO} target="_blank" rel="noreferrer">GitHub</a>
          <a className="hover:text-foreground" href={`${REPO}/blob/main/docs/getting-started.md`} target="_blank" rel="noreferrer">Docs</a>
          <a className="hover:text-foreground" href={`${REPO}/issues`} target="_blank" rel="noreferrer">Issues</a>
          <a className="hover:text-foreground" href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noreferrer">MIT License</a>
        </div>
      </div>
      <p className="pb-8 text-center text-xs text-muted-foreground px-5">Use responsibly: submit real products, follow each site's rules.</p>
    </footer>
  );
}

export default function App() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Stats />
        <Marquee />
        <Features />
        <How />
        <Screens />
        <Faq />
        <Install />
      </main>
      <Footer />
    </>
  );
}
