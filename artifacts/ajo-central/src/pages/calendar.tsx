import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { useLookups, useWs } from '@/lib/ws';
import { big, formatDate, formatKobo } from '@/lib/money';
import { Empty, PageHead, Status, entitlementStatus } from '@/components/ajo';

export default function CalendarPage() {
  const ws = useWs();
  const L = useLookups();
  const [groupId, setGroupId] = useState('');
  const [range, setRange] = useState('upcoming');
  const days = useMemo(() => {
    const map = new Map<string, { collections: typeof ws.entitlements; dues: typeof ws.obligations }>();
    const add = (d: string) => { if (!map.has(d)) map.set(d, { collections: [], dues: [] }); return map.get(d)!; };
    ws.entitlements.filter((e) => !groupId || e.groupId === groupId).forEach((e) => add(e.collectionDate).collections.push(e));
    ws.obligations.filter((o) => !groupId || o.groupId === groupId).forEach((o) => add(o.dueDate).dues.push(o));
    return [...map.entries()]
      .filter(([d]) => range === 'all' || (range === 'upcoming' ? d >= ws.today : d < ws.today))
      .sort((a, b) => (range === 'past' ? b[0].localeCompare(a[0]) : a[0].localeCompare(b[0])));
  }, [ws, groupId, range]);
  const months = useMemo(() => {
    const m = new Map<string, typeof days>();
    days.forEach((d) => { const key = d[0].slice(0, 7); m.set(key, [...(m.get(key) ?? []), d]); });
    return [...m.entries()];
  }, [days]);

  return (
    <>
      <PageHead title="Collection calendar" subtitle="Who collects on each date, grouped by number, with contributions due the same day." />
      <div className="ajo-toolbar">
        <select className="ajo-search" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Group" data-testid="select-calendar-group"><option value="">All groups</option>{ws.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <select className="ajo-search" style={{ flex: '0 0 180px' }} value={range} onChange={(e) => setRange(e.target.value)} aria-label="Dates" data-testid="select-calendar-range"><option value="upcoming">Today and later</option><option value="past">Earlier dates</option><option value="all">All dates</option></select>
      </div>
      {months.length === 0 ? <div className="ajo-card"><Empty title="No dates to show" detail="Dates appear once a cycle has been started." /></div> : months.map(([month, list]) => (
        <section key={month} className="ajo-section">
          <h2 style={{ font: "600 24px 'Newsreader', serif" }}>{new Date(`${month}-01T00:00:00`).toLocaleDateString('en-NG', { month: 'long', year: 'numeric' })}</h2>
          <div className="ajo-grid">
            {list.map(([date, { collections, dues }]) => {
              const bySlot = new Map<string, typeof collections>();
              collections.forEach((c) => { const k = `${c.groupId}:${c.slot}`; bySlot.set(k, [...(bySlot.get(k) ?? []), c]); });
              const unpaid = dues.filter((o) => o.status === 'unpaid' || o.status === 'held');
              return (
                <div key={date} className="ajo-card tight" data-testid={`card-date-${date}`} style={date === ws.today ? { borderColor: 'var(--brand)' } : undefined}>
                  <div className="ajo-section-head" style={{ marginBottom: 6 }}>
                    <div className="ajo-row-title" style={{ fontSize: 17 }}>{formatDate(date)}{date === ws.today ? ' · Today' : ''}</div>
                    {dues.length > 0 && <Status kind={unpaid.length === 0 ? 'good' : date < ws.today ? 'bad' : 'warn'}>{unpaid.length === 0 ? `${dues.length} contributions paid` : `${unpaid.length} of ${dues.length} not paid`}</Status>}
                  </div>
                  {[...bySlot.entries()].map(([key, people]) => (
                    <div key={key} className="ajo-list-row" style={{ padding: '9px 0' }}>
                      <div><div className="ajo-row-title">No. {people[0].slot} · {L.groupName(people[0].groupId)}</div>
                        <div className="ajo-row-detail">{people.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link href={`/members/${p.memberId}`} style={{ textDecoration: 'underline' }}>{L.memberName(p.memberId)}</Link></span>)} · {formatKobo(people.reduce((a, p) => a + big(p.net), big('0')))} net in total</div></div>
                      <div style={{ display: 'grid', gap: 4, justifyItems: 'end' }}>{people.map((p) => { const s = entitlementStatus(p); return <Status key={p.id} kind={s.kind}>{s.label}</Status>; })}</div>
                    </div>
                  ))}
                  {collections.length === 0 && <p className="ajo-help" style={{ margin: 0 }}>Contributions only. No collection on this date.</p>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
