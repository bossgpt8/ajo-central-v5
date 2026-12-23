import { useMemo, useState } from 'react';
import { CheckCircle2, Download, Printer } from 'lucide-react';
import { useExportAjoReport, getExportAjoReportQueryKey, type ExportAjoReportParams } from '@workspace/api-client-react';
import { useLookups, useWs } from '@/lib/ws';
import { can } from '@/lib/access';
import { big, formatDate, formatDateTime, formatKobo, humanize } from '@/lib/money';
import { errorText } from '@/components/command';
import { Empty, PageHead, SectionHead, Segmented, Stat } from '@/components/ajo';

type ReportBasis = 'received' | 'due';

export function ReportsPage() {
  const ws = useWs();
  const L = useLookups();
  const [groupId, setGroupId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [basis, setBasis] = useState<ReportBasis>('received');
  const [err, setErr] = useState('');
  const params: ExportAjoReportParams = { ...(groupId ? { groupId } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) };
  const exp = useExportAjoReport(params, { query: { enabled: false, queryKey: getExportAjoReportQueryKey(params) } });
  const inRange = (d: string) => (!from || d >= from) && (!to || d <= to);
  const inGroup = (g: string) => !groupId || g === groupId;
  const t = useMemo(() => {
    const zero = big('0');
    const obs = ws.obligations.filter((o) => inGroup(o.groupId) && inRange(o.dueDate) && o.status !== 'waived');
    const expected = obs.reduce((a, o) => a + big(o.amount), zero);
    const coveredDue = obs.reduce((a, o) => a + big(o.covered), zero);
    const evs = ws.events.filter((e) => inGroup(e.groupId) && inRange(e.date));
    const abs = (v: string) => { const n = big(v || '0'); return n < zero ? -n : n; };
    // Originals are kept even when later reversed; corrections are separate events, so each is counted once.
    const sumKind = (k: string, f: (e: (typeof evs)[number]) => bigint) => evs.filter((e) => e.kind === k).reduce((acc, e) => acc + f(e), zero);
    const amt = (e: (typeof evs)[number]) => abs(e.amount);
    // The API event amount is actual cash; the fee is a separate field.
    const cash = (e: (typeof evs)[number]) => abs(e.amount);
    const feeOf = (e: (typeof evs)[number]) => abs(e.fee);
    const receiptRows = evs.filter((e) => e.kind === 'receipt');
    const receiptCount = new Set(receiptRows.map((e) => e.batchId || e.id)).size;
    const received = sumKind('receipt', amt) - sumKind('receipt_cancel', amt) - sumKind('refund', amt);
    const paidOut = sumKind('payout', cash) - sumKind('payout_reverse', cash) - sumKind('payout_return', amt);
    const feesKept = sumKind('payout', feeOf) - sumKind('payout_reverse', feeOf);
    const fees = sumKind('fee_receipt', amt);
    const overdue = obs.filter((o) => (o.status === 'unpaid' || o.status === 'held') && o.dueDate < ws.today).reduce((a, o) => a + big(o.amount) - big(o.covered), zero);
    const credit = ws.members.filter((m) => inGroup(m.groupId)).reduce((a, m) => a + big(m.credit), zero);
    return { expected, coveredDue, received, overdue, paidOut, feesKept, fees, credit, receiptCount };
  }, [ws, groupId, from, to]); // eslint-disable-line react-hooks/exhaustive-deps

  const download = async () => {
    setErr('');
    const r = await exp.refetch();
    if (r.error || typeof r.data !== 'string') { setErr(errorText(r.error) || 'The export could not be prepared.'); return; }
    const url = URL.createObjectURL(new Blob([r.data], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `ajo-report-${groupId ? L.groupName(groupId).replace(/\W+/g, '-').toLowerCase() : 'all'}-${ws.today}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  if (!can(ws.user, 'view_reports')) return <><PageHead title="Reports" /><div className="ajo-card"><Empty title="Reports are not available to you" detail="Ask the owner to grant report access." /></div></>;
  return (
    <>
      <PageHead title="Reports" subtitle="Totals worked out from the recorded book for the groups you can see."
        actions={<>
          <button className="ajo-btn secondary" onClick={() => window.print()} data-testid="button-print"><Printer size={16} />Print</button>
          {can(ws.user, 'export') && <button className="ajo-btn" onClick={download} disabled={exp.isFetching} data-testid="button-export"><Download size={16} />{exp.isFetching ? 'Preparing...' : 'Download CSV'}</button>}
        </>} />
      {can(ws.user, 'export') && <p className="ajo-help">CSV files contain member names and phone numbers. Store them carefully.</p>}
      {err && <div className="ajo-notice error" role="alert">{err}</div>}
      <section className="ajo-card ajo-report-filters">
        <SectionHead title="Choose what to include" detail="These filters change the figures and exported report." />
        <div className="ajo-report-filter-grid">
          <label className="ajo-field"><span>Group</span>
            <select className="ajo-search" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Group" data-testid="select-report-group"><option value="">All groups</option>{ws.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          </label>
          <label className="ajo-field"><span>From</span>
            <input className="ajo-search" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" data-testid="input-report-from" />
          </label>
          <label className="ajo-field"><span>To</span>
            <input className="ajo-search" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" data-testid="input-report-to" />
          </label>
        </div>
      </section>
      <Segmented label="Count contributions by" value={basis} onChange={(v) => setBasis(v as ReportBasis)} options={[{ value: 'received', label: 'Date money arrived' }, { value: 'due', label: 'Date it was due' }]} />
      <div className="ajo-report-summary">
        <div className="ajo-report-summary-head"><div><span className="ajo-small-caps">Report overview</span><h2>{basis === 'received' ? 'Money recorded' : 'Contribution dates due'}</h2></div><span className="ajo-report-period">{from || to ? `${from ? formatDate(from) : 'Any date'} – ${to ? formatDate(to) : formatDate(ws.today)}` : 'All recorded dates'}</span></div>
      </div>
      <div className="ajo-grid three ajo-report-stats">
        {basis === 'received'
          ? <Stat label="Net money received" value={formatKobo(t.received)} foot={`${t.receiptCount} receipts, less cancellations and refunds`} testId="text-report-received" />
          : <Stat label="Covered for dates due" value={formatKobo(t.coveredDue)} foot={`of ${formatKobo(t.expected)} expected`} testId="text-report-covered" />}
        <Stat label="Expected" value={formatKobo(t.expected)} foot="Contribution dates in range" />
        <Stat label="Overdue" value={formatKobo(t.overdue)} foot="Still owed" />
        <Stat label="Net cash paid out" value={formatKobo(t.paidOut)} foot={`Less reversals and returns. Fee deducted ${formatKobo(t.feesKept)}`} />
        <Stat label="Organiser fees received separately" value={formatKobo(t.fees)} />
        <Stat label="Unused credit now" value={formatKobo(t.credit)} foot="Credit use and carry-forward are not new money" />
      </div>
      <p className="ajo-help ajo-report-footnote"><span className="ajo-report-check"><CheckCircle2 size={16} /></span>Figures come from recorded events and obligations for the groups you can see. Workspace coverage: {ws.summary.coverage}.</p>
    </>
  );
}

export function ActivityPage() {
  const ws = useWs();
  const L = useLookups();
  const [groupId, setGroupId] = useState('');
  const [search, setSearch] = useState('');
  const list = ws.activity.filter((a) => (!groupId || a.groupId === groupId) && `${a.actor} ${a.action} ${a.reason}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!can(ws.user, 'view_activity')) return <><PageHead title="Activity" /><div className="ajo-card"><Empty title="Activity is not available to you" detail="Ask the owner to grant activity viewing." /></div></>;
  return (
    <>
      <PageHead title="Activity" subtitle="Every saved change, who made it, and why. Read only; nothing here can be edited." />
      <div className="ajo-toolbar">
        <input className="ajo-search" type="search" placeholder="Search by person, action or reason" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" data-testid="input-search-activity" />
        <select className="ajo-search" style={{ flex: '0 0 220px' }} value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Group" data-testid="select-activity-group"><option value="">All groups</option>{ws.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </div>
      <section className="ajo-card">
        <SectionHead title={`${list.length} record${list.length === 1 ? '' : 's'}`} />
        {list.length === 0 ? <Empty title="No activity" /> : (
          <div className="ajo-list">{list.map((a) => (
            <details key={a.id} className="ajo-list-row" style={{ display: 'block' }} data-testid={`row-activity-${a.id}`}>
              <summary style={{ cursor: 'pointer' }}><span className="ajo-row-title">{humanize(a.action)}</span> <span className="ajo-row-detail" style={{ display: 'inline' }}>· {a.actor} · {formatDateTime(a.createdAt)}{a.groupId ? ` · ${L.groupName(a.groupId)}` : ''}</span></summary>
              {a.reason && <p className="ajo-help">Reason: {a.reason}</p>}
              {(a.before || a.after) && <div className="ajo-form-row"><pre className="ajo-form-card" style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>Before: {a.before || 'nothing'}</pre><pre className="ajo-form-card" style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>After: {a.after || 'nothing'}</pre></div>}
            </details>
          ))}</div>
        )}
      </section>
      <p className="ajo-help">Dates shown in Lagos time. Today is {formatDate(ws.today)}.</p>
    </>
  );
}
