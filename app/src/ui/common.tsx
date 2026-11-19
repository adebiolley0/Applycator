import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db, getSettings } from '../db';
import type { Company, Settings, Status } from '../core/types';
import { DEFAULT_SETTINGS } from '../core/templates';
import { statusLabel } from '../core/domain';

export function TopBar(props: { title: ReactNode; back?: boolean | string; actions?: ReactNode; sub?: ReactNode }) {
  const navigate = useNavigate();
  return (
    <header className="topbar">
      {props.back && (
        <button
          className="icon-btn"
          aria-label="Back"
          onClick={() => (typeof props.back === 'string' ? navigate(props.back) : navigate(-1))}
        >
          ‹
        </button>
      )}
      <div className="topbar-title">
        <h1>{props.title}</h1>
        {props.sub && <div className="topbar-sub">{props.sub}</div>}
      </div>
      <div className="topbar-actions">{props.actions}</div>
    </header>
  );
}

export function Sheet(props: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="sheet-backdrop" onClick={props.onClose}>
      <div
        className={`sheet${props.wide ? ' sheet-wide' : ''}`}
        role="dialog"
        aria-label={props.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2>{props.title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={props.onClose}>
            ✕
          </button>
        </div>
        <div className="sheet-body">{props.children}</div>
      </div>
    </div>
  );
}

export function Field(props: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field-label">{props.label}</span>
      {props.children}
      {props.hint && <span className="field-hint">{props.hint}</span>}
    </label>
  );
}

export function TextInput(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  hint?: string;
  autoFocus?: boolean;
}) {
  return (
    <Field label={props.label} hint={props.hint}>
      <input
        type={props.type ?? 'text'}
        value={props.value}
        placeholder={props.placeholder}
        autoFocus={props.autoFocus}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </Field>
  );
}

export function TextArea(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
  hint?: string;
}) {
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

export function Select<T extends string>(props: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
}) {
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

export function Chips<T extends string>(props: {
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string; count?: number }[];
  ariaLabel: string;
}) {
  return (
    <div className="chips" role="tablist" aria-label={props.ariaLabel}>
      {props.options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={props.value === o.id}
          className={`chip${props.value === o.id ? ' chip-on' : ''}`}
          onClick={() => props.onChange(o.id)}
        >
          {o.label}
          {o.count !== undefined && <span className="chip-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge status-${status}`}>{statusLabel(status)}</span>;
}

export function Empty(props: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{props.title}</strong>
      {props.children && <p>{props.children}</p>}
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
    const t = setTimeout(() => setMsg(''), 2600);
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
