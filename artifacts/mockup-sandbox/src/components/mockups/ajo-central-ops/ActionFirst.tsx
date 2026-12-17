import { useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowDownLeft, ArrowUpRight, CalendarDays, Check, ChevronRight,
  CircleDollarSign, Clock3, Coins, CreditCard, HandCoins, Home, LayoutGrid,
  Plus, Search, Users, Wallet,
} from 'lucide-react';
import { ajoCentralDemo as demo } from '@/lib/ajo-central-demo';
import './_group.css';

type Page = 'today' | 'groups';
type Group = (typeof demo.groups)[number];

function StatusPill({ status }: { status: string }) {
  return <span className={`ac-pill ${status === 'Running' ? 'running' : 'paused'}`}>{status}</span>;
}

function Metric({ icon: Icon, label, value, note, warn = false }: {
  icon: typeof Coins; label: string; value: string; note: string; warn?: boolean;
}) {
  return <article className="ac-metric">
    <div className="ac-metric-top"><span>{label}</span><span className={`ac-metric-icon ${warn ? 'warn' : ''}`}><Icon size={15} /></span></div>
    <p className="ac-metric-value">{value}</p>
    <p className="ac-metric-note">{note}</p>
  </article>;
}

function TodayView({ openGroups, preview }: { openGroups: () => void; preview: () => void }) {
  return <>
    <div className="ac-page-head">
      <div><p className="ac-eyebrow">Owner’s book · Daily view</p><h1>Today, at a glance.</h1><p>Know what is due, what has arrived, and what still needs attention.</p></div>
      <button className="ac-btn" onClick={preview}><ArrowDownLeft size={17} />Record a payment</button>
    </div>
    <section className="ac-flow" aria-label="Expected contributions compared with money received">
      <article className="ac-flow-panel expected">
        <div className="ac-flow-label"><ArrowUpRight size={17} /> Expected contributions</div>
        <p className="ac-flow-value">{demo.expected}</p>
        <p className="ac-flow-foot">Due up to {demo.today} · not cash on hand</p>
      </article>
      <article className="ac-flow-panel received">
        <div className="ac-flow-label"><ArrowDownLeft size={17} /> Contributions received</div>
        <p className="ac-flow-value">{demo.received}</p>
        <p className="ac-flow-foot">Receipts actually recorded in this sample</p>
        <div className="ac-received-meter" role="progressbar" aria-label="Expected contributions covered by receipts" aria-valuenow={demo.coverage} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${demo.coverage}%` }} /></div>
        <div className="ac-meter-copy"><span>{demo.coverage}% covered</span><span>of expected</span></div>
      </article>
    </section>

    <div className="ac-section-kicker">Keep the money lines separate</div>
    <section className="ac-metrics" aria-label="Other financial measures">
      <Metric icon={AlertTriangle} label="Overdue contributions" value={demo.overdue} note="Still owed · included in expected" warn />
      <Metric icon={HandCoins} label="Unused member credit" value={demo.credit} note="Held separately · not a receipt" />
      <Metric icon={Wallet} label="Payouts already paid" value={demo.paidOut} note={`Still pending: ${demo.pendingPayouts}`} />
      <Metric icon={CircleDollarSign} label="Organiser fees received" value={demo.feesReceived} note="Separate from group contributions" />
    </section>
    <p className="ac-balance-note">Expected amounts are due, not available cash. Only recorded receipts count as received; pending payouts are not yet paid.</p>

    <div className="ac-lower">
      <section className="ac-panel">
        <div className="ac-panel-head"><div><h2>Needs your attention</h2><p>Owed contributions are not receipts.</p></div><AlertTriangle size={19} color="#a9433c" /></div>
        {demo.groups.slice(0, 2).map((group) => <div className="ac-list-item" key={group.name}>
          <div><div className="ac-list-title">{group.name}</div><p className="ac-list-detail">{group.overdue} overdue · due {demo.today}</p></div>
          <span className="ac-pill overdue">Overdue</span>
        </div>)}
      </section>
      <section className="ac-panel">
        <div className="ac-panel-head"><div><h2>Next collection turns</h2><p>Expected share is not a funded payout.</p></div><CalendarDays size={19} color="#1f56c7" /></div>
        {demo.groups.slice(0, 2).map((group) => <div className="ac-list-item" key={group.name}>
          <div><div className="ac-list-title">{group.name} · {group.nextSlot}</div><p className="ac-list-detail">{group.nextDate} · expected share {group.expectedShare}</p></div>
          <span className="ac-pill ac-turn">Upcoming</span>
        </div>)}
      </section>
    </div>
    <div className="ac-lower">
      <section className="ac-panel">
        <div className="ac-panel-head"><div><h2>Group pulse</h2><p>Running and paused groups at a glance.</p></div><Users size={19} color="#1f56c7" /></div>
        {demo.groups.map((group) => <div className="ac-list-item" key={group.name}>
          <div><div className="ac-list-title">{group.name}</div><p className="ac-list-detail">{group.members} members · {group.amount} {group.schedule.toLowerCase()}</p></div>
          <StatusPill status={group.status} />
        </div>)}
        <button className="ac-btn tertiary" style={{ marginTop: 13 }} onClick={openGroups}>View all groups <ChevronRight size={15} /></button>
      </section>
      <section className="ac-panel">
        <div className="ac-panel-head"><div><h2>One clear book</h2><p>Money has a status before it has a story.</p></div><CreditCard size={19} color="#1f56c7" /></div>
        <div className="ac-list-item"><div><div className="ac-list-title">Expected</div><p className="ac-list-detail">A contribution due by today.</p></div><span className="ac-pill ac-turn">Due</span></div>
        <div className="ac-list-item"><div><div className="ac-list-title">Received</div><p className="ac-list-detail">A contribution recorded as paid.</p></div><span className="ac-pill running">In book</span></div>
        <div className="ac-list-item"><div><div className="ac-list-title">Pending payout</div><p className="ac-list-detail">Still due to a collection recipient.</p></div><span className="ac-pill paused">Pending</span></div>
      </section>
    </div>
  </>;
}

function GroupsView({ onOpen, onEdit, onNew }: { onOpen: (group: Group) => void; onEdit: (group: Group) => void; onNew: () => void }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const groups = useMemo(() => demo.groups.filter((group) =>
    group.name.toLowerCase().includes(search.toLowerCase()) &&
    (filter === 'all' || group.status.toLowerCase() === filter),
  ), [search, filter]);
  return <>
    <div className="ac-page-head">
      <div><p className="ac-eyebrow">Your savings circles</p><h1>Groups</h1><p>Contribution amounts, schedules, member counts and the current group status.</p></div>
      <button className="ac-btn" onClick={onNew}><Plus size={17} />New group</button>
    </div>
    <div className="ac-group-toolbar">
      <label className="ac-search-wrap"><Search size={17} /><input className="ac-search" type="search" aria-label="Search groups by name" placeholder="Search groups by name" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <select className="ac-filter" aria-label="Filter groups" value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="all">All groups</option><option value="running">Running</option><option value="paused">Paused</option>
      </select>
    </div>
    <div className="ac-group-list">
      {groups.map((group) => <article className="ac-group-card" key={group.name}>
        <div className="ac-group-card-top">
          <div><h2 className="ac-group-name">{group.name}</h2><div className="ac-group-status"><StatusPill status={group.status} /></div></div>
          <span className="ac-pill ac-turn">{group.status === 'Running' ? 'Active group' : 'Owner review'}</span>
        </div>
        <div className="ac-group-stats">
          <div className="ac-group-stat"><div className="ac-group-stat-label">Contribution</div><p className="ac-group-stat-value money">{group.amount}</p></div>
          <div className="ac-group-stat"><div className="ac-group-stat-label">Schedule</div><p className="ac-group-stat-value">{group.schedule}</p></div>
          <div className="ac-group-stat"><div className="ac-group-stat-label">Members</div><p className="ac-group-stat-value">{group.members}</p></div>
        </div>
        <div className="ac-group-foot">
          <span className="ac-group-foot-note">{group.status === 'Running' ? `Next turn: ${group.nextDate} · ${group.nextSlot}` : 'No active cycle'}</span>
          <div className="ac-group-actions">
            <button className="ac-btn secondary" onClick={() => onOpen(group)}>Open</button>
            <button className="ac-btn tertiary" onClick={() => onEdit(group)}>Edit</button>
          </div>
        </div>
      </article>)}
      {!groups.length && <div className="ac-empty"><strong>No groups found</strong>Try another name or status filter.</div>}
    </div>
  </>;
}

export function ActionFirst() {
  const [page, setPage] = useState<Page>('today');
  const [detail, setDetail] = useState<Group | null>(null);
  const [editing, setEditing] = useState<Group | null>(null);
  const [notice, setNotice] = useState('');

  return <div className="ac-app">
    <div className="ac-shell">
      <aside className="ac-rail">
        <div className="ac-mark"><span className="ac-monogram">A</span><span className="ac-brand">AJO CENTRAL<span className="ac-brand-sub">Savings group record book</span></span></div>
        <div className="ac-nav-caption">Your workspace</div>
        <nav className="ac-rail-nav" aria-label="Main navigation">
          <button className={`ac-nav-btn ${page === 'today' ? 'active' : ''}`} onClick={() => setPage('today')}><Home size={18} />Today</button>
          <button className={`ac-nav-btn ${page === 'groups' ? 'active' : ''}`} onClick={() => setPage('groups')}><LayoutGrid size={18} />Groups</button>
        </nav>
        <div className="ac-rail-foot"><b>AJO Savings</b><br />Owner access<br />Your record book, at a glance.</div>
      </aside>
      <main className="ac-main">
        <header className="ac-top">
          <div className="ac-crumb">AJO CENTRAL <ChevronRight size={12} /> {page === 'today' ? 'Today' : 'Groups'}</div>
          <div className="ac-account"><span className="ac-date">{demo.today}</span><span className="ac-owner">Owner</span></div>
        </header>
        <div className="ac-content">
          <div className="ac-sample"><Clock3 size={15} /><span>Illustrative sample figures only · no live savings records</span></div>
          {page === 'today'
            ? <TodayView openGroups={() => setPage('groups')} preview={() => setNotice('This is an illustrative preview. No payment has been recorded.')} />
            : <GroupsView onOpen={setDetail} onEdit={setEditing} onNew={() => setNotice('This is an illustrative preview. No new group has been created.')} />}
        </div>
      </main>
      <nav className="ac-mobile-nav" aria-label="Quick navigation">
        <button className={page === 'today' ? 'active' : ''} onClick={() => setPage('today')}><Home size={17} />Today</button>
        <button className={page === 'groups' ? 'active' : ''} onClick={() => setPage('groups')}><LayoutGrid size={17} />Groups</button>
      </nav>
    </div>

    {detail && <div className="ac-modal-shade" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
      <section className="ac-modal" role="dialog" aria-modal="true" aria-labelledby="ac-detail-title">
        <div className="ac-modal-head"><div><h2 id="ac-detail-title">{detail.name}</h2><p>Group record · illustrative sample</p></div><button className="ac-close" aria-label="Close group details" onClick={() => setDetail(null)}>×</button></div>
        <div className="ac-detail-grid">
          <div className="ac-detail-cell"><small>Contribution</small><b>{detail.amount}</b></div><div className="ac-detail-cell"><small>Schedule</small><b>{detail.schedule}</b></div>
          <div className="ac-detail-cell"><small>Members</small><b>{detail.members}</b></div><div className="ac-detail-cell"><small>Status</small><b>{detail.status}</b></div>
          <div className="ac-detail-cell"><small>Next collection</small><b>{detail.nextDate}</b></div><div className="ac-detail-cell"><small>Collection turn</small><b>{detail.nextSlot}</b></div>
        </div>
        <p style={{ marginTop: 14, color: '#61758c', fontSize: 12 }}>An expected share is not a confirmation that cash is available or paid.</p>
        <div className="ac-modal-actions"><button className="ac-btn secondary" onClick={() => setDetail(null)}>Close</button><button className="ac-btn" onClick={() => { setEditing(detail); setDetail(null); }}>Edit group</button></div>
      </section>
    </div>}

    {editing && <div className="ac-modal-shade" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
      <section className="ac-modal" role="dialog" aria-modal="true" aria-labelledby="ac-edit-title">
        <div className="ac-modal-head"><div><h2 id="ac-edit-title">Edit group details</h2><p>Sample-only preview · edits are not saved</p></div><button className="ac-close" aria-label="Close edit group" onClick={() => setEditing(null)}>×</button></div>
        <div className="ac-edit-fields">
          <label>Group name<input defaultValue={editing.name} /></label>
          <label>Contribution amount<input defaultValue={editing.amount} /></label>
          <label>Schedule<select defaultValue={editing.schedule}><option>Daily</option><option>Weekly</option><option>Monthly</option></select></label>
          <label>Member count<input type="number" min="1" defaultValue={editing.members} /></label>
          <label>Status<select defaultValue={editing.status}><option>Running</option><option>Paused</option></select></label>
        </div>
        <div className="ac-modal-actions"><button className="ac-btn secondary" onClick={() => setEditing(null)}>Cancel</button><button className="ac-btn" onClick={() => { setEditing(null); setNotice('Sample-only preview. Group details were not changed or saved.'); }}>Review changes</button></div>
      </section>
    </div>}

    {notice && <div className="ac-modal-shade" onMouseDown={(event) => { if (event.target === event.currentTarget) setNotice(''); }}>
      <section className="ac-modal" role="alertdialog" aria-modal="true" aria-labelledby="ac-notice-title">
        <div className="ac-modal-head"><div><h2 id="ac-notice-title">Preview only</h2><p>{notice}</p></div><button className="ac-close" aria-label="Close notice" onClick={() => setNotice('')}>×</button></div>
        <div className="ac-modal-actions"><button className="ac-btn" onClick={() => setNotice('')}><Check size={16} />Understood</button></div>
      </section>
    </div>}
  </div>;
}
