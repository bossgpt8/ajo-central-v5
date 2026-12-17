import { useMemo, useState } from 'react';
import { RotateCcw, Undo2, Shuffle } from 'lucide-react';
import type { AjoEvent } from '@workspace/api-client-react';
import { useLookups, useWs } from '@/lib/ws';
import { can } from '@/lib/access';
import { big, formatDate, formatDateTime, formatKobo, humanize, nairaToKobo } from '@/lib/money';
import { ActionForm, Empty, Field, PageHead, ReasonField, SectionHead, Status, requireReason } from '@/components/ajo';

type Dlg = { kind: 'correct' | 'cancel' | 'refund'; event: AjoEvent } | null;

function HistoryAction({ dlg, onClose }: { dlg: NonNullable<Dlg>; onClose: () => void }) {
  const ws = useWs();
  const { event } = dlg;
  const [reason, setReason] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(ws.today);
  const base = { groupId: event.groupId, memberId: event.memberId, relatedId: event.id };
  if (dlg.kind === 'correct') {
    const options = ws.allocations.filter((a) => a.receiptId === event.id && !a.reversed && big(a.amount) > big('0'));
    const due = (id: string) => ws.obligations.find((o) => o.id === id)?.dueDate;
    return (
      <ActionForm title="Correct the dates this receipt covers" onClose={onClose}
        intro="Tick the allocations that were applied to the wrong dates. They are released to visible credit; then use the member\u2019s credit for the right dates. The original receipt is kept unchanged."
        build={() => (!selected.length ? 'Tick the allocations to release.' : requireReason(reason) ?? { action: 'correct_allocation', ...base, selectedIds: selected, reason: reason.trim() })}>
        <div className="ajo-field"><label>Allocations to release</label>
          {options.map((o) => (
            <label key={o.id} className="ajo-list-row ajo-permission" style={{ justifyContent: 'flex-start', padding: '8px 0' }}>
              <input type="checkbox" checked={selected.includes(o.id)} onChange={(e) => setSelected((s) => e.target.checked ? [...s, o.id] : s.filter((x) => x !== o.id))} data-testid={`checkbox-correct-${o.id}`} />
              <span>{formatDate(due(o.obligationId))} · {formatKobo(o.amount)}</span>
            </label>))}
        </div>
        <ReasonField value={reason} onChange={setReason} />
      </ActionForm>
    );
  }
  if (dlg.kind === 'cancel') {
    return (
      <ActionForm title="Cancel a receipt recorded in error" danger onClose={onClose}
        intro="Use this only if the money never arrived or was entered by mistake. Its remaining effect is removed and the original stays in history. If something depends on it, that must be corrected first. If money was really received and then given back, use Record actual refund instead."
        build={() => requireReason(reason) ?? { action: 'cancel_receipt', ...base, reason: reason.trim() }}>
        <div className="ajo-form-card">{formatKobo(event.amount)} on {formatDate(event.date)}</div>
        <ReasonField value={reason} onChange={setReason} />
      </ActionForm>
    );
  }
  return (
    <ActionForm title="Record an actual refund" onClose={onClose}
      intro="Record money you have actually given back to the member, outside this app. This does not cancel the original receipt."
      build={() => {
        const k = nairaToKobo(amount); if (!k || k === '0') return 'Enter the amount refunded.';
        return requireReason(reason) ?? { action: 'record_refund', ...base, amount: k, date, reason: reason.trim() };
      }}>
      <div className="ajo-form-row">
        <Field id="rf-amount" label="Amount refunded (naira)"><input id="rf-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-refund-amount" /></Field>
        <Field id="rf-date" label="Date paid back"><input id="rf-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-refund-date" /></Field>
      </div>
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  );
}

