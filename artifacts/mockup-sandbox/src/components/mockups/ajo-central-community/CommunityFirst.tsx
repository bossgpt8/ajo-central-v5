import { useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowDownRight, CalendarDays, Check, ChevronRight, CircleDollarSign,
  HandCoins, Home, LayoutGrid, Search, ShieldCheck, Users, WalletCards, X,
} from 'lucide-react';
import { ajoCentralDemo as demo } from '@/lib/ajo-central-demo';
import './_group.css';

type Screen = 'today' | 'groups';
type GroupRecord = (typeof demo.groups)[number];

function Chip({ children, tone = 'neutral' }: { children: string; tone?: 'running' | 'paused' | 'neutral' | 'alert' }) {
  return <span className={`community-chip ${tone === 'running' ? 'running' : tone === 'paused' ? 'paused' : tone === 'alert' ? '' : 'neutral'}`}>{children}</span>;
}

function Metric({ label, value, foot, icon: Icon, mood = 'blue' }: { label: string; value: string; foot: string; icon: typeof AlertTriangle; mood?: 'blue' | 'amber' | 'teal' }) {
  return <article className="community-metric">
    <div className="community-metric-top"><span>{label}</span><span className="community-metric-icon" style={mood === 'teal' ? { color: 'var(--c-teal)', background: 'var(--c-teal-soft)' } : mood === 'amber' ? { color: 'var(--c-amber)', background: 'var(--c-amber-soft)' } : undefined}><Icon size={14} /></span></div>
    <div className="community-metric-value">{value}</div><div className="community-metric-foot">{foot}</div>
  </article>;
}

function GroupCard({ group, onOpen, onEdit }: { group: GroupRecord; onOpen: () => void; onEdit: () => void }) {
  return <article className="community-group-card">
    <div className="community-group-title">
      <span className="community-group-glyph"><Users size={18} /></span>
      <div><h2>{group.name}</h2><p>Next collection · {group.nextDate}</p></div>
    </div>
    <div className="community-group-data"><label>Contribution</label><strong className="money">{group.amount}</strong><strong style={{ color: 'var(--c-muted)', fontSize: 10, fontWeight: 500 }}>{group.schedule}</strong></div>
    <div className="community-group-data members-data"><label>Members</label><strong>{group.members} members</strong><Chip tone={group.status === 'Running' ? 'running' : 'paused'}>{group.status}</Chip></div>
    <div className="community-group-actions">
      <button className="community-button outline" onClick={onOpen} aria-label={`Open ${group.name}`}>Open <ChevronRight size={14} /></button>
      <button className="community-button quiet" onClick={onEdit} aria-label={`Edit ${group.name}`}>Edit</button>
    </div>
  </article>;
}

function GroupModal({ group, mode, onClose }: { group: GroupRecord; mode: 'open' | 'edit'; onClose: () => void }) {
  const [saved, setSaved] = useState(false);
  const [amount, setAmount] = useState<string>(group.amount);
  const [schedule, setSchedule] = useState<string>(group.schedule);
  const title = mode === 'open' ? group.name : `Edit ${group.name}`;
  return <div className="community-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="community-modal" role="dialog" aria-modal="true" aria-labelledby="community-dialog-title">
      <div className="community-modal-head"><div><h2 id="community-dialog-title">{title}</h2><p>{mode === 'open' ? 'A quick view of this savings group.' : 'Review group details. This preview does not change saved records.'}</p></div><button className="community-close" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
      {mode === 'open' ? <div className="community-modal-summary">
        <div className="community-modal-item"><small>Contribution</small><b>{group.amount} · {group.schedule}</b></div>
        <div className="community-modal-item"><small>Members</small><b>{group.members} members</b></div>
        <div className="community-modal-item"><small>Group status</small><Chip tone={group.status === 'Running' ? 'running' : 'paused'}>{group.status}</Chip></div>
        <div className="community-modal-item"><small>Next collection</small><b>{group.nextDate}</b></div>
        <div className="community-modal-item"><small>Collection turn</small><b>{group.nextSlot}</b></div>
        <div className="community-modal-item"><small>Expected share</small><b>{group.expectedShare}</b></div>
        <div className="community-modal-item"><small>Received so far</small><b>{group.received}</b></div>
        <div className="community-modal-item"><small>Still overdue</small><b>{group.overdue}</b></div>
      </div> : <div className="community-modal-summary">
        <label className="community-modal-item"><small>Contribution amount</small><input value={amount} onChange={(event) => { setAmount(event.target.value); setSaved(false); }} aria-label="Contribution amount" style={{ width: '100%', border: 0, background: 'transparent', color: 'var(--c-ink)', fontWeight: 700 }} /></label>
        <label className="community-modal-item"><small>Schedule</small><select value={schedule} onChange={(event) => { setSchedule(event.target.value); setSaved(false); }} aria-label="Schedule" style={{ width: '100%', border: 0, background: 'transparent', color: 'var(--c-ink)', fontWeight: 700 }}><option>Daily</option><option>Weekly</option><option>Monthly</option></select></label>
        <div className="community-modal-item"><small>Members</small><b>{group.members} members</b></div>
        <div className="community-modal-item"><small>Status</small><Chip tone={group.status === 'Running' ? 'running' : 'paused'}>{group.status}</Chip></div>
      </div>}
      {mode === 'edit' && <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9, marginTop: 15 }}><button className="community-button outline" onClick={onClose}>Cancel</button><button className="community-button" onClick={() => setSaved(true)}>{saved ? <><Check size={15} /> Preview saved</> : 'Save preview'}</button></div>}
      <div className="community-modal-foot">Illustrative sample group · No live savings records are shown.</div>
    </section>
  </div>;
}

