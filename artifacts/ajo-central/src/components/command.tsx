import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import {
  getGetAjoIdentityLinksQueryKey, getGetAjoMemberReviewQueryKey, getGetAjoWorkspaceQueryKey, useExecuteAjoCommand, usePreviewAjoCommand,
  type AjoCommandInput, type AjoCommandResult, type AjoPreview,
} from '@workspace/api-client-react';
import { useToast } from '@/hooks/use-toast';
import { formatDateTime } from '@/lib/money';
import { playFailureSound, playSoundEffect } from '@/components/sound-effects';

export type Draft = Omit<AjoCommandInput, 'idempotencyKey' | 'previewId' | 'acknowledgement'>;
type Opts = { title: string; danger?: boolean };
type Pending = { cmd: AjoCommandInput; opts: Opts; resolve: (r: AjoCommandResult | null) => void };
type Phase = 'checking' | 'review' | 'saving' | 'check-failed' | 'save-failed';
type Runner = (draft: Draft, opts: Opts) => Promise<AjoCommandResult | null>;

const FINANCIAL_REVIEW_ACTIONS = new Set<string>([
  'create_group', 'update_group', 'delete_group', 'close_group', 'archive_group', 'reopen_group',
  'pause_group', 'resume_group', 'start_cycle', 'add_member', 'bulk_add_members', 'update_member',
  'assign_slot', 'suspend_member', 'reactivate_member', 'join_cycle', 'exit_member', 'transfer_member',
  'change_amount', 'record_receipt', 'bulk_receipts', 'apply_credit', 'correct_allocation',
  'cancel_receipt', 'record_refund', 'record_payout', 'reverse_payout', 'return_payout',
  'record_fee', 'credit_settlement', 'waive_debt', 'adjust_obligation', 'unlock_slot',
  'review_member_correction',
]);

function couldHaveSavedDespiteError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  return status === undefined || status >= 500;
}

const CommandContext = createContext<Runner | null>(null);

export function useCommand(): Runner {
  const ctx = useContext(CommandContext);
  if (!ctx) throw new Error('CommandProvider missing');
  return ctx;
}

export function errorText(e: unknown): string {
  const err = e as { status?: number; data?: unknown; message?: string } | null;
  const data = err?.data as { error?: string; message?: string; details?: unknown } | string | undefined;
  let msg = typeof data === 'string' && data.trim() ? data : (typeof data === 'object' && data ? data.error || data.message : undefined) || err?.message || 'Something went wrong.';
  if (err?.status === 403) msg = `You are not allowed to do this. ${msg}`;
  if (err?.status === 401) msg = 'Your sign-in has ended. Please sign in again.';
  if (!err?.status && /fetch|network/i.test(msg)) msg = 'Could not reach the server. Check the internet connection and try again.';
  return msg;
}

export function CommandProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const previewM = usePreviewAjoCommand();
  const executeM = useExecuteAjoCommand();
  const previewRef = useRef(previewM.mutateAsync);
  previewRef.current = previewM.mutateAsync;
  const executeRef = useRef(executeM.mutateAsync);
  executeRef.current = executeM.mutateAsync;

  const [pending, setPending] = useState<Pending | null>(null);
  const [preview, setPreview] = useState<AjoPreview | null>(null);
  const [phase, setPhase] = useState<Phase>('checking');
  const [error, setError] = useState('');
  const [ack, setAck] = useState(false);
  const [saveOutcomeUnconfirmed, setSaveOutcomeUnconfirmed] = useState(false);

  const check = useCallback(async (cmd: AjoCommandInput) => {
    setPhase('checking'); setError(''); setPreview(null); setAck(false);
    try {
      const pv = await previewRef.current({ data: cmd });
      setPreview(pv); setPhase('review');
      if (FINANCIAL_REVIEW_ACTIONS.has(cmd.action)) playSoundEffect('preview');
    } catch (e) {
      playFailureSound();
      setError(errorText(e)); setPhase('check-failed');
    }
  }, []);

  const run = useCallback<Runner>((draft, opts) => new Promise((resolve) => {
    // The idempotency key is made once per attempt and reused for every retry of this same command.
    const cmd: AjoCommandInput = { ...draft, idempotencyKey: crypto.randomUUID() };
    setPending({ cmd, opts, resolve });
    setSaveOutcomeUnconfirmed(false);
    void check(cmd);
  }), [check]);

  const confirm = async () => {
    if (!pending || !preview) return;
    setPhase('saving'); setError('');
    try {
      const result = await executeRef.current({ data: { ...pending.cmd, previewId: preview.previewId, acknowledgement: true } });
      playSoundEffect(
        pending.cmd.action === 'record_payout' || pending.cmd.action === 'reverse_payout' || pending.cmd.action === 'return_payout'
          ? 'payout'
          : 'saved',
      );
      await qc.invalidateQueries({ queryKey: getGetAjoWorkspaceQueryKey() });
      if (pending.cmd.action === 'approve_firebase_link' || pending.cmd.action === 'reject_firebase_link') {
        await qc.invalidateQueries({ queryKey: getGetAjoIdentityLinksQueryKey() });
      }
      if (pending.cmd.action === 'approve_member_join_request' || pending.cmd.action === 'reject_member_join_request' || pending.cmd.action === 'review_member_correction') {
        await qc.invalidateQueries({ queryKey: getGetAjoMemberReviewQueryKey() });
      }
      toast({ title: 'Saved', description: result.message });
      pending.resolve(result);
      setPending(null);
    } catch (e) {
      const outcomeUnconfirmed = couldHaveSavedDespiteError(e);
      if (outcomeUnconfirmed) setSaveOutcomeUnconfirmed(true);
      playFailureSound(outcomeUnconfirmed);
      setError(errorText(e)); setPhase('save-failed');
    }
  };

  const cancel = () => {
    if (phase === 'saving' || !pending) return;
    pending.resolve(null);
    setPending(null);
  };

  return (
    <CommandContext.Provider value={run}>
      {children}
      {pending && (
        <ReviewDialog
          title={pending.opts.title}
          danger={pending.opts.danger}
          phase={phase}
          preview={preview}
          error={error}
          saveOutcomeUnconfirmed={saveOutcomeUnconfirmed}
          ack={ack}
          setAck={setAck}
          onCancel={cancel}
          onConfirm={confirm}
          onRecheck={() => check(pending.cmd)}
        />
      )}
    </CommandContext.Provider>
  );
}