export default function HistoryPage() {
  const ws = useWs();
  const L = useLookups();
  const [groupId, setGroupId] = useState('');
  const [search, setSearch] = useState('');
  const [dlg, setDlg] = useState<Dlg>(null);
  const receipts = useMemo(() => ws.events
    .filter((e) => e.kind === 'receipt')
    .filter((e) => !groupId || e.groupId === groupId)
    .filter((e) => !search || L.memberName(e.memberId).toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [ws.events, ws.allocations, groupId, search, L]);
  const others = useMemo(() => ws.events.filter((e) => /refund|cancel|correct|credit|waive|adjust/i.test(e.kind)).filter((e) => !groupId || e.groupId === groupId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40), [ws.events, groupId]);
  const obligation = (id: string) => ws.obligations.find((o) => o.id === id);

  return (
    <>
      <PageHead title="Contribution history" subtitle="Original receipts and where each naira went. Corrections are added beside them, never written over." />
      <div className="ajo-toolbar">
        <input className="ajo-search" type="search" placeholder="Search by member name" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" data-testid="input-search-history" />
        <select className="ajo-search" style={{ flex: '0 0 220px' }} value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Group" data-testid="select-history-group"><option value="">All groups</option>{ws.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </div>
      {receipts.length === 0 ? <div className="ajo-card"><Empty title="No receipts recorded" detail="Money recorded on the Payments page will appear here with the dates it covers." /></div> : (
        <div className="ajo-grid">
          {receipts.map((e) => {
            const allocs = ws.allocations.filter((a) => a.receiptId === e.id);
            const applied = allocs.filter((a) => !a.reversed).reduce((s, a) => s + big(a.amount), big('0'));
            const fix = can(ws.user, 'reverse_receipts', e.groupId);
            return (
              <section key={e.id} className="ajo-card" data-testid={`card-receipt-${e.id}`}>
                <div className="ajo-section-head" style={{ alignItems: 'flex-start' }}>
                  <div><div className="ajo-row-title" style={{ fontSize: 18 }}>{formatKobo(e.amount)} from {L.memberName(e.memberId) || 'several members'}</div>
                    <div className="ajo-row-detail">{humanize(e.kind)} · received {formatDate(e.date)} · {L.groupName(e.groupId)} · recorded by {e.actor} {formatDateTime(e.createdAt)}{e.reason ? ` · ${e.reason}` : ''}</div></div>
                  {e.reversed ? <Status kind="warn">Cancelled as error</Status> : <Status kind="good">Original receipt</Status>}
                </div>
                {allocs.length > 0 ? (
                  <div className="ajo-list">{allocs.map((a) => { const o = obligation(a.obligationId); return (
                    <div key={a.id} className="ajo-list-row" style={{ padding: '9px 0' }}><span style={{ textDecoration: a.reversed ? 'line-through' : undefined }}>{o ? `Covers ${formatDate(o.dueDate)}` : 'Covered date'}{a.memberId !== e.memberId ? ` for ${L.memberName(a.memberId)}` : ''}</span><span><b>{formatKobo(a.amount)}</b> {a.reversed && <Status kind="neutral">Released</Status>}</span></div>); })}
                    <div className="ajo-list-row" style={{ padding: '9px 0' }}><span className="ajo-row-detail" style={{ margin: 0 }}>Not applied to a date (held as credit or released)</span><b>{formatKobo(big(e.amount) - applied)}</b></div>
                  </div>
                ) : <p className="ajo-help">Not applied to any date. Held as credit.</p>}
                {fix && !e.reversed && (
                  <div className="ajo-actions" style={{ marginTop: 12 }}>
                    <button className="ajo-btn small soft" onClick={() => setDlg({ kind: 'correct', event: e })} data-testid={`button-correct-${e.id}`}><Shuffle size={15} />Correct covered dates</button>
                    <button className="ajo-btn small secondary" onClick={() => setDlg({ kind: 'refund', event: e })} data-testid={`button-refund-${e.id}`}><Undo2 size={15} />Record actual refund</button>
                    <button className="ajo-btn small danger" onClick={() => setDlg({ kind: 'cancel', event: e })} data-testid={`button-cancel-${e.id}`}><RotateCcw size={15} />Cancel as error</button>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
      {others.length > 0 && (
        <section className="ajo-card ajo-section">
          <SectionHead title="Corrections, refunds and adjustments" detail="Each one links back to the record it changes." />
          <div className="ajo-list">{others.map((e) => <div key={e.id} className="ajo-list-row"><div><div className="ajo-row-title">{humanize(e.kind)} · {formatKobo(e.amount)}</div><div className="ajo-row-detail">{L.memberName(e.memberId)} · {formatDate(e.date)} · {e.actor}{e.reason ? ` · ${e.reason}` : ''}</div></div><Status kind="neutral">Linked record</Status></div>)}</div>
        </section>
      )}
      {dlg && <HistoryAction dlg={dlg} onClose={() => setDlg(null)} />}
    </>
  );
}