function Today({ goGroups }: { goGroups: () => void }) {
  return <>
    <div className="community-heading">
      <div><div className="community-kicker">The group book · Today</div><h1>Good morning, organiser.</h1><p>One clear view of what is due, what has arrived, and what is still waiting.</p></div>
      <button className="community-button outline" onClick={goGroups}><LayoutGrid size={16} /> View groups</button>
    </div>
    <div className="community-banner"><ShieldCheck size={16} /><span>Illustrative sample figures for design review. Expected contributions are not cash received.</span></div>
    <section className="community-overview" aria-label="Contribution summary">
      <div className="community-ledger">
        <div className="community-ledger-header"><span className="community-ledger-label">Expected contributions · through today</span><span className="community-date">{demo.today}</span></div>
        <div className="community-total">{demo.expected}</div>
        <div className="community-subtotal">Amount due across visible groups — not a balance available to pay out</div>
        <div className="community-meter" role="progressbar" aria-label="Received coverage of expected contributions" aria-valuemin={0} aria-valuemax={100} aria-valuenow={demo.coverage}><span style={{ width: `${demo.coverage}%` }} /></div>
        <div className="community-meter-caption"><span>{demo.coverage}% received against expected</span><span>100% expected</span></div>
      </div>
      <div className="community-collected">
        <div className="community-collected-top"><span>Cash actually received</span><ArrowDownRight size={16} /></div>
        <div><div className="community-collected-value">{demo.received}</div><div className="community-collected-foot">Recorded receipts · separate from amounts due</div></div>
        <div><div className="community-divider" /><div className="community-receipt-note"><Check size={13} /> Receipt total is not the expected total</div></div>
      </div>
    </section>
    <section className="community-metric-grid" aria-label="Other savings group measures">
      <Metric label="Overdue contributions" value={demo.overdue} foot="Still owed, not received" icon={AlertTriangle} mood="amber" />
      <Metric label="Unused member credit" value={demo.credit} foot="Held separately, unapplied" icon={HandCoins} mood="teal" />
      <Metric label="Payouts paid" value={demo.paidOut} foot={`${demo.pendingPayouts} still pending`} icon={WalletCards} mood="blue" />
      <Metric label="Organiser fees received" value={demo.feesReceived} foot="Kept separate from savings" icon={CircleDollarSign} mood="teal" />
    </section>
    <section className="community-lower">
      <div className="community-panel">
        <div className="community-panel-head"><div><h2>Needs attention</h2><p>Outstanding contributions stay visible until covered.</p></div><button className="community-text-action" onClick={goGroups}>See groups <ChevronRight size={13} style={{ verticalAlign: 'middle' }} /></button></div>
        <div className="community-dues">{demo.groups.filter((group) => group.overdue !== '—').slice(0, 2).map((group) =>
          <div className="community-due-row" key={group.name}><div><div className="community-due-title">{group.name}</div><div className="community-due-sub">Due {demo.today} · {group.overdue} still owed</div></div><Chip tone="alert">Overdue</Chip></div>)}</div>
      </div>
      <div className="community-panel">
        <div className="community-panel-head"><div><h2>Collection turns</h2><p>Expected shares are not proof of payment.</p></div><CalendarDays size={18} color="var(--c-blue)" /></div>
        {demo.groups.filter((group) => group.status === 'Running').slice(0, 2).map((group) => <div className="community-due-row" key={group.name}><div><div className="community-due-title">{group.name} · {group.nextSlot}</div><div className="community-due-sub">{group.nextDate} · expected share {group.expectedShare}</div></div><span style={{ color: 'var(--c-muted)', fontSize: 10, whiteSpace: 'nowrap' }}>{group.recipients} recipient{group.recipients === 1 ? '' : 's'}</span></div>)}
        <div className="community-payout-callout" style={{ marginTop: 12 }}><small>Payouts still pending</small><strong>{demo.pendingPayouts}</strong><span>Not counted as paid out until actually paid.</span></div>
      </div>
    </section>
  </>;
}