function ReviewDialog({ title, danger, phase, preview, error, saveOutcomeUnconfirmed, ack, setAck, onCancel, onConfirm, onRecheck }: {
  title: string; danger?: boolean; phase: Phase; preview: AjoPreview | null; error: string; saveOutcomeUnconfirmed: boolean; ack: boolean;
  setAck: (v: boolean) => void; onCancel: () => void; onConfirm: () => void; onRecheck: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => { if (d?.open) d.close(); };
  }, []);
  const warnings = preview?.warnings ?? [];
  const needsAck = warnings.length > 0;
  const canConfirm = phase === 'review' || phase === 'save-failed';
  return (
    <dialog ref={ref} className="ajo-native-dialog" aria-labelledby="review-title" aria-describedby="review-summary" onCancel={(e) => { e.preventDefault(); onCancel(); }} style={{ maxWidth: 'min(560px, calc(100vw - 28px))' }}>
      <section className="ajo-dialog-inner" style={{ maxHeight: '90dvh', overflowY: 'auto' }}>
        <div className="ajo-small-caps">Check before saving</div>
        <h2 id="review-title" style={{ marginTop: 6 }}>{title}</h2>
        <div aria-live="polite">
          {phase === 'checking' && (
            <div aria-busy="true"><div className="ajo-skeleton" /><div className="ajo-skeleton short" /><div className="ajo-skeleton short" /><p className="ajo-help" style={{ marginTop: 14 }}>Asking the server what this will change. Nothing is saved yet.</p></div>
          )}
          {phase === 'check-failed' && (
            <div className="ajo-notice error" role="alert" data-testid="text-preview-error"><AlertTriangle size={18} /><span><b>{saveOutcomeUnconfirmed ? 'We could not confirm whether the update was saved.' : 'This cannot be saved as entered.'}</b><br />{error}<br />{saveOutcomeUnconfirmed ? 'Check the latest group activity before entering it again.' : 'Nothing was saved. Go back to change the details.'}</span></div>
          )}
          {preview && phase !== 'checking' && phase !== 'check-failed' && (
            <>
              <p id="review-summary" className="ajo-row-title" style={{ fontSize: 18, color: 'var(--ink)' }} data-testid="text-preview-summary">{preview.summary}</p>
              {preview.effects.length > 0 && (
                <div className="ajo-form-card">
                  <div className="ajo-small-caps" style={{ marginBottom: 8 }}>What will change</div>
                  <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }} data-testid="list-preview-effects">
                    {preview.effects.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                </div>
              )}
              {warnings.length > 0 && (
                <div className="ajo-notice warn" role="note">
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                  <div><b>Please read carefully</b><ul style={{ margin: '6px 0 0', paddingLeft: 18 }} data-testid="list-preview-warnings">{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></div>
                </div>
              )}
              {needsAck && (
                <label className="ajo-list-row ajo-permission" style={{ justifyContent: 'flex-start' }}>
                  <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} data-testid="checkbox-acknowledge" />
                  <span>I have read the warnings above and still want to save this.</span>
                </label>
              )}
              <p className="ajo-help" style={{ marginTop: 10 }}>This check is valid until {formatDateTime(preview.expiresAt)}. Nothing has been saved yet.</p>
            </>
          )}
          {phase === 'saving' && <div className="ajo-notice" role="status"><ShieldCheck size={18} /><span>Saving. Please wait and do not close this window.</span></div>}
          {phase === 'save-failed' && (
            <div className="ajo-notice error" role="alert" data-testid="text-save-error"><AlertTriangle size={18} /><span><b>{saveOutcomeUnconfirmed ? 'We could not confirm whether this was saved.' : 'Not saved.'}</b> {error}<br />{saveOutcomeUnconfirmed ? 'Reconnect and check the latest group activity before entering it again. If you retry this same request here, it will not be recorded twice.' : 'You can try again safely; the same request will not be recorded twice. If the check has expired, choose Check again.'}</span></div>
          )}
        </div>
        <div className="ajo-dialog-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="ajo-btn secondary" onClick={onCancel} disabled={phase === 'saving'} data-testid="button-review-back">Go back</button>
          {(phase === 'check-failed' || phase === 'save-failed') && <button type="button" className="ajo-btn soft" onClick={onRecheck} data-testid="button-review-recheck">Check again</button>}
          {canConfirm && (
            <button type="button" className={`ajo-btn ${danger ? 'danger' : ''}`} disabled={needsAck && !ack} onClick={onConfirm} data-testid="button-review-confirm">
              <CheckCircle2 size={17} />{phase === 'save-failed' ? 'Try saving again' : 'Confirm and save'}
            </button>
          )}
        </div>
      </section>
    </dialog>
  );
}
