import { useMemo, useState } from 'react';
import {
  ArrowDownLeft, ArrowRight, BookOpen, CalendarDays, CheckCircle2, ChevronRight,
  CircleDollarSign, Clock3, Coins, HandCoins, Home, LayoutGrid, ReceiptText,
  Search, ShieldCheck, Users, Wallet,
} from 'lucide-react';
import { ajoCentralDemo as demo } from '@/lib/ajo-central-demo';
import './_group.css';

type Page = 'today' | 'groups';
type Group = (typeof demo.groups)[number];
type DialogState = { mode: 'open' | 'edit'; group: Group } | null;

function StatusPill({ status }: { status: string }) {
  const tone = status === 'Running' ? 'good' : 'paused';
  return <span className={`cl-pill ${tone}`}>{status}</span>;
}

function LedgerEntry({ number, title, value, help, icon: Icon, tone = '' }: {
  number: string;
  title: string;
  value: string;
  help: string;
  icon: typeof Coins;
  tone?: string;
}) {
  return (
    <div className={`cl-entry ${tone}`}>
      <span className="cl-entry-no">{number}</span>
      <span>
        <span className="cl-entry-title">{title}</span>
        <span className="cl-entry-help">{help}</span>
      </span>
      <span className="cl-money">{value}</span>
    </div>
  );
}

