import { useEffect, useState } from "react";
import { api } from "./api";

type Owing = { groupId: string; groupName: string; membershipId: string; memberName: string; phone?: string | null; dueAt: string; amountNaira: string; status: "OVERDUE" | "DUE_TODAY" };
type Home = { recent: Recent[]; groups: number; members: number; expectedNaira: string; receivedNaira: string; paidOutNaira: string; outstandingNaira: string; memberCreditNaira: string; overdueCount: number; dueTodayCount: number; owing: Owing[]; nextCollections: { groupName: string; number: number; dueAt: string | null; members: string[] }[] };
const money = (v: string) => "₦" + Number(v).toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const day = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : "Date not set";

function useHome() {
  const [data, setData] = useState<Home | null>(null); const [error, setError] = useState("");
  const load = () => api<Home>("/api/home").then(setData).catch(e => setError(e.message));
  useEffect(() => { load(); }, []);
  return { data, error, load };
}

export function HomeScreen({ name, go }: { name: string; go: (p: any) => void }) {
  const { data, error } = useHome();
  if (error) return <div className="error-banner">{error}</div>;
  if (!data) return <p className="big-note">Loading…</p>;
  const owe = data.overdueCount + data.dueTodayCount;
  return <div className="simple">
    <h1 className="hello">Hello, {name.split(" ")[0]} 👋</h1>
    <button className={`owe-card ${data.overdueCount ? "red" : data.dueTodayCount ? "yellow" : "green"}`} onClick={() => go("Payments")}>
      <span className="owe-count">{owe}</span>
      <span><b>{owe ? "payments waiting for you" : "Everyone is up to date"}</b><small>{owe ? `${data.overdueCount} late · ${data.dueTodayCount} due today. Tap to check them.` : "Nothing is waiting right now."}</small></span>
    </button>
    <div className="stat-row">
      <div className="stat"><small>Expected contributions</small><b>{money(data.expectedNaira)}</b><span className="stat-detail">Due up to today</span></div>
      <div className="stat"><small>Cash received</small><b>{money(data.receivedNaira)}</b><span className="stat-detail">{money(data.outstandingNaira)} still expected</span></div>
      <div className="stat"><small>Unused member credit</small><b>{money(data.memberCreditNaira)}</b><span className="stat-detail">Not applied to a due date</span></div>
      <div className="stat"><small>Payouts recorded</small><b>{money(data.paidOutNaira)}</b><span className="stat-detail">Paid to members</span></div>
    </div>
    <section className="card"><h2>Who collects next</h2>
      {data.nextCollections.map((c, i) => <div className="line" key={i}><div><b>{c.members.join(" & ")}</b><small>{c.groupName} · Number {c.number}</small></div><span className="pill blue">{day(c.dueAt)}</span></div>)}
      {!data.nextCollections.length && <p className="big-note">No collections are waiting.</p>}
    </section>
    <div className="quick">
      <button className="big-btn" onClick={() => go("Payments")}>Record a payment</button>
      <button className="big-btn light" onClick={() => go("Payouts")}>Pay a member</button>
      <button className="big-btn light" onClick={() => go("Ajo Groups")}>My groups ({data.groups})</button>
    </div>
  </div>;
}

function Ask({ title, lines, confirmText, needReason, busy, error, onConfirm, onCancel }: { title: string; lines: string[]; confirmText: string; needReason?: boolean; busy: boolean; error: string; onConfirm: (reason: string) => void; onCancel: () => void }) {
  const [reason, setReason] = useState("");
  return <div className="modal-back"><div className="modal" role="dialog" aria-modal="true"><h2>{title}</h2>
    {lines.map((l, i) => <p key={i}>{l}</p>)}
    {needReason && <label className="reason">Why? (at least 5 letters)<textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} /></label>}
    {error && <div className="error-banner">{error}</div>}
    <button className="big-btn" disabled={busy || (needReason && reason.trim().length < 5)} onClick={() => onConfirm(reason.trim())}>{busy ? "Saving…" : confirmText}</button>
    <button className="big-btn light" disabled={busy} onClick={onCancel}>Go back</button></div></div>;
}
type Recent = { id: string; groupId: string; groupName: string; memberName: string; amountNaira: string; receivedAt: string };

