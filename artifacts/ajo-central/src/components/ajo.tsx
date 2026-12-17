import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X, Inbox } from 'lucide-react';
import type { AjoEntitlement, AjoObligation } from '@workspace/api-client-react';
import { useCommand, type Draft } from '@/components/command';

export type Tone = 'good' | 'warn' | 'bad' | 'neutral';

export function Status({ kind = 'neutral', children, testId }: { kind?: Tone; children: string; testId?: string }) {
  return <span className={`ajo-status ${kind}`} data-testid={testId}>{children}</span>;
}

export function obligationStatus(o: AjoObligation, today: string): { kind: Tone; label: string } {
  if (o.status === 'paid') return { kind: 'good', label: 'Paid' };
  if (o.status === 'waived') return { kind: 'neutral', label: 'Waived by owner' };
  if (o.status === 'held') return { kind: 'warn', label: 'Held, top-up needed' };
  if (o.dueDate < today) return { kind: 'bad', label: 'Overdue' };
  if (o.dueDate === today) return { kind: 'warn', label: 'Due today' };
  return { kind: 'neutral', label: 'Not due yet' };
}

export function entitlementStatus(e: AjoEntitlement): { kind: Tone; label: string } {
  if (e.status === 'paid') return { kind: 'good', label: 'Paid out in full' };
  if (e.status === 'partly_paid') return { kind: 'warn', label: 'Part paid' };
  if (e.status === 'exited_settled') return { kind: 'neutral', label: 'Exited and settled' };
  return { kind: 'neutral', label: 'Waiting to collect' };
}

export function PageHead({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="ajo-heading-row">
      <div>
        <h1 data-testid="text-page-title">{title}</h1>
        {subtitle && <p className="ajo-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ajo-actions">{actions}</div>}
    </div>
  );
}

export function SectionHead({ title, detail, actions }: { title: string; detail?: string; actions?: ReactNode }) {
  return (
    <div className="ajo-section-head">
      <div>
        <h2>{title}</h2>
        {detail && <p className="ajo-help" style={{ margin: '-8px 0 0' }}>{detail}</p>}
      </div>
      {actions && <div className="ajo-actions">{actions}</div>}
    </div>
  );
}

export function Empty({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return (
    <div className="ajo-empty" data-testid="state-empty">
      <div className="ajo-empty-icon"><Inbox size={22} /></div>
      <div className="ajo-row-title" style={{ color: 'var(--ink)' }}>{title}</div>
      {detail && <p className="ajo-help" style={{ margin: '6px auto 14px', maxWidth: 420 }}>{detail}</p>}
      {action}
    </div>
  );
}

export function Stat({ label, value, foot, icon, testId }: { label: string; value: string; foot?: string; icon?: ReactNode; testId?: string }) {
  return (
    <div className="ajo-card tight">
      <div className="ajo-stat">
        <div>
          <div className="ajo-stat-label">{label}</div>
          <div className="ajo-stat-value" data-testid={testId}>{value}</div>
          {foot && <div className="ajo-stat-foot">{foot}</div>}
        </div>
        {icon && <span className="ajo-stat-icon">{icon}</span>}
      </div>
    </div>
  );
}

export function Field({ id, label, help, children }: { id: string; label: string; help?: string; children: ReactNode }) {
  return (
    <div className="ajo-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {help && <small>{help}</small>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const d = ref.current;
    const prev = document.activeElement as HTMLElement | null;
    if (d && !d.open) d.showModal();
    return () => {
      if (d?.open) d.close();
      if (prev?.isConnected) prev.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="ajo-native-dialog"
      style={wide ? { maxWidth: 'min(720px, calc(100vw - 28px))' } : undefined}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); closeRef.current(); }}
    >
      <section className="ajo-dialog-inner" style={{ maxHeight: '88dvh', overflowY: 'auto' }}>
        <div className="ajo-section-head">
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="ajo-icon-btn" onClick={onClose} aria-label="Close" data-testid="button-close-dialog"><X size={18} /></button>
        </div>
        {children}
      </section>
    </dialog>
  );
}

/** A form inside a dialog. Submitting runs the full preview, review, confirm flow. Inputs stay until the server confirms. */
export function ActionForm({
  title, intro, submitLabel = 'Check before saving', onClose, build, danger, wide, children,
}: {
  title: string; intro?: ReactNode; submitLabel?: string; onClose: () => void;
  build: () => Draft | string; danger?: boolean; wide?: boolean; children?: ReactNode;
}) {
  const run = useCommand();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const draft = build();
    if (typeof draft === 'string') { setError(draft); return; }
    setError('');
    setBusy(true);
    const result = await run(draft, { title, danger });
    setBusy(false);
    if (result) onClose();
  };
  return (
    <Modal title={title} onClose={onClose} wide={wide}>
      <form className="ajo-form" onSubmit={submit} noValidate>
        {intro && <div className="ajo-notice">{intro}</div>}
        {children}
        {error && <div className="ajo-notice error" role="alert" data-testid="text-form-error">{error}</div>}
        <div className="ajo-dialog-actions">
          <button type="button" className="ajo-btn secondary" onClick={onClose} data-testid="button-cancel-form">Cancel</button>
          <button type="submit" className={`ajo-btn ${danger ? 'danger' : ''}`} disabled={busy} data-testid="button-submit-form">{busy ? 'Checking...' : submitLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

export function ReasonField({ value, onChange, label = 'Reason (required)', placeholder = 'Explain what happened in plain words' }: { value: string; onChange: (v: string) => void; label?: string; placeholder?: string }) {
  return (
    <Field id="field-reason" label={label}>
      <textarea id="field-reason" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} data-testid="input-reason" maxLength={2000} />
    </Field>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="ajo-card" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="ajo-list-row"><div style={{ flex: 1 }}><div className="ajo-skeleton" /><div className="ajo-skeleton short" /></div><div className="ajo-skeleton pill" /></div>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="ajo-actions" role="radiogroup" aria-label={label} style={{ marginBottom: 18 }}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={`ajo-btn ${value === o.value ? '' : 'secondary'}`} onClick={() => onChange(o.value)} data-testid={`tab-${o.value}`}>{o.label}</button>
      ))}
    </div>
  );
}

export function requireReason(reason: string): string | null {
  return reason.trim().length < 4 ? 'Please write a short reason (at least 4 letters). It is kept in the record.' : null;
}