function Dashboard({ onGroups }: { onGroups: () => void }) {
  return (
    <>
      <div className="cl-heading">
        <div>
          <div className="cl-kicker">Owner’s daily book</div>
          <h1>Today, at a glance</h1>
          <p>A clear view of what is due, received and still to be settled.</p>
        </div>
        <div className="cl-date">{demo.today}</div>
      </div>
      <div className="cl-section-label">Daily money record <BookOpen size={15} /></div>
      <section className="cl-book" aria-label="Daily money measures">
        <div className="cl-book-head">
          <div>
            <h2 className="cl-book-title">Contribution position</h2>
            <p className="cl-book-note">All figures are illustrative · groups visible to the owner</p>
          </div>
          <div className="cl-coverage"><strong>{demo.coverage}%</strong><span>received / expected</span></div>
        </div>
        <div className="cl-bar" role="progressbar" aria-label="Received compared with expected" aria-valuenow={demo.coverage} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${demo.coverage}%` }} />
        </div>
        <div className="cl-ledger">
          <LedgerEntry number="01" title="Expected contributions" value={demo.expected} help="Due up to today · not cash received" icon={CircleDollarSign} />
          <LedgerEntry number="02" title="Actual receipts" value={demo.received} help="Payments recorded as received" icon={ArrowDownLeft} tone="received" />
          <LedgerEntry number="03" title="Overdue contributions" value={demo.overdue} help="Still owed against due dates" icon={Clock3} tone="overdue" />
          <LedgerEntry number="04" title="Unused member credit" value={demo.credit} help="Held separately · not applied" icon={HandCoins} />
          <LedgerEntry number="05" title="Payouts paid / pending" value={`${demo.paidOut} / ${demo.pendingPayouts}`} help="Already paid / still pending" icon={Wallet} tone="paid" />
          <LedgerEntry number="06" title="Organiser fees received" value={demo.feesReceived} help="Fees received · separate from savings" icon={ReceiptText} />
        </div>
        <div className="cl-separation"><ShieldCheck size={16} /><span><strong>Keep the lines separate.</strong> Expected contributions are not available cash. Payouts marked pending have not yet been paid.</span></div>
      </section>
      <div className="cl-lower">
        <section className="cl-panel">
          <div className="cl-panel-title"><h2>Collection turns coming up</h2><CalendarDays size={18} color="#1556c8" /></div>
          <p className="cl-panel-caption">The next scheduled turn is not a confirmation that its expected share has been collected.</p>
          {demo.groups.filter((group) => group.status === 'Running').map((group) => (
            <div className="cl-list-item" key={group.name}>
              <div className="cl-list-main"><strong>{group.name} · {group.nextSlot}</strong><span>{group.nextDate} · expected share {group.expectedShare}{group.recipients > 1 ? ' each' : ''}</span></div>
              <span className="cl-pill">Upcoming</span>
            </div>
          ))}
        </section>
        <section className="cl-panel">
          <div className="cl-panel-title"><h2>Group book</h2><Users size={18} color="#1556c8" /></div>
          <p className="cl-panel-caption">A quick status check before you review each group.</p>
          {demo.groups.map((group) => (
            <div className="cl-list-item" key={group.name}>
              <div className="cl-list-main"><strong>{group.name}</strong><span>{group.members} members · {group.amount} · {group.schedule.toLowerCase()}</span></div>
              <StatusPill status={group.status} />
            </div>
          ))}
          <button className="cl-button secondary small" style={{ marginTop: 13 }} onClick={onGroups}>Open groups <ArrowRight size={15} /></button>
        </section>
      </div>
    </>
  );
}

function GroupCards({ groups, onOpen, onEdit }: {
  groups: readonly Group[];
  onOpen: (group: Group) => void;
  onEdit: (group: Group) => void;
}) {
  if (groups.length === 0) {
    return <div className="cl-empty">No groups match this view. Try a different search or status.</div>;
  }
  return (
    <div className="cl-group-list">
      {groups.map((group, index) => (
        <article className="cl-group" key={group.name}>
          <div className="cl-group-name">
            <strong><span style={{ color: '#8394aa', font: '11px DM Mono, monospace', marginRight: 8 }}>0{index + 1}</span>{group.name}</strong>
            <StatusPill status={group.status} />
          </div>
          <div className="cl-group-field"><small>Contribution</small><strong>{group.amount}</strong></div>
          <div className="cl-group-field schedule"><small>Schedule</small><strong>{group.schedule}</strong></div>
          <div className="cl-group-field members"><small>Members</small><strong>{group.members}</strong></div>
          <div className="cl-group-actions">
            <button className="cl-button secondary small" onClick={() => onOpen(group)}>Open <ChevronRight size={14} /></button>
            <button className="cl-button small" onClick={() => onEdit(group)}>Edit</button>
          </div>
        </article>
      ))}
    </div>
  );
}

function GroupsPage({ onDialog }: { onDialog: (mode: 'open' | 'edit', group: Group) => void }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('current');
  const groups = useMemo(() => demo.groups.filter((group) => {
    const matchesQuery = group.name.toLowerCase().includes(query.trim().toLowerCase());
    const matchesFilter = filter === 'all' || filter === 'current' || group.status.toLowerCase() === filter;
    return matchesQuery && matchesFilter;
  }), [query, filter]);

  return (
    <>
      <div className="cl-heading">
        <div>
          <div className="cl-kicker">Groups and people</div>
          <h1>The group register</h1>
          <p>Each group keeps its own contribution amount, schedule and running status.</p>
        </div>
        <div className="cl-date">{demo.groups.length} sample groups</div>
      </div>
      <div className="cl-sample"><ShieldCheck size={16} /><span>Illustrative sample figures only. No live savings records are shown.</span></div>
      <div className="cl-section-label">Group register <LayoutGrid size={15} /></div>
      <div className="cl-groups-tools">
        <label style={{ flex: 1, minWidth: 0, position: 'relative' }}>
          <Search size={17} style={{ position: 'absolute', left: 12, top: 13, color: '#71819a' }} />
          <input className="cl-search" aria-label="Search groups by name" placeholder="Search group name" value={query} onChange={(event) => setQuery(event.target.value)} style={{ paddingLeft: 38 }} />
        </label>
        <select className="cl-filter" aria-label="Filter groups by status" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="current">Current groups</option>
          <option value="running">Running</option>
          <option value="paused">Paused</option>
          <option value="all">All groups</option>
        </select>
      </div>
      <GroupCards groups={groups} onOpen={(group) => onDialog('open', group)} onEdit={(group) => onDialog('edit', group)} />
      <p style={{ margin: '14px 2px', color: '#71819a', fontSize: 11, lineHeight: 1.5 }}>“Paused” groups are not currently running. Status does not change the sample amounts shown.</p>
    </>
  );
}

function GroupDialog({ dialog, onClose }: { dialog: DialogState; onClose: () => void }) {
  if (!dialog) return null;
  const { group, mode } = dialog;
  const isEdit = mode === 'edit';
  return (
    <div className="cl-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="cl-modal" role="dialog" aria-modal="true" aria-labelledby="cl-dialog-title">
        <div className="cl-modal-top">
          <div><div className="cl-kicker">{isEdit ? 'Edit preview' : 'Group record'}</div><h2 id="cl-dialog-title">{group.name}</h2></div>
          <button className="cl-close" aria-label="Close dialog" onClick={onClose}>×</button>
        </div>
        {isEdit ? (
          <>
            <p style={{ color: '#64758d', fontSize: 13, lineHeight: 1.5 }}>These example fields are shown for design review. Sample changes are not saved.</p>
            <label className="cl-edit-label">Group name<input className="cl-edit-input" value={group.name} readOnly /></label>
            <label className="cl-edit-label">Contribution amount<input className="cl-edit-input" value={group.amount} readOnly /></label>
            <label className="cl-edit-label">Schedule<input className="cl-edit-input" value={group.schedule} readOnly /></label>
            <label className="cl-edit-label">Group status<input className="cl-edit-input" value={group.status} readOnly /></label>
            <div className="cl-modal-note">This is an illustrative prototype. Editing and saving group records are not enabled.</div>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><StatusPill status={group.status} /><span style={{ color: '#71819a', fontSize: 12 }}>Sample record</span></div>
            <div className="cl-detail-grid">
              <div className="cl-detail"><span>Contribution</span><strong>{group.amount}</strong></div>
              <div className="cl-detail"><span>Schedule</span><strong>{group.schedule}</strong></div>
              <div className="cl-detail"><span>Members</span><strong>{group.members}</strong></div>
              <div className="cl-detail"><span>Next scheduled turn</span><strong>{group.nextDate}</strong></div>
              <div className="cl-detail"><span>Expected share</span><strong>{group.expectedShare}</strong></div>
              <div className="cl-detail"><span>Actual receipts</span><strong>{group.received}</strong></div>
            </div>
            <div className="cl-modal-note">Expected share and actual receipts are different records. The expected amount is not presented as cash already available.</div>
          </>
        )}
        <div className="cl-modal-actions"><button className="cl-button secondary" onClick={onClose}>Close</button></div>
      </section>
    </div>
  );
}

export function CooperativeLedger() {
  const [page, setPage] = useState<Page>('today');
  const [dialog, setDialog] = useState<DialogState>(null);
  const showGroupDialog = (mode: 'open' | 'edit', group: Group) => setDialog({ mode, group });

  return (
    <div className="cl-root">
      <div className="cl-layout">
        <aside className="cl-rail">
          <div className="cl-brand">
            <div className="cl-mark">A</div>
            <div><span className="cl-brand-name">AJO CENTRAL</span><span className="cl-brand-sub">Savings group book</span></div>
          </div>
          <nav className="cl-nav" aria-label="Main navigation">
            <div className="cl-nav-label">Your book</div>
            <button className={page === 'today' ? 'active' : ''} onClick={() => setPage('today')}><Home size={18} />Today</button>
            <button className={page === 'groups' ? 'active' : ''} onClick={() => setPage('groups')}><Users size={18} />Groups</button>
          </nav>
          <div className="cl-rail-note"><strong>Owner’s copy</strong><br />Figures marked illustrative.<br />Sample book · no live records</div>
        </aside>
        <main className="cl-main">
          <header className="cl-topbar">
            <div className="cl-crumb"><span>AJO CENTRAL</span><ChevronRight size={13} /><span>{page === 'today' ? 'Today' : 'Groups'}</span></div>
            <div className="cl-owner"><span className="cl-owner-mark"><ShieldCheck size={16} /></span>Owner</div>
          </header>
          <div className="cl-content">
            <div className="cl-sample"><CheckCircle2 size={16} /><span>Illustrative figures for review · no live savings records</span></div>
            {page === 'today' ? <Dashboard onGroups={() => setPage('groups')} /> : <GroupsPage onDialog={showGroupDialog} />}
          </div>
        </main>
        <nav className="cl-bottom" aria-label="Quick navigation">
          <button className={page === 'today' ? 'active' : ''} onClick={() => setPage('today')}><Home size={19} />Today</button>
          <button className={page === 'groups' ? 'active' : ''} onClick={() => setPage('groups')}><Users size={19} />Groups</button>
        </nav>
      </div>
      <GroupDialog dialog={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}