export function PaymentsScreen() {
  const { data, error, load } = useHome();
  const [row, setRow] = useState<Owing | null>(null); const [periods, setPeriods] = useState(1);
  const [picked, setPicked] = useState<Record<string, boolean>>({}); const [bulk, setBulk] = useState(false);
  const [revoke, setRevoke] = useState<Recent | null>(null);
  const [preview, setPreview] = useState<{ totalNaira: string } | null>(null);
  useEffect(() => {
    setPreview(null); if (!row) return; let live = true;
    api<{ totalNaira: string }>(`/api/groups/${row.groupId}/contributions/preview?membershipId=${row.membershipId}&periods=${periods}`).then(p => { if (live) setPreview(p); }).catch(e => { if (live) setErr(e.message); });
    return () => { live = false; };
  }, [row, periods]);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const key = (o: Owing) => o.membershipId + "|" + o.dueAt;
  const chosen = (data?.owing || []).filter(o => picked[key(o)]);
  const done = async (m: string) => { setMsg(m); setRow(null); setBulk(false); setRevoke(null); setPicked({}); setPeriods(1); await load(); };
  const confirmOne = async () => {
    if (!row) return; setBusy(true); setErr("");
    try { const r = await api<{ amountNaira: string }>(`/api/groups/${row.groupId}/contributions`, { method: "POST", body: JSON.stringify({ membershipId: row.membershipId, periods }) });
      await done(`Saved. ${row.memberName}'s payment of ${money(r.amountNaira)} is recorded.`);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const confirmBulk = async () => {
    setBusy(true); setErr(""); let ok = 0, bad = 0;
    try {
      const byGroup = new Map<string, Map<string, number>>();
      chosen.forEach(o => { const g = byGroup.get(o.groupId) ?? new Map<string, number>(); g.set(o.membershipId, (g.get(o.membershipId) ?? 0) + 1); byGroup.set(o.groupId, g); });
      for (const [groupId, m] of byGroup) {
        const r = await api<{ recorded: number; failed: number }>(`/api/groups/${groupId}/contributions/bulk`, { method: "POST", body: JSON.stringify({ items: [...m].map(([membershipId, periods]) => ({ membershipId, periods })) }) });
        ok += r.recorded; bad += r.failed;
      }
      await done(bad ? `${ok} saved, ${bad} could not be saved. They are still on the list.` : `Saved. ${ok} payments recorded.`);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const confirmRevoke = async (reason: string) => {
    if (!revoke) return; setBusy(true); setErr("");
    try { await api(`/api/groups/${revoke.groupId}/contributions/${revoke.id}/reverse`, { method: "POST", body: JSON.stringify({ reason }) }); await done("Payment undone. The record is kept, marked as reversed."); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  if (error) return <div className="error-banner">{error}</div>;
  if (!data) return <p className="big-note">Loading…</p>;
  const total = chosen.reduce((s, o) => s + Number(o.amountNaira), 0);
  return <div className="simple">
    <h1 className="hello">Payments to check</h1>
    <p className="big-note">First look at your bank or wallet. When the money is there, tap <b>Mark as Paid</b>, or tick several and tap the blue bar.</p>
    {msg && <div className="success-banner">{msg}</div>}
    {data.owing.map(o => <div className="pay-row" key={key(o)}>
      <label className="tick"><input type="checkbox" checked={!!picked[key(o)]} onChange={e => setPicked({ ...picked, [key(o)]: e.target.checked })} aria-label={`Select ${o.memberName}`} /></label>
      <div className="pay-name"><b>{o.memberName}</b><small>{o.groupName} · {day(o.dueAt)}</small></div>
      <div className="pay-right"><b>{money(o.amountNaira)}</b><span className={`pill ${o.status === "OVERDUE" ? "red" : "yellow"}`}>{o.status === "OVERDUE" ? "Late" : "Due today"}</span></div>
      <button className="big-btn" onClick={() => { setRow(o); setPeriods(1); setErr(""); }}>Mark as Paid</button>
    </div>)}
    {!data.owing.length && <div className="card"><p className="big-note">🎉 Everyone has paid. Nothing to check.</p></div>}
    {data.recent?.length > 0 && <section className="card"><h2>Recent payments</h2><p className="big-note">Made a mistake? Tap Undo.</p>
      {data.recent.map(r => <div className="line" key={r.id}><div><b>{r.memberName}</b><small>{r.groupName} · {day(r.receivedAt)}</small></div><div className="pay-right"><b>{money(r.amountNaira)}</b><button className="undo" onClick={() => { setRevoke(r); setErr(""); }}>Undo</button></div></div>)}</section>}
    {chosen.length > 0 && <button className="bulk-bar" onClick={() => { setBulk(true); setErr(""); }}>Mark {chosen.length} selected as Paid · {money(total.toFixed(2))}</button>}
    {row && <div className="modal-back"><div className="modal" role="dialog" aria-modal="true">
      <h2>Did the money arrive?</h2><p><b>{row.memberName}</b> · {row.groupName}</p>
      <div className="stepper"><span>How many days or weeks did she pay for?</span>
        <div><button onClick={() => setPeriods(Math.max(1, periods - 1))}>−</button><b>{periods}</b><button onClick={() => setPeriods(Math.min(60, periods + 1))}>+</button></div></div>
      <p className="total">Amount received: <b>{preview ? money(preview.totalNaira) : "…"}</b></p>
      {err && <div className="error-banner">{err}</div>}
      <button className="big-btn" disabled={busy || !preview} onClick={confirmOne}>{busy ? "Saving…" : "Yes, I received it"}</button>
      <button className="big-btn light" disabled={busy} onClick={() => setRow(null)}>No, go back</button></div></div>}
    {bulk && <Ask title="Did all this money arrive?" lines={[...chosen.slice(0, 6).map(o => `${o.memberName} · ${money(o.amountNaira)}`), chosen.length > 6 ? `…and ${chosen.length - 6} more` : "", `Total: ${money(total.toFixed(2))}`].filter(Boolean)} confirmText="Yes, all of it arrived" busy={busy} error={err} onConfirm={confirmBulk} onCancel={() => setBulk(false)} />}
    {revoke && <Ask title="Undo this payment?" lines={[`${revoke.memberName} · ${money(revoke.amountNaira)}`, "The record stays, marked as reversed. The days it covered become unpaid again."]} confirmText="Yes, undo it" needReason busy={busy} error={err} onConfirm={confirmRevoke} onCancel={() => setRevoke(null)} />}
  </div>;
}

type MG = { id: string; name: string; status: string; memberships: { id: string; status: string; collectionNumber: number | null; member: { fullName: string }; payouts: { status: string }[] }[] };
export function ManageScreen() {
  const [groups, setGroups] = useState<MG[]>([]); const [sel, setSel] = useState(""); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<null | { title: string; lines: string[]; confirm: string; reason: boolean; run: (reason: string) => Promise<unknown> }>(null);
  const load = async () => { const g = await api<MG[]>("/api/groups"); setGroups(g); setSel(s => s || g[0]?.id || ""); };
  useEffect(() => { load().catch(e => setErr(e.message)); }, []);
  const g = groups.find(x => x.id === sel);
  const go = async (reason: string) => { if (!ask) return; setBusy(true); setErr(""); try { await ask.run(reason); setAsk(null); setMsg("Done."); await load(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  const send = (path: string, method: string, body?: object) => () => api(path, { method, body: body ? JSON.stringify(body) : undefined });
  const groupAction = (title: string, confirm: string, status: string, reason: boolean) => setAsk({ title, lines: [g!.name], confirm, reason, run: r => api(`/api/groups/${g!.id}/status`, { method: "PATCH", body: JSON.stringify({ status, reason: r || undefined }) }) });
  const memberAction = (m: MG["memberships"][number], title: string, confirm: string, status: string, reason: boolean) => setAsk({ title, lines: [m.member.fullName], confirm, reason, run: r => api(`/api/groups/${g!.id}/memberships/${m.id}/status`, { method: "PATCH", body: JSON.stringify({ status, reason: r || undefined }) }) });
  void send;
  return <div className="simple"><h1 className="hello">Manage groups</h1>
    {msg && <div className="success-banner">{msg}</div>}{err && !ask && <div className="error-banner">{err}</div>}
    <label className="reason">Group<select value={sel} onChange={e => { setSel(e.target.value); setMsg(""); }}>{groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    {g && <>
      <section className="card"><h2>{g.name} <span className={`pill ${g.status === "ACTIVE" ? "green" : g.status === "PAUSED" ? "yellow" : "blue"}`}>{g.status === "ACTIVE" ? "Running" : g.status === "PAUSED" ? "Paused" : g.status === "UPCOMING" ? "Starting soon" : g.status.charAt(0) + g.status.slice(1).toLowerCase()}</span></h2>
        <div className="quick">
          {g.status === "PAUSED" ? <button className="big-btn" onClick={() => groupAction("Start this group again?", "Yes, resume", "ACTIVE", false)}>Resume group</button>
            : ["ACTIVE", "UPCOMING"].includes(g.status) && <button className="big-btn light" onClick={() => groupAction("Pause this group?", "Yes, pause", "PAUSED", false)}>Pause group</button>}
          {!["CLOSED", "ARCHIVED", "COMPLETED"].includes(g.status) && <button className="big-btn light" onClick={() => groupAction("Close this group?", "Yes, close it", "CLOSED", true)}>Close group</button>}
          {g.status !== "ARCHIVED" && <button className="big-btn light" onClick={() => groupAction("Archive this group?", "Yes, archive it", "ARCHIVED", true)}>Archive group</button>}
        </div></section>
      <section className="card"><h2>Members</h2>
        {g.memberships.map(m => { const collected = m.payouts.some(p => p.status === "PAID"); return <div className="line" key={m.id}>
          <div><b>{m.member.fullName}</b><small>Number {m.collectionNumber ?? "–"}{collected ? " · Collected" : ""}{m.status === "SUSPENDED" ? " · Suspended" : ""}</small></div>
          <div className="mini-actions">{m.status === "SUSPENDED" ? <button className="undo" onClick={() => memberAction(m, "Bring back this member?", "Yes, reactivate", "ACTIVE", false)}>Reactivate</button> : <button className="undo" onClick={() => memberAction(m, "Suspend this member?", "Yes, suspend", "SUSPENDED", true)}>Suspend</button>}
            <button className="undo danger" onClick={() => memberAction(m, "Remove from this group?", "Yes, remove", "LEFT", true)}>Remove</button></div></div>; })}
        {!g.memberships.length && <p className="big-note">No members yet.</p>}
        <p className="big-note">Removing keeps all payment records.</p></section>
    </>}
    {ask && <Ask title={ask.title} lines={ask.lines} confirmText={ask.confirm} needReason={ask.reason} busy={busy} error={err} onConfirm={go} onCancel={() => { setAsk(null); setErr(""); }} />}
  </div>;
}

export function MoreScreen({ go }: { go: (p: any) => void }) {
  const items: [string, string, string][] = [["Members", "Members", "Add or find a person"], ["Manage", "Manage groups", "Pause, close, suspend or remove"], ["Group Members", "Collection numbers", "Who collects in which order"], ["Collection Calendar", "Collection calendar", "Dates for every group"], ["Reports", "Reports", "Totals and downloads"], ["Reminders", "WhatsApp reminders", "Messages to copy and send"], ["Team & Activity", "Helpers & history", "Who did what"], ["Settings", "Settings", "Your account"]];
  return <div className="simple"><h1 className="hello">More</h1>{items.map(([p, t, s]) => <button key={p} className="more-row" onClick={() => go(p)}><b>{t}</b><small>{s}</small></button>)}</div>;
}

export function ChangePassword({ onToken }: { onToken: (t: string) => void }) {
  const [cur, setCur] = useState(""); const [next, setNext] = useState(""); const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(""); setMsg("");
    try { const r = await api<{ token: string }>("/api/auth/change-password", { method: "POST", body: JSON.stringify({ currentPassword: cur, newPassword: next }) }); onToken(r.token); setCur(""); setNext(""); setMsg("Your password was changed. Other phones and computers are now signed out."); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return <form className="card" onSubmit={save} style={{ marginTop: 18, display: "grid", gap: 12 }}><h2>Change my password</h2>
    <label className="reason">Current password<input type="password" required value={cur} onChange={e => setCur(e.target.value)} style={{ fontSize: "1.05rem", padding: 12, border: "2px solid var(--line)", borderRadius: 12 }} /></label>
    <label className="reason">New password (at least 10 characters)<input type="password" required minLength={10} value={next} onChange={e => setNext(e.target.value)} style={{ fontSize: "1.05rem", padding: 12, border: "2px solid var(--line)", borderRadius: 12 }} /></label>
    {err && <div className="error-banner">{err}</div>}{msg && <div className="success-banner">{msg}</div>}
    <button className="big-btn" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button></form>;
}
