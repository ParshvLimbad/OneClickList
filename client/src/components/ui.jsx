import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export const cn = (...c) => c.filter(Boolean).join(' ');

export function Button({ variant = 'default', size = 'md', className, ...p }) {
  const v = {
    default: 'bg-primary text-primary-foreground hover:bg-primary/90',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
    outline: 'border bg-card hover:bg-accent',
    ghost: 'hover:bg-accent',
    destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  }[variant];
  const s = { sm: 'h-8 px-3 text-xs gap-1.5', md: 'h-9 px-4 text-sm gap-2', lg: 'h-11 px-6 text-sm gap-2', icon: 'h-8 w-8' }[size];
  return <button className={cn('inline-flex items-center justify-center rounded-md font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 cursor-pointer whitespace-nowrap', v, s, className)} {...p} />;
}

export function Card({ className, ...p }) {
  return <div className={cn('rounded-xl border bg-card text-card-foreground', className)} {...p} />;
}
export function CardHeader({ title, description, action, className }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 p-5 pb-3', className)}>
      <div>
        <h3 className="font-semibold leading-tight">{title}</h3>
        {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const field = 'w-full rounded-md border border-input bg-card px-3 text-sm placeholder:text-muted-foreground/70 focus-visible:outline-2 focus-visible:outline-ring';
export function Input({ className, ...p }) { return <input className={cn(field, 'h-9', className)} {...p} />; }
export function Textarea({ className, ...p }) { return <textarea className={cn(field, 'py-2 leading-relaxed', className)} {...p} />; }
export function Select({ className, children, ...p }) { return <select className={cn(field, 'h-9 pr-8', className)} {...p}>{children}</select>; }

export function Label({ children, hint, required, count, max }) {
  return (
    <div className="flex items-baseline justify-between mb-1.5">
      <label className="text-sm font-medium">{children}{required && <span className="text-primary ml-0.5">*</span>}</label>
      <span className={cn('text-xs', max && count > max ? 'text-destructive' : 'text-muted-foreground')}>
        {max ? `${count || 0}/${max}` : hint}
      </span>
    </div>
  );
}

export function Badge({ tone = 'muted', className, ...p }) {
  const t = {
    muted: 'bg-muted text-muted-foreground',
    primary: 'bg-secondary text-secondary-foreground',
    green: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
    amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
    red: 'bg-red-500/12 text-red-700 dark:text-red-400',
    blue: 'bg-sky-500/12 text-sky-700 dark:text-sky-400',
  }[tone];
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap', t, className)} {...p} />;
}

export function Switch({ checked, onChange, label, description }) {
  return (
    <label className="flex items-start justify-between gap-6 py-3 cursor-pointer">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {description && <div className="text-sm text-muted-foreground mt-0.5">{description}</div>}
      </div>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-input')}>
        <span className={cn('absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform', checked && 'translate-x-4')} />
      </button>
    </label>
  );
}

export function Progress({ value, className }) {
  return (
    <div className={cn('h-2 w-full rounded-full bg-muted overflow-hidden', className)}>
      <div className="h-full bg-primary transition-all" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function Modal({ open, onClose, children, wide }) {
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6" onClick={onClose}>
      <div className={cn('relative bg-card rounded-xl border max-h-full overflow-auto', wide ? 'max-w-6xl w-full' : 'max-w-lg w-full')} onClick={e => e.stopPropagation()}>
        <button className="absolute right-3 top-3 p-1 rounded-md hover:bg-accent" onClick={onClose} aria-label="Close"><X size={16} /></button>
        {children}
      </div>
    </div>
  );
}

let toastSet = null;
export function toast(text, tone = 'default') { toastSet?.({ text, tone, id: Date.now() }); }
export function Toaster() {
  const [t, setT] = useState(null);
  const timer = useRef();
  toastSet = v => { setT(v); clearTimeout(timer.current); timer.current = setTimeout(() => setT(null), 3500); };
  if (!t) return null;
  return (
    <div className={cn('fixed bottom-5 right-5 z-50 rounded-lg px-4 py-3 text-sm shadow-lg border',
      t.tone === 'error' ? 'bg-destructive text-destructive-foreground' : 'bg-foreground text-background')}>
      {t.text}
    </div>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      {Icon && <div className="h-11 w-11 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center mb-3"><Icon size={20} /></div>}
      <div className="font-medium">{title}</div>
      <div className="text-sm text-muted-foreground mt-1 max-w-sm">{children}</div>
    </div>
  );
}