function Groups({ onSelect }: { onSelect: (group: GroupRecord, mode: 'open' | 'edit') => void }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('current');
  const groups = useMemo(() => demo.groups.filter((group) =>
    group.name.toLowerCase().includes(search.toLowerCase()) &&
    (filter === 'current' ? true : group.status.toLowerCase() === filter),
  ), [search, filter]);
  return <>
    <div className="community-heading">
      <div><div className="community-kicker">The group book · Overview</div><h1>Groups</h1><p>Each group has its own amount, rhythm and collection turn.</p></div>
      <span className="community-count">{demo.groups.length} sample groups</span>
    </div>
    <div className="community-banner"><ShieldCheck size={16} /><span>Illustrative groups only. Running and paused statuses reflect the sample records.</span></div>
    <div className="community-toolbar">
      <label className="community-search"><Search size={16} /><input type="search" placeholder="Find a group by name" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <select className="community-select" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter groups"><option value="current">All groups</option><option value="running">Running</option><option value="paused">Paused</option></select>
      <span className="community-count">{groups.length} shown</span>
    </div>
    {groups.length ? <div className="community-group-list">{groups.map((group) => <GroupCard key={group.name} group={group} onOpen={() => onSelect(group, 'open')} onEdit={() => onSelect(group, 'edit')} />)}</div> : <div className="community-empty"><strong>No matching groups</strong>Try a different group name or status.</div>}
  </>;
}

export function CommunityFirst() {
  const [screen, setScreen] = useState<Screen>('today');
  const [modal, setModal] = useState<{ group: GroupRecord; mode: 'open' | 'edit' } | null>(null);
  const go = (next: Screen) => { setScreen(next); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return <div className="community-book">
    <div className="community-shell">
      <aside className="community-rail">
        <div className="community-brand"><span className="community-brand-mark">A</span><span><strong>AJO CENTRAL</strong><small>Savings group record book</small></span></div>
        <nav className="community-nav" aria-label="Main navigation">
          <div className="community-nav-label">Your book</div>
          <button className={screen === 'today' ? 'selected' : ''} onClick={() => go('today')}><Home size={17} />Today</button>
          <button className={screen === 'groups' ? 'selected' : ''} onClick={() => go('groups')}><LayoutGrid size={17} />Groups</button>
        </nav>
        <div className="community-rail-note"><b>AJO Savings</b><br />Signed in as Owner<br />Sample workspace</div>
      </aside>
      <main className="community-main">
        <header className="community-topline"><div className="community-crumb"><b>AJO CENTRAL</b><ChevronRight size={13} />{screen === 'today' ? 'Today' : 'Groups'}</div><div className="community-user"><span className="community-owner"><i />Owner</span></div></header>
        <div className="community-main-inner">{screen === 'today' ? <Today goGroups={() => go('groups')} /> : <Groups onSelect={(group, mode) => setModal({ group, mode })} />}</div>
      </main>
      <nav className="community-mobile-nav" aria-label="Quick navigation">
        <button className={screen === 'today' ? 'selected' : ''} onClick={() => go('today')}><Home size={17} />Today</button>
        <button className={screen === 'groups' ? 'selected' : ''} onClick={() => go('groups')}><LayoutGrid size={17} />Groups</button>
      </nav>
    </div>
    {modal && <GroupModal group={modal.group} mode={modal.mode} onClose={() => setModal(null)} />}
  </div>;
}

