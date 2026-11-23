import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, CircleAlert, CircleCheck, Info, Plus, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { db, getSettings } from '../db';
import type { Company, Settings, Status } from '../core/types';
import { DEFAULT_SETTINGS } from '../core/templates';
import { statusLabel } from '../core/domain';
import { t } from '../i18n';

export const ICON = { size: 20, strokeWidth: 1.75 } as const;
export const ICON_SMALL = { size: 16, strokeWidth: 2 } as const;

// ---------------------------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------------------------

/** A screen's main action. Shown in the dock on phones and in the top bar on wide screens. */
export interface PrimaryAction {
  label: string;
  /** A shorter wording for the dock on phones. */
  short?: string;
  icon?: LucideIcon;
  /** Where it leads, or… */
  to?: string;
  /** …what it does. */
  onClick?: () => void;
}

export const DockActionContext = createContext<(action: PrimaryAction | null) => void>(() => {});

export function PrimaryButton({ action, className, compact }: { action: PrimaryAction; className: string; compact?: boolean }) {
  const Glyph = action.icon ?? Plus;
  const visible = compact ? (action.short ?? action.label) : action.label;
  // What is read out must contain what is shown ("New" → "New application"). Where a language's
  // short word is not part of the long name (German "Neu" / "Neue Bewerbung"), say both.
  const words = (s: string) => s.toLocaleLowerCase().split(/\s+/);
  const shown = words(visible);
  const name = shown.every((w) => words(action.label).includes(w)) ? action.label : `${visible}: ${action.label}`;
  const content = (
    <>
      <Glyph {...ICON_SMALL} aria-hidden />
      <span className={compact ? 'dock-action-text' : undefined}>{visible}</span>
    </>
  );
  return action.to ? (
    <Link className={className} to={action.to} aria-label={name}>
      {content}
    </Link>
  ) : (
    <button className={className} onClick={action.onClick} aria-label={name}>
      {content}
    </button>
  );
}

export function TopBar(props: {
  title: ReactNode;
  back?: boolean | string;
  actions?: ReactNode;
  sub?: ReactNode;
  /** One of the home screens: large serif title, and the dock is shown. */
  home?: boolean;
  primary?: PrimaryAction;
  /** Matches the width of the page below, so the title lines up with the content on wide screens. */
  width?: 'narrow' | 'wide' | 'full';
}) {
  const navigate = useNavigate();
  const setDockAction = useContext(DockActionContext);
  const latest = useRef(props.primary);
  latest.current = props.primary;
  const { label, short, to, icon } = props.primary ?? {};
  const hasClick = Boolean(props.primary?.onClick);
  useEffect(() => {
    // The dock keeps a stable description; the click always runs the screen's current handler.
    setDockAction(label ? { label, short, to, icon, onClick: hasClick ? () => latest.current?.onClick?.() : undefined } : null);
    return () => setDockAction(null);
  }, [label, short, to, icon, hasClick, setDockAction]);

  return (
    <header className={`topbar${props.home ? ' is-home' : ''}`}>
      <div className={`topbar-inner${props.width ? ` w-${props.width}` : ''}`}>
        {props.back && (
          <button className="icon-btn" aria-label={t('common.back')} onClick={() => (typeof props.back === 'string' ? navigate(props.back) : navigate(-1))}>
            <ChevronLeft size={24} strokeWidth={1.75} />
          </button>
        )}
        <div className="topbar-title">
          <h1>{props.title}</h1>
          {props.sub && <div className="topbar-sub">{props.sub}</div>}
        </div>
        <div className="topbar-actions">
          {props.actions}
          {props.primary && <PrimaryButton action={props.primary} className="btn btn-primary btn-small only-wide" />}
        </div>
      </div>
    </header>
  );
}

