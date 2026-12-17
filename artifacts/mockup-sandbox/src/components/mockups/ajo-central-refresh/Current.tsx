import { useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, Banknote, CalendarDays, ChevronRight, Clock3, Coins, FileText, HandCoins,
  Home, LayoutGrid, LogOut, MoreHorizontal, PiggyBank, Plus, Search, Settings, ShieldCheck, Users, WalletCards,
} from 'lucide-react';
import { ajoCentralDemo as demo } from '@/lib/ajo-central-demo';
import './_group.css';

type Page = 'dashboard' | 'groups';

function Status({ children, kind = 'neutral' }: { children: string; kind?: 'good' | 'warn' | 'bad' | 'neutral' }) {
  return <span className={`ajo-status ${kind}`}>{children}</span>;
}

function PageHead({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="ajo-heading-row">
      <div><h1>{title}</h1><p className="ajo-subtitle">{subtitle}</p></div>
      {action && <div className="ajo-actions">{action}</div>}
    </div>
  );
}

function SectionHead({ title, detail, action }: { title: string; detail?: string; action?: React.ReactNode }) {
  return <div className="ajo-section-head"><div><h2>{title}</h2>{detail && <p className="ajo-help">{detail}</p>}</div>{action}</div>;
}

function Stat({ label, value, foot, icon, kind = 'neutral' }: { label: string; value: string; foot: string; icon: React.ReactNode; kind?: string }) {
  return (
    <div className="ajo-card tight">
      <div className="ajo-stat">
        <div><div className="ajo-stat-label">{label}</div><div className="ajo-stat-value">{value}</div><div className="ajo-stat-foot">{foot}</div></div>
        <span className={`ajo-stat-icon ${kind}`}>{icon}</span>
      </div>
    </div>
  );
}

