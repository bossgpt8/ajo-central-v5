
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Users, Wallet, CalendarDays, ClipboardList, Settings, Plus, Search, ShieldCheck,
  Bell, ChevronRight, Menu, X, CircleDollarSign, Clock3, CheckCircle2, LogOut, MessageCircle, Copy,
  RefreshCw, ArrowDownCircle, ArrowUpCircle, AlertCircle, LockKeyhole
} from "lucide-react";
import { HomeScreen, PaymentsScreen, MoreScreen, ManageScreen, ChangePassword } from "./Simple";
import { api, readToken, API_BASE, type User, type Group, type Payment, type Payout, type Member, naira, koboToNaira, dateLabel } from "./api";

type Page = "Home" | "Payments" | "More" | "Manage" | "Dashboard" | "Ajo Groups" | "Group Members" | "Members" | "Contributions" | "Payouts" | "Collection Calendar" | "Reports" | "Reminders" | "Team & Activity" | "Settings";
const nav: { label: Page; text: string; icon: any }[] = [
  { label: "Home", text: "Home", icon: LayoutDashboard }, { label: "Payments", text: "Payments", icon: Wallet },
  { label: "Payouts", text: "Collections", icon: ArrowUpCircle }, { label: "Ajo Groups", text: "Groups", icon: Users }, { label: "More", text: "More", icon: Menu }
];
const scheduleLabel: Record<string, string> = { DAILY: "Daily", WEEKLY: "Weekly", MONTHLY: "Monthly", EVERY_N_DAYS: "Every few days", CUSTOM: "Custom dates" };
const statusLabel = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export default function App() {
  const [token, setToken] = useState(readToken());
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<Page>(() => {
    const requested = new URLSearchParams(window.location.search).get("page") as Page | null;
    const previewPages: Page[] = ["Home", "Payments", "More", "Manage", "Dashboard", "Ajo Groups", "Group Members", "Members", "Contributions", "Payouts", "Collection Calendar", "Reports", "Reminders", "Team & Activity", "Settings"];
    return requested && previewPages.includes(requested) ? requested : "Home";
  });
  const [groups, setGroups] = useState<Group[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedGroup, setSelectedGroup] = useState("");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "setup" | "forgot">(() => {
    const requested = new URLSearchParams(window.location.search).get("auth");
    return requested === "setup" || requested === "forgot" ? requested : "login";
  });
  const [newPw, setNewPw] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [showCreate, setShowCreate] = useState(() => new URLSearchParams(window.location.search).get("modal") === "create-group");
  const [groupName, setGroupName] = useState("");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState("WEEKLY");
  const [intervalDays, setIntervalDays] = useState("5");
  const [firstDueAt, setFirstDueAt] = useState("");
  const [customDates, setCustomDates] = useState("");
  const [showPayment, setShowPayment] = useState(false);
  const [paymentMember, setPaymentMember] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [showPayout, setShowPayout] = useState(false);
  const [payoutMember, setPayoutMember] = useState("");
  const [showMember, setShowMember] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [assignMemberId, setAssignMemberId] = useState("");
  const [assignNumber, setAssignNumber] = useState("1");
  const [movingMembershipId, setMovingMembershipId] = useState("");
  const [movingNumber, setMovingNumber] = useState("");
  const [membershipBusyId, setMembershipBusyId] = useState("");
  const [memberName, setMemberName] = useState("");
  const [memberPhone, setMemberPhone] = useState("");
  const [teamUsers, setTeamUsers] = useState<any[]>([]);
  const [activityRows, setActivityRows] = useState<any[]>([]);
  const [teamName, setTeamName] = useState("");
  const [teamEmail, setTeamEmail] = useState("");
  const [teamPassword, setTeamPassword] = useState("");
  const [teamRole, setTeamRole] = useState("STAFF");
  const [reportGroup, setReportGroup] = useState("ALL");
  const [reportFrom, setReportFrom] = useState("");
  const [reportTo, setReportTo] = useState("");
  const [reportData, setReportData] = useState<any>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const [reminders, setReminders] = useState<any[]>([]);
  const [reminderGroup, setReminderGroup] = useState("ALL");
  const [reminderMember, setReminderMember] = useState("");
  const [reminderPhone, setReminderPhone] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [reminderWhen, setReminderWhen] = useState("");

  const currentGroup = groups.find(g => g.id === selectedGroup) || groups[0];
  const activeMemberships = currentGroup?.memberships?.filter(m => m.status === "ACTIVE") || [];
  const filteredGroups = useMemo(() => groups.filter(g => g.name.toLowerCase().includes(search.toLowerCase())), [groups, search]);

  async function loadCore() {
    const [g, m] = await Promise.all([api<Group[]>("/api/groups"), api<Member[]>("/api/members")]);
    setGroups(g); setMembers(m);
    if (!selectedGroup && g.length) setSelectedGroup(g[0].id);
    else if (selectedGroup && !g.some(x => x.id === selectedGroup)) setSelectedGroup(g[0]?.id || "");
  }
  async function loadFinancial(groupId: string) {
    if (!groupId) { setPayments([]); setPayouts([]); setSlots([]); return; }
    const [p, po, sc] = await Promise.all([
      api<Payment[]>(`/api/groups/${groupId}/contributions`),
      api<Payout[]>(`/api/groups/${groupId}/payouts`),
      api<{ slots: any[] }>(`/api/groups/${groupId}/schedule`)
    ]);
    setPayments(p); setPayouts(po); setSlots(sc.slots || []);
  }
  useEffect(() => {
    if (!token) return;
    api<{ user: User }>("/api/auth/me").then(r => setUser(r.user)).catch(() => {
      sessionStorage.removeItem("ajo_token"); setToken(""); setUser(null);
    });
  }, [token]);
  useEffect(() => {
    if (!token || !user) return;
    setError("");
    loadCore().catch(e => setError(e.message));
  }, [token, user]);
  useEffect(() => {
    if (!token || !user || page !== "Team & Activity" || !["OWNER", "ADMIN"].includes(user.role)) return;
    Promise.all([api<any[]>("/api/admin/users"), api<any[]>("/api/admin/activity?limit=150")])
      .then(([u, a]) => { setTeamUsers(u); setActivityRows(a); })
      .catch(e => setError(e.message));
  }, [token, user, page]);
  useEffect(() => {
    if (!token || !user || !selectedGroup) return;
    loadFinancial(selectedGroup).catch(e => setError(e.message));
  }, [token, user, selectedGroup]);
  useEffect(() => {
    if (!token || !user || page !== "Reminders") return;
    api<any[]>("/api/reminders").then(setReminders).catch(e => setError(e.message));
  }, [token, user, page]);

  useEffect(() => {
    if (!token || !user || page !== "Reports") return;
    setReportBusy(true);
    const params = new URLSearchParams();
    if (reportGroup !== "ALL") params.set("groupId", reportGroup);
    if (reportFrom) params.set("from", reportFrom);
    if (reportTo) params.set("to", reportTo);
    api<any>(`/api/reports?${params.toString()}`).then(setReportData).catch(e => setError(e.message)).finally(() => setReportBusy(false));
  }, [token, user, page, reportGroup, reportFrom, reportTo]);

  function exportReportCsv() {
    if (!reportData) return;
    const rows = [
      ["AJO CENTRAL FINANCIAL REPORT"],
      [`Period: ${reportData.period.from || "All dates"} to ${reportData.period.to || "Present"}`],
      [], ["GROUP SUMMARY"], ["Group", "Status", "Active members", "Contributions (NGN)", "Payouts (NGN)", "Difference (NGN)", "Contribution records", "Payout records"],
      ...reportData.groups.map((g: any) => [g.groupName, g.status, g.activeMembers, g.contributionsNaira, g.payoutsNaira, g.differenceNaira, g.contributionRecords, g.payoutRecords]),
      [], ["CONTRIBUTIONS"], ["Group", "Member", "Amount (NGN)", "Date received", "Periods covered", "Reference"],
      ...reportData.contributions.map((p: any) => [p.groupName, p.memberName, p.amountNaira, new Date(p.receivedAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos" }), p.periodsCovered, p.reference]),
      [], ["PAYOUTS"], ["Group", "Member", "Amount (NGN)", "Date paid", "Collection number"],
      ...reportData.payouts.map((p: any) => [p.groupName, p.memberName, p.amountNaira, new Date(p.paidAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos" }), p.collectionNumber])
    ];
    const csv = rows.map((row: any[]) => row.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `ajo-central-report-${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url);
  }

  function flash(message: string) { setNotice(message); window.setTimeout(() => setNotice(""), 4000); }
  async function submitAuth(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      if (authMode === "forgot") {
        await api("/api/auth/reset-owner-password", { method: "POST", body: JSON.stringify({ email: authEmail, setupCode, newPassword: newPw }) });
        setAuthMode("login"); setNewPw(""); setAuthPassword(""); flash("Your password was changed. Please sign in with the new one."); return;
      }
      const path = authMode === "setup" ? "/api/auth/setup-owner" : "/api/auth/login";
      const payload = authMode === "setup" ? { name: authName, email: authEmail, password: authPassword, setupCode } : { email: authEmail, password: authPassword };
      const result = await api<{ user: User; token: string }>(path, { method: "POST", body: JSON.stringify(payload) });
      sessionStorage.setItem("ajo_token", result.token); setToken(result.token); setUser(result.user); setAuthPassword("");
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }
  function logout() { sessionStorage.removeItem("ajo_token"); setToken(""); setUser(null); setGroups([]); setMembers([]); }
  async function createGroup(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      if (!firstDueAt) throw new Error("Choose the first collection date.");
      const body: any = { name: groupName, contributionNaira: Number(amount), scheduleType: frequency, firstDueAt: new Date(`${firstDueAt}T09:00:00`).toISOString() };
      if (frequency === "EVERY_N_DAYS") body.intervalDays = Number(intervalDays);
      if (frequency === "CUSTOM") body.customDates = customDates.split(",").map(v => new Date(`${v.trim()}T09:00:00`).toISOString()).filter(Boolean);
      const created = await api<Group>("/api/groups", { method: "POST", body: JSON.stringify(body) });
      await loadCore(); setSelectedGroup(created.id); setShowCreate(false); setGroupName(""); setAmount(""); flash("Ajo group created.");
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function addMember(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await api("/api/members", { method: "POST", body: JSON.stringify({ fullName: memberName, phone: memberPhone || null }) });
      await loadCore(); setShowMember(false); setMemberName(""); setMemberPhone(""); flash("Member added.");
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function recordContribution(e: React.FormEvent) {
    e.preventDefault(); if (!currentGroup) return;
    const membership = activeMemberships.find(m => m.id === paymentMember);
    if (!membership) { setError("Choose a member in this group."); return; }
    if (!window.confirm(`Have you checked the bank account and confirmed this payment from ${membership.member.fullName}?`)) return;
    setBusy(true); setError("");
    try {
      const result: any = await api(`/api/groups/${currentGroup.id}/contributions`, { method: "POST", body: JSON.stringify({ membershipId: paymentMember, amountNaira: paymentAmount, reference: paymentReference || undefined, note: paymentNote || undefined }) });
      await loadFinancial(currentGroup.id); setShowPayment(false); setPaymentAmount(""); setPaymentReference(""); setPaymentNote("");
      flash(`Contribution recorded. It covers ${result.allocations?.length || 1} period(s).`);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function recordPayout(e: React.FormEvent) {
    e.preventDefault(); if (!currentGroup) return;
    const membership = activeMemberships.find(m => m.id === payoutMember);
    if (!membership) { setError("Choose a member."); return; }
    if (!window.confirm(`Confirm that you have already paid ${membership.member.fullName} their Ajo collection?`)) return;
    setBusy(true); setError("");
    try {
      await api(`/api/groups/${currentGroup.id}/payouts`, { method: "POST", body: JSON.stringify({ membershipId: payoutMember }) });
      await loadFinancial(currentGroup.id); setShowPayout(false); flash("Payout marked as paid.");
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function assignMemberToGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!currentGroup) return;
    if (!assignMemberId) { setError("Choose a member to add."); return; }
    const number = Number(assignNumber);
    if (!Number.isInteger(number) || number < 1 || number > 500) { setError("Collection number must be between 1 and 500."); return; }
    setBusy(true); setError("");
    try {
      await api(`/api/groups/${currentGroup.id}/members`, {
        method: "POST",
        body: JSON.stringify({ members: [{ memberId: assignMemberId, collectionNumber: number }] })
      });
      await loadCore();
      setShowAssign(false); setAssignMemberId(""); setAssignNumber("1");
      flash("Member added to this Ajo group.");
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function moveCollectionNumber(membershipId: string) {
    if (!currentGroup) return;
    const number = Number(movingNumber);
    if (!Number.isInteger(number) || number < 1 || number > 500) { setError("Enter a collection number between 1 and 500."); return; }
    const reason = window.prompt("Optional: why are you changing this collection number?");
    if (reason === null) return;
    if (!window.confirm("Change this member's collection number? Members already paid out cannot be moved.")) return;
    setMembershipBusyId(membershipId); setError("");
    try {
      await api(`/api/groups/${currentGroup.id}/memberships/${membershipId}/collection-number`, {
        method: "PATCH",
        body: JSON.stringify({ collectionNumber: number, reason: reason.trim() || undefined })
      });
      await loadCore();
      setMovingMembershipId(""); setMovingNumber("");
      flash("Collection number updated.");
    } catch (e: any) { setError(e.message); }
    finally { setMembershipBusyId(""); }
  }
  async function reversePayment(payment: Payment) {
    const reason = window.prompt("Why are you reversing this contribution? Enter at least 5 characters.");
    if (!reason || reason.trim().length < 5) return;
    if (!window.confirm("This will reverse the payment and reopen the covered periods. Continue?")) return;
    try { await api(`/api/groups/${currentGroup.id}/contributions/${payment.id}/reverse`, { method: "POST", body: JSON.stringify({ reason }) }); await loadFinancial(currentGroup.id); flash("Contribution reversed; original record retained."); }
    catch (e: any) { setError(e.message); }
  }
  async function reversePayout(payout: Payout) {
    const reason = window.prompt("Why are you reversing this payout? Enter at least 5 characters.");
    if (!reason || reason.trim().length < 5) return;
    if (!window.confirm("This will reverse the payout record but preserve its history. Continue?")) return;
    try { await api(`/api/groups/${currentGroup.id}/payouts/${payout.id}/reverse`, { method: "POST", body: JSON.stringify({ reason }) }); await loadFinancial(currentGroup.id); flash("Payout reversed; original record retained."); }
    catch (e: any) { setError(e.message); }
  }

  async function createTeamUser(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      await api("/api/admin/users", { method: "POST", body: JSON.stringify({ name: teamName, email: teamEmail, password: teamPassword, role: teamRole }) });
      const [u, a] = await Promise.all([api<any[]>("/api/admin/users"), api<any[]>("/api/admin/activity?limit=150")]);
      setTeamUsers(u); setActivityRows(a); setTeamName(""); setTeamEmail(""); setTeamPassword(""); flash("Team account created.");
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function updateTeamUser(id: string, body: any) {
    if (!window.confirm(body.isActive === false ? "Deactivate this account? It will no longer be able to sign in." : "Save this account change?")) return;
    try {
      await api(`/api/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      const [u, a] = await Promise.all([api<any[]>("/api/admin/users"), api<any[]>("/api/admin/activity?limit=150")]);
      setTeamUsers(u); setActivityRows(a); flash("Team account updated.");
    } catch (e: any) { setError(e.message); }
  }

  if (!token || !user) return <div className="auth-screen"><form className="auth-card" onSubmit={submitAuth}>
    <div className="brand auth-brand"><div className="brand-mark">A</div><div><b>AJO CENTRAL</b><small>Simple group management</small></div></div>
    <p className="eyebrow">{authMode === "setup" ? "FIRST-TIME SETUP" : authMode === "forgot" ? "FORGOT PASSWORD" : "WELCOME BACK"}</p>
    <h1>{authMode === "setup" ? "Create the owner account" : authMode === "forgot" ? "Choose a new password" : "Sign in to your account"}</h1>
    <p className="auth-copy">{authMode === "setup" ? "Set up the main account for the person managing the Ajo groups." : "Enter your account details to continue."}</p>
    {authMode === "forgot" && <label>Setup code<input required value={setupCode} onChange={e => setSetupCode(e.target.value)} placeholder="The code from your developer"/></label>}
    {authMode === "forgot" && <label>New password<input required type="password" minLength={10} value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="At least 10 characters"/></label>}
    {authMode === "setup" && <label>Setup code<input required value={setupCode} onChange={e => setSetupCode(e.target.value)} placeholder="The code you were given"/></label>}
    {authMode === "setup" && <label>Your name<input required value={authName} onChange={e => setAuthName(e.target.value)} placeholder="Full name"/></label>}
    <label>Email address<input required type="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="name@example.com"/></label>
    {authMode !== "forgot" && <label>Password<input required type="password" minLength={10} value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="At least 10 characters"/></label>}
    {error && <div className="error-message">{error}</div>}
    <button className="primary-button full-button" disabled={busy}>{busy ? "Please wait…" : authMode === "setup" ? "Create owner account" : authMode === "forgot" ? "Reset password" : "Sign in"}</button>
    {authMode === "login" && <button type="button" className="auth-switch" onClick={() => { setAuthMode("forgot"); setError(""); }}>Forgot your password? (owner)</button>}
    <button type="button" className="auth-switch" onClick={() => { setAuthMode(authMode === "login" ? "setup" : "login"); setError(""); }}>{authMode !== "login" ? "Back to sign in" : "First time here? Set up the owner account"}</button>
    {API_BASE && <small className="api-hint">API: {API_BASE}</small>}
  </form></div>;

  const totalMembers = groups.reduce((sum, g) => sum + (g.memberships?.filter(m => m.status === "ACTIVE").length || 0), 0);
  const paidTotal = payments.filter(p => p.status === "APPROVED").reduce((s, p) => s + Number(p.amountNaira), 0);
  const payoutTotal = payouts.filter(p => p.status === "PAID").reduce((s, p) => s + Number(p.amountNaira), 0);
  const collectedCount = activeMemberships.filter(m => (m.payouts || []).some(p => p.status === "PAID")).length;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
      <div className="brand"><div className="brand-mark">A</div><div><b>AJO CENTRAL</b><small>Simple group management</small></div><button className="close-nav" onClick={() => setMobileNav(false)}><X size={20}/></button></div>
      <div className="nav-caption">MAIN MENU</div>
      <nav>{nav.map(item => <button key={item.label} onClick={() => { setPage(item.label); setMobileNav(false); setError(""); }} className={`nav-item ${page === item.label ? "selected" : ""}`}><item.icon size={19}/><span>{item.text}</span>{page === item.label && <ChevronRight size={16} className="nav-chevron"/>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">?</div><b>Need a hand?</b><p>Only record a contribution after confirming the money has entered the account.</p></div><div className="profile"><div className="avatar">{user.name.slice(0,1).toUpperCase()}</div><div><b>{user.name}</b><small>{user.role}</small></div><button className="logout-button" title="Sign out" onClick={logout}><LogOut size={16}/></button></div></div>
    </aside>
    {mobileNav && <button className="scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation"/>}
    <main className="main">
      <header className="topbar"><button className="mobile-menu" onClick={() => setMobileNav(true)}><Menu/></button><div className="breadcrumb">Pages <span>/</span> <b>{page}</b></div><div className="top-actions"><button className="icon-button" onClick={() => { loadCore().then(() => currentGroup && loadFinancial(currentGroup.id)).catch(e => setError(e.message)); }} title="Refresh"><RefreshCw size={18}/></button><div className="top-avatar">{user.name.slice(0,1).toUpperCase()}</div></div></header>
      <div className={`content page-${page.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
        {page === "Home" && <HomeScreen name={user.name} go={(p: Page) => { setPage(p); setError(""); }} />}
        {page === "Payments" && <PaymentsScreen />}
        {page === "Manage" && <ManageScreen />}
        {page === "More" && <MoreScreen go={(p: Page) => { setPage(p); setError(""); }} />}
        <section className="welcome-row"><div><p className="eyebrow">YOUR AJO OVERVIEW</p><h1>{page === "Dashboard" ? `Welcome, ${user.name.split(" ")[0]}` : page}</h1><p className="subheading">Manage your Ajo groups and contributions in one simple place.</p></div>
          <div className="welcome-actions">{page === "Ajo Groups" && <button className="primary-button" onClick={() => setShowCreate(true)}><Plus size={18}/> Create new group</button>}{page === "Group Members" && <button className="primary-button" disabled={!currentGroup} onClick={() => { setAssignMemberId(""); setAssignNumber("1"); setShowAssign(true); }}><Plus size={18}/> Add member to group</button>}{page === "Members" && <button className="primary-button" onClick={() => setShowMember(true)}><Plus size={18}/> Add member</button>}{page === "Contributions" && <button className="primary-button" disabled={!currentGroup} onClick={() => { setPaymentMember(""); setShowPayment(true); }}><Plus size={18}/> Record contribution</button>}{page === "Payouts" && <button className="primary-button" disabled={!currentGroup} onClick={() => { setPayoutMember(""); setShowPayout(true); }}><Plus size={18}/> Record payout</button>}</div>
        </section>
        {error && <div className="error-banner"><AlertCircle size={17}/>{error}<button onClick={() => setError("")}>Dismiss</button></div>}
        {notice && <div className="success-banner"><CheckCircle2 size={17}/>{notice}</div>}

        {(page === "Dashboard" || page === "Ajo Groups") && <>
          <section className="stats-grid">
            <div className="stat-card"><div className="stat-icon red"><Users size={20}/></div><span>Total groups</span><strong>{groups.length}</strong><small>All your Ajo groups</small></div>
            <div className="stat-card"><div className="stat-icon pink"><Users size={20}/></div><span>Total members</span><strong>{totalMembers}</strong><small>Across all groups</small></div>
            <div className="stat-card"><div className="stat-icon green"><CircleDollarSign size={20}/></div><span>Contributions received</span><strong>{naira(paidTotal)}</strong><small>Selected group</small></div>
            <div className="stat-card"><div className="stat-icon amber"><ArrowUpCircle size={20}/></div><span>Payouts recorded</span><strong>{naira(payoutTotal)}</strong><small>Selected group</small></div>
          </section>
          <section className="panel">
            <div className="panel-heading"><div><h2>{page === "Dashboard" ? "Your Ajo groups" : "All Ajo groups"}</h2><p>Choose a group to work with its members and records.</p></div><span className="result-count">{groups.length} groups</span></div>
            <div className="toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search for a group"/></div></div>
            <div className="group-list">{filteredGroups.map(g => <div className="group-row" key={g.id} onClick={() => setSelectedGroup(g.id)}>
              <div className="group-symbol">{g.name.slice(0,1).toUpperCase()}</div><div className="group-main"><b>{g.name}</b><small>{scheduleLabel[g.scheduleType] || g.scheduleType} · {g.memberships?.length || 0} members</small></div>
              <div className="group-amount"><b>{koboToNaira(g.contributionKobo)}</b><small>Per contribution</small></div><div className="group-date"><b>{dateLabel(g.expectedEndAt || g.firstDueAt)}</b><small>{g.expectedEndAt ? "Expected end" : "First collection"}</small></div>
              <span className={`status ${g.status.toLowerCase()}`}>{statusLabel(g.status)}</span><button className="row-arrow" onClick={e => { e.stopPropagation(); setSelectedGroup(g.id); setPage("Contributions"); }}><ChevronRight size={19}/></button>
            </div>)}{filteredGroups.length === 0 && <div className="empty"><Users size={30}/><b>No groups found</b><span>Create your first Ajo group to get started.</span></div>}</div>
          </section>
          {currentGroup && <div className="panel group-select-panel"><label>Working group<select value={currentGroup.id} onChange={e => setSelectedGroup(e.target.value)}>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label><p>All contribution and payout records below will belong to this group only.</p></div>}
        </>}
        {page === "Group Members" && <>
          <div className="panel group-select-panel">
            <label>Select Ajo group<select value={currentGroup?.id || ""} onChange={e => setSelectedGroup(e.target.value)}>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
            <p>Assign collection numbers manually. Two or more members can share the same number and collection date.</p>
          </div>
          <section className="panel">
            <div className="panel-heading"><div><h2>{currentGroup?.name || "Group members"}</h2><p>Members assigned to this Ajo group.</p></div><b>{activeMemberships.length} members</b></div>
            <div className="table-wrap"><table><thead><tr><th>Member</th><th>Phone</th><th>Collection number</th><th>Collection date</th><th>Payout status</th><th>Action</th></tr></thead>
              <tbody>{activeMemberships.slice().sort((a,b) => (a.collectionNumber ?? 9999) - (b.collectionNumber ?? 9999) || a.member.fullName.localeCompare(b.member.fullName)).map(m => {
                const locked = (m.payouts || []).some(p => p.status === "PAID");
                const slot = slots.find((s: any) => s.number === m.collectionNumber);
                const editing = movingMembershipId === m.id;
                return <tr key={m.id}>
                  <td><b>{m.member.fullName}</b></td><td>{m.member.phone || "—"}</td>
                  <td>{editing ? <input className="inline-number" type="number" min="1" max="500" value={movingNumber} onChange={e => setMovingNumber(e.target.value)} /> : m.collectionNumber ? `#${m.collectionNumber}` : "Not assigned"}</td>
                  <td>{slot ? dateLabel(slot.dueAt) : "—"}</td>
                  <td><span className={`status ${locked ? "completed" : "upcoming"}`}>{locked ? "Payout recorded · Locked" : "Not yet collected"}</span></td>
                  <td>{locked ? <span className="locked-label"><LockKeyhole size={13}/> Locked</span> : editing ? <div className="inline-actions"><button className="table-action" disabled={membershipBusyId === m.id} onClick={() => moveCollectionNumber(m.id)}>Save</button><button className="table-action muted-text" onClick={() => {setMovingMembershipId("");setMovingNumber("");}}>Cancel</button></div> : <button className="table-action" onClick={() => {setMovingMembershipId(m.id);setMovingNumber(String(m.collectionNumber || 1));}}>Change number</button>}</td>
                </tr>;
              })}</tbody></table>
              {!activeMemberships.length && <div className="empty"><Users size={28}/><b>No members in this group yet</b><span>Add existing members to start assigning collection numbers.</span></div>}
            </div>
          </section>
          <section className="panel group-select-panel"><h2 className="panel-title">How shared numbers work</h2><p>Members with the same number are scheduled for the same collection date. Each person's payout is still recorded separately. Once a payout has been recorded, that member's number is locked—even if the payout is later reversed.</p></section>
        </>}
        {page === "Members" && <section className="panel"><div className="panel-heading"><div><h2>Members</h2><p>People registered in AJO CENTRAL.</p></div><b>{members.length} members</b></div><div className="table-wrap"><table><thead><tr><th>Name</th><th>Phone</th><th>Groups</th></tr></thead><tbody>{members.map(m => <tr key={m.id}><td>{m.fullName}</td><td>{m.phone || "—"}</td><td>{(m as any).memberships?.length || 0}</td></tr>)}</tbody></table>{!members.length && <div className="empty">No members yet. Add the first member.</div>}</div></section>}
        {page === "Contributions" && <><div className="panel group-select-panel"><label>Select Ajo group<select value={currentGroup?.id || ""} onChange={e => setSelectedGroup(e.target.value)}>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label><p>Check the bank account first. Only then record the money here.</p></div><div className="stats-grid compact-stats"><div className="stat-card"><span>Received (approved)</span><strong>{naira(paidTotal)}</strong></div><div className="stat-card"><span>Payment records</span><strong>{payments.length}</strong></div><div className="stat-card"><span>Active members</span><strong>{activeMemberships.length}</strong></div><div className="stat-card"><span>Advance allocations</span><strong>{payments.filter(p => p.status === "APPROVED").reduce((s,p)=>s+(p.allocations?.length || 0),0)}</strong></div></div><section className="panel"><div className="panel-heading"><div><h2>Contribution history</h2><p>Payments and the periods each payment covers.</p></div><button className="primary-button small-button" onClick={() => setShowPayment(true)}><Plus size={16}/> Record payment</button></div><div className="table-wrap"><table><thead><tr><th>Member</th><th>Amount received</th><th>Date received</th><th>Periods covered</th><th>Status</th><th></th></tr></thead><tbody>{payments.map(p => <tr key={p.id}><td>{p.allocations?.[0]?.membership?.member?.fullName || "Member"}</td><td><b>{naira(p.amountNaira)}</b></td><td>{dateLabel(p.receivedAt)}</td><td>{p.allocations?.length || 0}</td><td><span className={`status ${p.status.toLowerCase()}`}>{statusLabel(p.status)}</span></td><td>{p.status === "APPROVED" && user.role !== "STAFF" && user.role !== "VIEWER" && <button className="table-action danger-text" onClick={() => reversePayment(p)}>Reverse</button>}</td></tr>)}</tbody></table>{!payments.length && <div className="empty"><Wallet size={28}/>No contributions recorded for this group yet.</div>}</div></section></>}
        {page === "Payouts" && <><div className="panel group-select-panel"><label>Select Ajo group<select value={currentGroup?.id || ""} onChange={e => setSelectedGroup(e.target.value)}>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label><p>Mark a payout only after the member has received the money.</p></div><section className="panel"><div className="panel-heading"><div><h2>Payout records</h2><p>Each member's payout is tracked separately, even when numbers are shared.</p></div></div><div className="table-wrap"><table><thead><tr><th>Member</th><th>Collection number</th><th>Collection date</th><th>Amount paid</th><th>Status</th><th></th></tr></thead><tbody>{payouts.map(p => <tr key={p.id}><td>{p.membership?.member?.fullName}</td><td>{p.collectionSlot?.number}</td><td>{dateLabel(p.collectionSlot?.dueAt)}</td><td>{naira(p.amountNaira)}</td><td><span className={`status ${p.status.toLowerCase()}`}>{statusLabel(p.status)}</span></td><td>{p.status === "PAID" && user.role !== "STAFF" && user.role !== "VIEWER" && <button className="table-action danger-text" onClick={() => reversePayout(p)}>Reverse</button>}</td></tr>)}</tbody></table>{!payouts.length && <div className="empty"><ArrowUpCircle size={28}/>No payouts recorded yet.</div>}</div></section><section className="panel payout-ready"><h2>Members ready for payout</h2><p>Choose a member after confirming the payout has actually been made.</p>{activeMemberships.filter(m => m.collectionNumber && !(m.payouts || []).length && !payouts.some(p => p.membership?.member?.id === m.memberId && p.status === "PAID")).map(m => <div className="ready-row" key={m.id}><div><b>{m.member.fullName}</b><small>Collection number {m.collectionNumber}</small></div><button className="secondary-button" onClick={() => { setPayoutMember(m.id); setShowPayout(true); }}>Mark paid</button></div>)}</section></>}
        {page === "Collection Calendar" && <><div className="panel group-select-panel"><label>Select Ajo group<select value={currentGroup?.id || ""} onChange={e => setSelectedGroup(e.target.value)}>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label><p>Members can share a collection number and date.</p></div><section className="panel"><div className="panel-heading"><div><h2>Collection schedule</h2><p>{currentGroup?.name || "Choose a group"}</p></div></div>{slots.map(slot => <div className="calendar-slot" key={slot.id}><div className="slot-number">{slot.number}</div><div className="slot-detail"><b>{dateLabel(slot.dueAt)}</b>{slot.members.map((m: any) => <div className="slot-member" key={m.membershipId}><span>{m.name}</span><span className={`status ${m.collected ? "completed" : "upcoming"}`}>{m.collected ? "Collected" : "Not yet paid"}</span></div>)}</div></div>)}{!slots.length && <div className="empty">No collection numbers have been assigned to this group yet.</div>}</section></>}
        {page === "Reports" && <>
          <section className="panel report-filters"><div className="panel-heading"><div><h2>Financial reports</h2><p>View approved contributions and completed payouts across your Ajo groups.</p></div><button className="primary-button small-button" onClick={exportReportCsv} disabled={!reportData}>Download CSV</button></div>
            <div className="team-form"><label>Ajo group<select value={reportGroup} onChange={e => setReportGroup(e.target.value)}><option value="ALL">All Ajo groups</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label><label>From date<input type="date" value={reportFrom} onChange={e => setReportFrom(e.target.value)} /></label><label>To date<input type="date" value={reportTo} onChange={e => setReportTo(e.target.value)} /></label><button className="secondary-button" onClick={() => {setReportFrom("");setReportTo("");setReportGroup("ALL");}}>Clear filters</button></div>
          </section>
          {reportBusy && <section className="panel"><p>Preparing your report…</p></section>}
          {reportData && <>
            <div className="report-grid"><div><small>Contributions received</small><strong>{naira(Number(reportData.totals.contributionsNaira))}</strong><small>{reportData.totals.contributionRecords} approved records</small></div><div><small>Payouts recorded</small><strong>{naira(Number(reportData.totals.payoutsNaira))}</strong><small>{reportData.totals.payoutRecords} completed records</small></div><div><small>Difference</small><strong>{naira(Number(reportData.totals.differenceNaira))}</strong><small>Received minus paid out</small></div><div><small>Groups included</small><strong>{reportData.groups.length}</strong><small>{reportData.groups.reduce((n: number,g: any)=>n+g.activeMembers,0)} active memberships</small></div></div>
            <section className="panel"><div className="panel-heading"><div><h2>Group-by-group summary</h2><p>Totals use transaction dates within your selected range.</p></div></div><div className="table-wrap"><table><thead><tr><th>Group</th><th>Members</th><th>Contributions</th><th>Payouts</th><th>Difference</th></tr></thead><tbody>{reportData.groups.map((g: any)=><tr key={g.groupId}><td><b>{g.groupName}</b><small className="table-subtext">{statusLabel(g.status)}</small></td><td>{g.activeMembers}</td><td>{naira(Number(g.contributionsNaira))}</td><td>{naira(Number(g.payoutsNaira))}</td><td><b>{naira(Number(g.differenceNaira))}</b></td></tr>)}</tbody></table>{!reportData.groups.length && <div className="empty">No Ajo groups found.</div>}</div></section>
            <section className="panel"><div className="panel-heading"><div><h2>Contribution records</h2><p>Approved money received, including advance payments.</p></div><b>{reportData.contributions.length} records</b></div><div className="table-wrap"><table><thead><tr><th>Group</th><th>Member</th><th>Amount</th><th>Date received</th><th>Periods covered</th></tr></thead><tbody>{reportData.contributions.map((p: any)=><tr key={p.id}><td>{p.groupName}</td><td>{p.memberName}</td><td><b>{naira(Number(p.amountNaira))}</b></td><td>{dateLabel(p.receivedAt)}</td><td>{p.periodsCovered}</td></tr>)}</tbody></table>{!reportData.contributions.length && <div className="empty">No approved contributions in this period.</div>}</div></section>
            <section className="panel"><div className="panel-heading"><div><h2>Payout records</h2><p>Completed payouts, with each member listed separately.</p></div><b>{reportData.payouts.length} records</b></div><div className="table-wrap"><table><thead><tr><th>Group</th><th>Member</th><th>Collection no.</th><th>Amount</th><th>Date paid</th></tr></thead><tbody>{reportData.payouts.map((p: any)=><tr key={p.id}><td>{p.groupName}</td><td>{p.memberName}</td><td>#{p.collectionNumber}</td><td><b>{naira(Number(p.amountNaira))}</b></td><td>{dateLabel(p.paidAt)}</td></tr>)}</tbody></table>{!reportData.payouts.length && <div className="empty">No completed payouts in this period.</div>}</div></section>
            <p className="report-note">This report includes approved contributions and payouts marked as paid. Reversed transactions are excluded. The difference is not a bank balance, profit figure or audited statement; outstanding future contributions are not calculated here.</p>
          </>}
        </>}
        {page === "Reminders" && <><section className="panel"><div className="panel-heading"><div><h2>WhatsApp reminders</h2><p>Prepare a message, copy it or open WhatsApp. You must send it yourself.</p></div></div><form className="team-form" onSubmit={async e => { e.preventDefault(); setBusy(true); try { const row = await api<any>("/api/reminders", { method: "POST", body: JSON.stringify({ groupId: reminderGroup === "ALL" ? undefined : reminderGroup, memberName: reminderMember, phone: reminderPhone || undefined, message: reminderMessage, scheduledAt: reminderWhen ? new Date(reminderWhen).toISOString() : undefined }) }); setReminders([row, ...reminders]); setReminderMember(""); setReminderPhone(""); setReminderMessage(""); setReminderWhen(""); flash("Reminder saved."); } catch (e:any) { setError(e.message); } finally { setBusy(false); } }}><label>Ajo group<select value={reminderGroup} onChange={e=>setReminderGroup(e.target.value)}><option value="ALL">General / no group</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label><label>Member name<input required value={reminderMember} onChange={e=>setReminderMember(e.target.value)} placeholder="Member's name"/></label><label>WhatsApp number<input value={reminderPhone} onChange={e=>setReminderPhone(e.target.value)} placeholder="e.g. 2348012345678"/></label><label>Reminder message<textarea required rows={4} value={reminderMessage} onChange={e=>setReminderMessage(e.target.value)} placeholder="Hello, this is a friendly reminder about your Ajo contribution…"/></label><label>Reminder date/time (optional)<input type="datetime-local" value={reminderWhen} onChange={e=>setReminderWhen(e.target.value)}/></label><button className="primary-button" disabled={busy}><Plus size={16}/> Save reminder</button></form></section><section className="panel"><div className="panel-heading"><div><h2>Reminder history</h2><p>Prepared reminders and their manually updated status.</p></div><b>{reminders.length} records</b></div><div className="activity-list">{reminders.map(r=><div className="activity-row" key={r.id}><div className="activity-dot"/><div className="activity-copy"><b>{r.memberName} · {r.status}</b><small>{r.message}</small><small>{r.phone || "No phone number saved"} · {r.createdBy?.name || ""}</small><div className="inline-actions"><button className="table-action" onClick={()=>{navigator.clipboard?.writeText(r.message); flash("Message copied.");}}><Copy size={14}/> Copy</button>{r.phone && <button className="table-action" onClick={()=>window.open(`https://wa.me/${r.phone.replace(/\D/g,"")}?text=${encodeURIComponent(r.message)}`,"_blank")}><MessageCircle size={14}/> Open WhatsApp</button>}{r.status === "DRAFT" && <button className="table-action" onClick={async()=>{try{const updated=await api<any>(`/api/reminders/${r.id}/status`,{method:"PATCH",body:JSON.stringify({status:"SENT"})});setReminders(reminders.map(x=>x.id===r.id?updated:x));}catch(e:any){setError(e.message);}}}>Mark sent</button>}</div></div><time>{dateLabel(r.createdAt)}</time></div>)}{!reminders.length && <div className="empty">No reminders yet. Prepare the first message above.</div>}</div><p className="report-note">A saved reminder is not automatically delivered. “Mark sent” is your record that you sent it outside the app. Scheduled reminders are stored for reference; automatic sending is not enabled.</p></section></>}
        {page === "Team & Activity" && <>
          {!(["OWNER", "ADMIN"].includes(user.role)) ? <section className="panel"><h2>Access restricted</h2><p>Only the owner and administrators can manage team accounts and view the activity history.</p></section> : <>
            <section className="panel team-panel">
              <div className="panel-heading"><div><h2>Team accounts</h2><p>Create accounts for people helping to manage Ajo records.</p></div><b>{teamUsers.length} accounts</b></div>
              <form className="team-form" onSubmit={createTeamUser}>
                <label>Full name<input required minLength={2} value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="Staff member's name"/></label>
                <label>Email address<input required type="email" value={teamEmail} onChange={e => setTeamEmail(e.target.value)} placeholder="name@example.com"/></label>
                <label>Temporary password<input required type="password" minLength={10} value={teamPassword} onChange={e => setTeamPassword(e.target.value)} placeholder="At least 10 characters"/></label>
                <label>Access level<select value={teamRole} onChange={e => setTeamRole(e.target.value)}><option value="STAFF">Staff — day-to-day records</option><option value="VIEWER">Viewer — read only</option>{user.role === "OWNER" && <option value="ADMIN">Administrator — manage operations</option>}</select></label>
                <button className="primary-button" disabled={busy}><Plus size={16}/> Create account</button>
              </form>
              <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>{teamUsers.map(t => <tr key={t.id}><td><b>{t.name}</b>{t.id === user.id ? " (you)" : ""}</td><td>{t.email}</td><td>{t.role}</td><td><span className={`status ${t.isActive ? "active" : "paused"}`}>{t.isActive ? "Active" : "Inactive"}</span></td><td>{t.role !== "OWNER" && t.id !== user.id && <button className="table-action danger-text" onClick={() => updateTeamUser(t.id, { isActive: !t.isActive })}>{t.isActive ? "Deactivate" : "Reactivate"}</button>}</td></tr>)}</tbody></table></div>
              <p className="report-note">Only the owner can create administrators or change roles. Administrators can create staff and viewer accounts. The owner account cannot be deactivated here.</p>
            </section>
            <section className="panel team-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>See who changed records and when.</p></div><b>{activityRows.length} entries</b></div>
              <div className="activity-list">{activityRows.map(a => <div className="activity-row" key={a.id}><div className="activity-dot"/><div className="activity-copy"><b>{a.summary}</b><small>{a.actor?.name || "Unknown user"} · {a.actor?.role || ""}{a.group?.name ? ` · ${a.group.name}` : ""}</small>{a.reason && <small>Reason: {a.reason}</small>}</div><time>{new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" }).format(new Date(a.createdAt))}</time></div>)}{!activityRows.length && <div className="empty">No activity has been recorded yet.</div>}</div>
            </section>
          </>}
        </>}
        {page === "Settings" && <section className="panel"><h2>Account settings</h2><p>Signed in as <b>{user.name}</b> ({user.email}).</p><p>Role: {user.role === "OWNER" ? "Owner" : user.role === "ADMIN" ? "Administrator" : user.role === "STAFF" ? "Helper" : "View only"}</p><button className="big-btn light" onClick={logout}>Sign out</button></section>}
        {page === "Settings" && <ChangePassword onToken={t => { sessionStorage.setItem("ajo_token", t); setToken(t); }} />}
      </div>
    </main>
    <nav className="bottom-nav" aria-label="Main">{nav.map(item => <button key={item.label} onClick={() => { setPage(item.label); setError(""); }} className={page === item.label ? "selected" : ""}><item.icon size={26}/><span>{item.text}</span></button>)}</nav>

    {showCreate && <div className="modal-backdrop"><form className="modal" onSubmit={createGroup}><div className="modal-heading"><div><p className="eyebrow">NEW AJO GROUP</p><h2>Create a group</h2><p>Set the amount and collection schedule.</p></div><button type="button" className="close-modal" onClick={() => setShowCreate(false)}><X/></button></div>
      <label>Group name<input required value={groupName} onChange={e=>setGroupName(e.target.value)} placeholder="e.g. Friday's Ajo"/></label><label>Contribution amount (₦)<input required type="number" min="1" step="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="5000"/></label>
      <label>How often?<select value={frequency} onChange={e=>setFrequency(e.target.value)}><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option><option value="EVERY_N_DAYS">Every N days</option><option value="CUSTOM">Custom dates</option></select></label>
      {frequency === "EVERY_N_DAYS" && <label>Number of days<input type="number" min="1" max="365" value={intervalDays} onChange={e=>setIntervalDays(e.target.value)}/></label>}
      <label>First collection date<input required type="date" value={firstDueAt} onChange={e=>setFirstDueAt(e.target.value)}/></label>
      {frequency === "CUSTOM" && <label>Other collection dates<input value={customDates} onChange={e=>setCustomDates(e.target.value)} placeholder="2026-12-01, 2026-12-08"/></label>}
      <div className="modal-note">The end date is calculated after collection numbers are assigned to members.</div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowCreate(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Create group"}</button></div></form></div>}
    {showAssign && currentGroup && <div className="modal-backdrop"><form className="modal" onSubmit={assignMemberToGroup}>
      <div className="modal-heading"><div><p className="eyebrow">GROUP MEMBERSHIP</p><h2>Add member to group</h2><p>Choose a registered member and their collection number.</p></div><button type="button" className="close-modal" onClick={() => setShowAssign(false)}><X/></button></div>
      <label>Ajo group<input readOnly value={currentGroup.name}/></label>
      <label>Member<select required value={assignMemberId} onChange={e => setAssignMemberId(e.target.value)}><option value="">Choose a registered member</option>{members.filter(m => !currentGroup.memberships.some(existing => existing.memberId === m.id)).map(m => <option key={m.id} value={m.id}>{m.fullName}{m.phone ? ` · ${m.phone}` : ""}</option>)}</select></label>
      <label>Collection number<input required type="number" min="1" max="500" value={assignNumber} onChange={e => setAssignNumber(e.target.value)}/></label>
      <div className="modal-note">You can give this same number to another member if they should collect on the same date. Collection numbers are assigned manually.</div>
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowAssign(false)}>Cancel</button><button className="primary-button" disabled={busy || members.every(m => currentGroup.memberships.some(existing => existing.memberId === m.id))}>{busy ? "Saving…" : "Add to group"}</button></div>
    </form></div>}
    {showMember && <div className="modal-backdrop"><form className="modal" onSubmit={addMember}><div className="modal-heading"><div><p className="eyebrow">NEW MEMBER</p><h2>Add a member</h2></div><button type="button" className="close-modal" onClick={()=>setShowMember(false)}><X/></button></div><label>Full name<input required value={memberName} onChange={e=>setMemberName(e.target.value)} placeholder="Member's full name"/></label><label>Phone number<input value={memberPhone} onChange={e=>setMemberPhone(e.target.value)} placeholder="Optional"/></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowMember(false)}>Cancel</button><button className="primary-button" disabled={busy}>Save member</button></div></form></div>}
    {showPayment && currentGroup && <div className="modal-backdrop"><form className="modal" onSubmit={recordContribution}><div className="modal-heading"><div><p className="eyebrow">MANUAL PAYMENT APPROVAL</p><h2>Record contribution</h2><p>Only continue after confirming the money entered the account.</p></div><button type="button" className="close-modal" onClick={()=>setShowPayment(false)}><X/></button></div><label>Ajo group<input readOnly value={currentGroup.name}/></label><label>Member<select required value={paymentMember} onChange={e=>setPaymentMember(e.target.value)}><option value="">Choose a member</option>{activeMemberships.map(m=><option key={m.id} value={m.id}>{m.member.fullName}</option>)}</select></label><label>Amount received (₦)<input required value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)} placeholder="e.g. 8000"/></label><small className="form-hint">Group contribution: {koboToNaira(currentGroup.contributionKobo)}. Advance payments must be exact multiples of this amount.</small><label>Bank reference (optional)<input value={paymentReference} onChange={e=>setPaymentReference(e.target.value)} placeholder="Transaction reference"/></label><label>Note (optional)<input value={paymentNote} onChange={e=>setPaymentNote(e.target.value)} placeholder="Additional information"/></label><div className="modal-note">The system does not check bank transfers automatically. You must verify the payment yourself first.</div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowPayment(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Confirm payment"}</button></div></form></div>}
    {showPayout && currentGroup && <div className="modal-backdrop"><form className="modal" onSubmit={recordPayout}><div className="modal-heading"><div><p className="eyebrow">PAYOUT CONFIRMATION</p><h2>Mark payout as paid</h2><p>Confirm only after the member receives the money.</p></div><button type="button" className="close-modal" onClick={()=>setShowPayout(false)}><X/></button></div><label>Member<select required value={payoutMember} onChange={e=>setPayoutMember(e.target.value)}><option value="">Choose a member</option>{activeMemberships.filter(m=>m.collectionNumber).map(m=><option key={m.id} value={m.id}>{m.member.fullName} — Number {m.collectionNumber}</option>)}</select></label><div className="modal-note">The payout amount is calculated by the server using the group's contribution amount and active member count.</div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setShowPayout(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Confirm payout"}</button></div></form></div>}
  </div>;
}