/** The open sheets, the top one last. Only that one reacts to the keyboard. */
const openSheets: string[] = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** A panel that slides up from the bottom on phones and sits centred on wide screens. */
export function Sheet(props: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; dialog?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const sheet = ref.current;
      if (!sheet || openSheets[openSheets.length - 1] !== titleId) return;
      if (e.key === 'Escape') {
        props.onClose();
      } else if (e.key === 'Tab') {
        // The keyboard stays inside the dialog: from its last control Tab goes back to the first.
        const items = [...sheet.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
        const first = items[0] ?? sheet;
        const last = items[items.length - 1] ?? sheet;
        const active = document.activeElement;
        const outside = !sheet.contains(active);
        if (e.shiftKey ? outside || active === first || active === sheet : outside || active === last) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => {
    // Keep the page behind from scrolling, and give keyboard users a starting point inside.
    openSheets.push(titleId);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const restore = document.activeElement as HTMLElement | null;
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    return () => {
      const at = openSheets.indexOf(titleId);
      if (at >= 0) openSheets.splice(at, 1);
      document.body.style.overflow = previous;
      restore?.focus?.();
    };
  }, [titleId]);
  return (
    <div className="sheet-backdrop" onClick={props.onClose}>
      <div
        ref={ref}
        className={`sheet${props.wide ? ' sheet-wide' : ''}${props.dialog ? ' dialog' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2 id={titleId}>{props.title}</h2>
          <button className="icon-btn" aria-label={t('common.close')} onClick={props.onClose}>
            <X {...ICON} />
          </button>
        </div>
        <div className="sheet-body">{props.children}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Confirmation (instead of the browser's own dialog)
// ---------------------------------------------------------------------------------------------

interface ConfirmRequest {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  resolve: (ok: boolean) => void;
}

let ask: ((request: ConfirmRequest) => void) | undefined;

/** Asks the person to confirm. Resolves to true when they do. */
export function confirmDialog(options: Omit<ConfirmRequest, 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => {
    if (!ask) resolve(window.confirm(options.title));
    else ask({ ...options, resolve });
  });
}

export function ConfirmHost() {
  const [request, setRequest] = useState<ConfirmRequest>();
  useEffect(() => {
    ask = setRequest;
    return () => {
      ask = undefined;
    };
  }, []);
  if (!request) return null;
  const answer = (ok: boolean) => {
    request.resolve(ok);
    setRequest(undefined);
  };
  return (
    <Sheet title={request.title} onClose={() => answer(false)} dialog>
      {request.message && <p>{request.message}</p>}
      <div className="row" style={{ marginTop: 14 }}>
        {/* Enter must never destroy something by accident: a dangerous question starts on Cancel. */}
        <button className="btn grow" autoFocus={Boolean(request.danger)} onClick={() => answer(false)}>
          {request.cancelLabel ?? t('common.cancel')}
        </button>
        <button className={`btn grow ${request.danger ? 'btn-danger' : 'btn-primary'}`} autoFocus={!request.danger} onClick={() => answer(true)}>
          {request.confirmLabel ?? t('common.confirm')}
        </button>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------------------------

export function Field(props: { label: string; children: ReactNode; hint?: ReactNode; error?: string }) {
  return (
    <label className="field">
      <span className="field-label">{props.label}</span>
      {props.children}
      {props.error ? <span className="field-error">{props.error}</span> : props.hint ? <span className="field-hint">{props.hint}</span> : null}
    </label>
  );
}

export function TextInput(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  hint?: ReactNode;
  error?: string;
  autoFocus?: boolean;
  autoComplete?: string;
  inputMode?: 'text' | 'numeric' | 'email' | 'url' | 'tel';
  required?: boolean;
}) {
  return (
    <Field label={props.label} hint={props.hint} error={props.error}>
      <input
        type={props.type ?? 'text'}
        value={props.value}
        placeholder={props.placeholder}
        autoFocus={props.autoFocus}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        required={props.required}
        aria-invalid={props.error ? true : undefined}
        // Names, emails and passwords must not be "corrected" by the phone keyboard.
        autoCapitalize={props.type === 'email' || props.type === 'password' || props.type === 'url' ? 'none' : undefined}
        autoCorrect={props.type === 'email' || props.type === 'password' || props.type === 'url' ? 'off' : undefined}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Field>
  );
}

export function TextArea(props: { label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string; hint?: string }) {
  return (
    <Field label={props.label} hint={props.hint}>
      <AutoTextarea value={props.value} onChange={props.onChange} minRows={props.rows ?? 3} placeholder={props.placeholder} />
    </Field>
  );
}

/** A textarea that grows with its content. */
export function AutoTextarea(props: {
  value: string;
  onChange: (v: string) => void;
  minRows?: number;
  placeholder?: string;
  className?: string;
  readOnly?: boolean;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return (
    <textarea
      ref={ref}
      className={props.className}
      rows={props.minRows ?? 3}
      value={props.value}
      placeholder={props.placeholder}
      readOnly={props.readOnly}
      aria-label={props.ariaLabel}
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

export function Select<T extends string>(props: { label: string; value: T; onChange: (v: T) => void; options: readonly { id: T; label: string }[] }) {
  return (
    <Field label={props.label}>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value as T)}>
        {props.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

/**
 * Tabs. `underline` for the sections of a screen, `segmented` for switching how the same
 * things are shown.
 */
export function Tabs<T extends string>(props: {
  value: T;
  onChange: (v: T) => void;
  options: readonly { id: T; label: string; count?: number; icon?: LucideIcon }[];
  ariaLabel: string;
  variant?: 'underline' | 'segmented';
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Keep the current tab in view when the row scrolls sideways (without moving the page itself).
    const row = ref.current;
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!row || !tab) return;
    const left = tab.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft + 16) row.scrollLeft = Math.max(0, left - 16);
    else if (left + tab.offsetWidth > row.scrollLeft + row.clientWidth - 16) row.scrollLeft = left + tab.offsetWidth - row.clientWidth + 16;
  }, [props.value]);
  return (
    <div ref={ref} className={props.variant === 'segmented' ? 'segmented' : 'tabs'} role="tablist" aria-label={props.ariaLabel}>
      {props.options.map((o) => (
        <button key={o.id} role="tab" aria-selected={props.value === o.id} className="tab" onClick={() => props.onChange(o.id)}>
          {o.icon && <o.icon {...ICON_SMALL} aria-hidden />}
          {o.label}
          {o.count !== undefined && <span className="tab-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** A search box with its magnifier. */
export function SearchInput(props: { value: string; onChange: (v: string) => void; placeholder: string; ariaLabel: string; autoFocus?: boolean; icon: ReactNode }) {
  return (
    <div className="search">
      {props.icon}
      <input type="search" placeholder={props.placeholder} aria-label={props.ariaLabel} value={props.value} autoFocus={props.autoFocus} onChange={(e) => props.onChange(e.target.value)} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------------------------

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`stamp status-${status}`}>{statusLabel(status)}</span>;
}

/** A company's initial on a tile whose colour is always the same for the same name. */
export function Monogram({ name, small }: { name: string; small?: boolean }) {
  const letter = (name.trim()[0] ?? '·').toUpperCase();
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className={`monogram tone-${hash % 6}${small ? ' small' : ''}`} aria-hidden>
      {letter}
    </span>
  );
}

const NOTICE_ICONS = { warn: TriangleAlert, bad: CircleAlert, info: Info, good: CircleCheck } as const;

export function Notice(props: { tone?: keyof typeof NOTICE_ICONS; children: ReactNode; role?: 'alert' | 'status' }) {
  const tone = props.tone ?? 'warn';
  const Glyph = NOTICE_ICONS[tone];
  return (
    <div className={`notice${tone === 'warn' ? '' : ` notice-${tone}`}`} role={props.role ?? (tone === 'bad' ? 'alert' : undefined)}>
      <Glyph {...ICON_SMALL} aria-hidden />
      <div className="grow">{props.children}</div>
    </div>
  );
}

export function Empty(props: { title: string; children?: ReactNode; icon?: LucideIcon; action?: ReactNode }) {
  return (
    <div className="empty">
      {props.icon && (
        <span className="empty-icon" aria-hidden>
          <props.icon size={22} strokeWidth={1.5} />
        </span>
      )}
      <strong>{props.title}</strong>
      {props.children && <p>{props.children}</p>}
      {props.action}
    </div>
  );
}

export function useSettings(): Settings {
  return useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS);
}

export function useCompanies(): Map<string, Company> {
  const list = useLiveQuery(() => db.companies.toArray(), [], [] as Company[]);
  return new Map(list.map((c) => [c.id, c]));
}

/** Short confirmation message shown at the bottom of the screen. */
let toastSetter: ((msg: string) => void) | undefined;
export const toast = (msg: string) => toastSetter?.(msg);

export function ToastHost() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    toastSetter = setMsg;
    return () => {
      toastSetter = undefined;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(''), 2800);
    return () => clearTimeout(t);
  }, [msg]);
  return msg ? (
    <div className="toast" role="status">
      {msg}
    </div>
  ) : null;
}

/** Local form state that resets when the source object changes identity. */
export function useDraft<T>(initial: T): [T, (patch: Partial<T>) => void, (next: T) => void] {
  const [state, setState] = useState(initial);
  return [state, (patch) => setState((s) => ({ ...s, ...patch })), setState];
}

export const toDateInput = (iso?: string) => (iso ? iso.slice(0, 10) : '');

export function toDateTimeInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const fromDateTimeInput = (v: string) => (v ? new Date(v).toISOString() : undefined);

/**
 * Input bound to stored data: keeps what you type locally and saves when you leave the field,
 * so the caret never jumps while the database round-trips.
 */
export function SavedInput(props: {
  label: string;
  value: string;
  onSave: (v: string) => void;
  type?: string;
  placeholder?: string;
  hint?: string;
  multiline?: boolean;
  rows?: number;
  autoComplete?: string;
}) {
  const [local, setLocal] = useState(props.value);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setLocal(props.value);
  }, [props.value]);
  const commit = (v: string) => {
    if (v !== props.value) props.onSave(v);
  };
  // Also save shortly after typing stops, so nothing is lost if the app is closed mid-edit.
  useEffect(() => {
    if (!focused.current || local === props.value) return;
    const t = setTimeout(() => commit(local), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local]);
  const instant = props.type === 'date' || props.type === 'datetime-local' || props.type === 'month';
  return (
    <Field label={props.label} hint={props.hint}>
      {props.multiline ? (
        <div
          onFocus={() => (focused.current = true)}
          onBlur={() => {
            focused.current = false;
            commit(local);
          }}
        >
          <AutoTextarea value={local} onChange={setLocal} minRows={props.rows ?? 3} placeholder={props.placeholder} />
        </div>
      ) : (
        <input
          type={props.type ?? 'text'}
          value={local}
          placeholder={props.placeholder}
          autoComplete={props.autoComplete}
          onFocus={() => (focused.current = true)}
          onChange={(e) => {
            setLocal(e.target.value);
            if (instant) commit(e.target.value);
          }}
          onBlur={() => {
            focused.current = false;
            commit(local);
          }}
        />
      )}
    </Field>
  );
}