function Dashboard({ onGroups }: { onGroups: () => void }) {
  return <>
    <PageHead title="Good day, Business" subtitle={`What needs your attention on ${demo.today}. Figures cover only the groups you can see.`}
      action={<button className="ajo-btn"><Banknote size={17} />Record a payment</button>} />
    <div className="ajo-grid three">
      <Stat label="Expected so far" value={demo.expected} foot="Contributions due up to today" icon={<PiggyBank size={19} />} />
      <Stat label="Received" value={demo.received} foot={`${demo.coverage}% of expected covered`} icon={<Coins size={19} />} />
      <Stat label="Overdue" value={demo.overdue} foot="2 contribution dates not covered" icon={<AlertTriangle size={19} />} kind="bad" />
      <Stat label="Unused member credit" value={demo.credit} foot="Money held, not yet applied" icon={<HandCoins size={19} />} />
      <Stat label="Paid out" value={demo.paidOut} foot={`${demo.pendingPayouts} still to pay out`} icon={<WalletCards size={19} />} />
      <Stat label="Organiser fees received" value={demo.feesReceived} foot="Kept separate from savings" icon={<CalendarDays size={19} />} />
    </div>
    <div className="ajo-card tight ajo-section">
      <div className="ajo-stat-label">Coverage of expected contributions</div>
      <div className="ajo-progress" role="progressbar" aria-valuenow={demo.coverage} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${demo.coverage}%` }} /></div>
    </div>
    <div className="ajo-grid two ajo-section">
      <section className="ajo-card">
        <SectionHead title="Overdue contributions" detail="Oldest first. These stay owed until fully covered." action={<button className="ajo-btn small secondary">Payments</button>} />
        <div className="ajo-list">
          {demo.groups.slice(0, 2).map((group) => <div className="ajo-list-row" key={group.name}>
            <div className="ajo-row-main"><div className="ajo-row-title">{group.name}</div><div className="ajo-row-detail">Due {demo.today} · {group.overdue} still needed</div></div>
            <Status kind="bad">Overdue</Status>
          </div>)}
        </div>
      </section>
      <section className="ajo-card">
        <SectionHead title="Collections in the next 7 days" detail="Including any still unpaid from earlier dates." action={<button className="ajo-btn small secondary">Payouts</button>} />
        {demo.groups.slice(0, 2).map((group) => <div className="ajo-list-row" key={group.name}>
          <div className="ajo-row-main"><div className="ajo-row-title">{group.name} · {group.nextSlot}</div><div className="ajo-row-detail">{group.nextDate} · expected share {group.expectedShare}{group.recipients > 1 ? ' each' : ''}</div></div>
          <Status kind="warn">Waiting to collect</Status>
        </div>)}
      </section>
    </div>
    <section className="ajo-card ajo-section">
      <SectionHead title="Also needs a look" />
      <div className="ajo-list">
        <div className="ajo-list-row"><div><div className="ajo-row-title">Due today</div><div className="ajo-row-detail">Contribution dates falling today</div></div><Status kind="warn">2 due</Status></div>
        <div className="ajo-list-row"><div><div className="ajo-row-title">Organiser fees overdue</div><div className="ajo-row-detail">Separate from contributions</div></div><Status>All clear</Status></div>
        <button className="ajo-list-row ajo-link-row" onClick={onGroups}><div><div className="ajo-row-title">Groups not running</div><div className="ajo-row-detail">Draft groups need a first cycle; paused groups need owner review to resume</div></div><Status kind="warn">1 paused</Status></button>
      </div>
    </section>
  </>;
}

function Groups({ onOpen }: { onOpen: (page: Page) => void }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('current');
  const groups = useMemo(() => demo.groups.filter((group) =>
    group.name.toLowerCase().includes(search.toLowerCase()) &&
    (filter === 'all' || filter === 'current' || group.status.toLowerCase() === filter),
  ), [search, filter]);
  return <>
    <PageHead title="Groups" subtitle="Each savings group keeps its own members, dates and money rules."
      action={<button className="ajo-btn"><Plus size={17} />New group</button>} />
    <div className="ajo-toolbar">
      <label className="ajo-search-wrap"><Search size={18} /><input className="ajo-search" type="search" placeholder="Search groups by name" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <select className="ajo-search ajo-filter" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Show groups">
        <option value="current">Current groups</option><option value="running">Running</option><option value="paused">Paused</option><option value="all">All groups</option>
      </select>
    </div>
    {groups.length === 0 ? <div className="ajo-card"><div className="ajo-empty">No groups match. Try another search or filter.</div></div> : (
      <div className="ajo-table-wrap">
        <table className="ajo-table">
          <thead><tr><th>Group</th><th>Contribution</th><th>Dates</th><th>Members</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{groups.map((group) => <tr key={group.name}>
            <td><button className="ajo-table-link" onClick={() => onOpen('groups')}>{group.name}</button></td>
            <td className="money">{group.amount}</td><td>{group.schedule}</td><td>{group.members}</td>
            <td><Status kind={group.status === 'Running' ? 'good' : 'warn'}>{group.status}</Status></td>
            <td><div className="ajo-actions" style={{ flexWrap: 'nowrap' }}><button className="ajo-btn small secondary">Open</button><button className="ajo-btn small soft">Edit</button></div></td>
          </tr>)}</tbody>
        </table>
      </div>
    )}
  </>;
}

export function Current() {
  const [page, setPage] = useState<Page>('dashboard');
  const [moreOpen, setMoreOpen] = useState(false);
  const pageName = page === 'dashboard' ? 'Today' : 'Groups';
  const nav = [
    { label: 'Today', icon: Home, onClick: () => setPage('dashboard'), active: page === 'dashboard' },
    { label: 'Payments', icon: Banknote, onClick: () => setPage('dashboard') },
    { label: 'Members', icon: Users, onClick: () => setPage('groups') },
    { label: 'Payouts', icon: WalletCards, onClick: () => setPage('dashboard') },
  ];
  return (
    <div className="ajo-app">
      <div className="ajo-layout">
        <aside className="ajo-sidebar">
          <div className="ajo-brand"><span className="ajo-brand-mark">A</span><span><span className="ajo-brand-name">AJO CENTRAL</span><span className="ajo-brand-tag">Savings group book</span></span></div>
          <nav className="ajo-nav" aria-label="Every day"><div className="ajo-nav-label">Every day</div>
            <button className={page === 'dashboard' ? 'active' : ''} onClick={() => setPage('dashboard')}><Home size={18} />Today</button>
            <button><Banknote size={18} />Payments</button><button><WalletCards size={18} />Payouts</button><button><CalendarDays size={18} />Collection calendar</button>
          </nav>
          <nav className="ajo-nav" aria-label="Groups and people"><div className="ajo-nav-label">Groups and people</div>
            <button className={page === 'groups' ? 'active' : ''} onClick={() => setPage('groups')}><LayoutGrid size={18} />Groups</button>
            <button><Users size={18} />Members</button><button><Clock3 size={18} />Contribution history</button>
          </nav>
          <nav className="ajo-nav" aria-label="Records and access"><div className="ajo-nav-label">Records and access</div>
            <button><FileText size={18} />Reports</button><button><Activity size={18} />Activity</button><button><ShieldCheck size={18} />Administrators</button><button><Settings size={18} />Settings</button>
          </nav>
          <div className="ajo-preview-note"><b>AJO Savings</b><br />Signed in as Owner<br />Owner access</div>
        </aside>
        <main className="ajo-main">
          <header className="ajo-topbar"><div className="ajo-breadcrumb">AJO CENTRAL <ChevronRight size={13} /> {pageName}</div>
            <div className="ajo-top-actions"><span className="ajo-role">Owner</span><button className="ajo-btn secondary small"><LogOut size={16} />Sign out</button></div>
          </header>
          <div className="ajo-preview-banner"><CalendarDays size={16} /><span>Sample figures for design review only. No live savings records are shown.</span></div>
          <div className="ajo-content">{page === 'dashboard' ? <Dashboard onGroups={() => setPage('groups')} /> : <Groups onOpen={setPage} />}</div>
        </main>
        <nav className="ajo-mobile-nav" aria-label="Quick navigation">
          {nav.map((item) => <button key={item.label} className={item.active ? 'active' : ''} onClick={item.onClick}><item.icon /><span>{item.label}</span></button>)}
          <button onClick={() => setMoreOpen(true)}><MoreHorizontal /><span>More</span></button>
        </nav>
      </div>
      {moreOpen && <div className="ajo-dialog-backdrop" onClick={() => setMoreOpen(false)}><section className="ajo-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="ajo-section-head"><h2>All pages</h2><button className="ajo-icon-btn" onClick={() => setMoreOpen(false)}>×</button></div>
        <div className="ajo-index-list"><button className="ajo-btn secondary" onClick={() => { setPage('groups'); setMoreOpen(false); }}>Groups</button><button className="ajo-btn secondary" onClick={() => { setPage('dashboard'); setMoreOpen(false); }}>Today</button></div>
      </section></div>}
    </div>
  );
}
