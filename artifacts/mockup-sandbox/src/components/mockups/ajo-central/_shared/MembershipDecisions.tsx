import { useState } from "react";
import { CircleAlert, LockKeyhole } from "lucide-react";
import { Button, Confirm, PageTitle, Status, money } from "./ajo-shared";

const weeklyDates=["2026-06-05","2026-06-12","2026-06-19","2026-06-26","2026-07-03"];
const label=(date:string)=>new Date(`${date}T12:00:00`).toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric"});

export function MembershipDecisions(){
  const [role,setRole]=useState("Owner preview");
  const [joinedOn,setJoinedOn]=useState("2026-06-10");
  const [startFrom,setStartFrom]=useState("Joining date");
  const [clearFirst,setClearFirst]=useState("Yes · clear overdue before collecting");
  const [joinReason,setJoinReason]=useState("");
  const [joinReview,setJoinReview]=useState(false);
  const [departure,setDeparture]=useState("Has not collected");
  const [owed,setOwed]=useState("Keep remaining obligations");
  const [settlement,setSettlement]=useState("No refund proposed");
  const [refundAmount,setRefundAmount]=useState("0");
  const [leaveReason,setLeaveReason]=useState("");
  const [leaveReview,setLeaveReview]=useState(false);
  const [confirmKind,setConfirmKind]=useState<"join"|"leave"|null>(null);
  const joinValid=/^\d{4}-\d{2}-\d{2}$/.test(joinedOn)&&joinedOn>="2026-06-05"&&joinedOn<="2026-07-03";
  const joinDates=joinValid?weeklyDates.filter(date=>startFrom==="Cycle start"||date>=joinedOn):[];
  const overdueDates=joinDates.filter(date=>date<="2026-06-10");
  const futureDates=joinDates.filter(date=>date>"2026-06-10");
  const refund=Number(refundAmount);
  const refundValid=Number.isInteger(refund)&&refund>=0&&refund<=500;
  const departureFuture=weeklyDates.filter(date=>date>"2026-06-10");
  const confirmReview=(reason:string)=>{
    if(confirmKind==="join"){setJoinReview(true)}
    if(confirmKind==="leave"){setLeaveReview(true)}
    setConfirmKind(null);
    void reason;
  };
  return <div className="ajo-section">
    <section className="ajo-card">
      <PageTitle title="Late joiner · owner review" detail="Standalone weekly Market Women cycle illustration · fixed review date 10 Jun 2026."/>
      <div className="ajo-notice"><LockKeyhole size={18}/><span>Only the owner may choose obligation start and overdue clearance. These controls illustrate policy only; no real access is enforced.</span></div>
      <div className="ajo-form-row ajo-section">
        <label className="ajo-field"><span>Local role example</span><select value={role} onChange={e=>setRole(e.target.value)}><option>Owner preview</option><option>Restricted staff preview</option></select></label>
        <label className="ajo-field"><span>Member joining date</span><input type="date" value={joinedOn} onChange={e=>{setJoinedOn(e.target.value);setJoinReview(false)}} disabled={role!=="Owner preview"}/></label>
      </div>
      <div className="ajo-form-row">
        <label className="ajo-field"><span>Contribution obligations start</span><select value={startFrom} disabled={role!=="Owner preview"} onChange={e=>{setStartFrom(e.target.value);setJoinReview(false)}}><option>Joining date</option><option>Cycle start</option></select></label>
        <label className="ajo-field"><span>Must overdue contributions clear before collecting?</span><select value={clearFirst} disabled={role!=="Owner preview"} onChange={e=>{setClearFirst(e.target.value);setJoinReview(false)}}><option>Yes · clear overdue before collecting</option><option>No · debt remains, collection may proceed</option></select></label>
      </div>
      <div className="ajo-notice ajo-section"><CircleAlert size={18}/><span>Fixture dates: Jun 5, 12, 19, 26 and Jul 3. With a Jun 10 join date, “joining date” starts at Jun 12. “Cycle start” includes Jun 5; it is not silently backdated.</span></div>
      <div className="ajo-grid two ajo-section">
        <section className="ajo-form-card"><b>Overdue or due so far · as of 10 Jun</b><div className="ajo-list">{overdueDates.length?overdueDates.map(date=><div key={date} className="ajo-list-row"><span>{label(date)} · overdue</span><b>₦5,000</b></div>):<div className="ajo-list-row"><span>No eligible date due yet</span><b>₦0</b></div>}</div><div className="ajo-row-detail">{overdueDates.length} date(s) · {money(overdueDates.length*5000)} due so far</div></section>
        <section className="ajo-form-card"><b>Future scheduled contributions · not all due today</b><div className="ajo-list">{futureDates.map(date=><div key={date} className="ajo-list-row"><span>{label(date)} · future due date</span><b>₦5,000</b></div>)}</div><div className="ajo-row-detail">{futureDates.length} future date(s) · {money(futureDates.length*5000)} not due today</div></section>
      </div>
      <p className="ajo-row-detail">Total obligations in this preview: {money(joinDates.length*5000)}. Overdue clearance setting: {clearFirst}. Allowing collection does not erase debt; equal-payout/funding impact remains pending owner review.</p>
      <label className="ajo-field ajo-section"><span>Reason for late-join decision (required)</span><textarea value={joinReason} onChange={e=>{setJoinReason(e.target.value);setJoinReview(false)}} placeholder="Why is this member joining during the cycle?"/></label>
      {!joinValid&&<p className="ajo-error-text">Choose a joining date within this illustrative cycle, 5 June–3 July 2026. Other dates need a different cycle preview.</p>}
      <div className="ajo-actions ajo-section"><Button disabled={role!=="Owner preview"||!joinValid||joinReason.trim().length<4} onClick={()=>setConfirmKind("join")}>Review join obligations</Button>{joinReview&&<Status kind="warn">Owner reviewed locally · obligations remain illustrative</Status>}</div>
      {role!=="Owner preview"&&<p className="ajo-error-text">Restricted staff cannot make owner policy decisions in this illustration.</p>}
    </section>

    <section className="ajo-card ajo-section">
      <PageTitle title="Departure · separate owner approval" detail="Leaving a group does not erase receipts, debts or payout history."/>
      <div className="ajo-form-row">
        <label className="ajo-field"><span>Collection status</span><select value={departure} disabled={role!=="Owner preview"} onChange={e=>{setDeparture(e.target.value);setLeaveReview(false)}}><option>Has not collected</option><option>Already collected</option></select></label>
        {departure==="Already collected"
          ?<label className="ajo-field"><span>Remaining cycle obligations</span><select value={owed} disabled={role!=="Owner preview"} onChange={e=>{setOwed(e.target.value);setLeaveReview(false)}}><option>Keep remaining obligations</option><option>Stop future obligations · funding review pending</option></select></label>
          :<label className="ajo-field"><span>Settlement proposal</span><select value={settlement} disabled={role!=="Owner preview"} onChange={e=>{setSettlement(e.target.value);setLeaveReview(false)}}><option>No refund proposed</option><option>Propose outside-app refund for owner review</option></select></label>}
      </div>
      {departure==="Already collected"?<div className="ajo-list ajo-section">
        <div className="ajo-list-row"><span>Future scheduled dates</span><b>{departureFuture.length} × ₦5,000 = {money(departureFuture.length*5000)}</b></div>
        <div className="ajo-list-row"><span>Owner choice preview</span><b>{owed==="Keep remaining obligations"?`${money(departureFuture.length*5000)} remains scheduled`:"Proposed cancellation requires funding review"}</b></div>
        <div className="ajo-list-row"><span>Existing arrears</span><b>Remain separate · not waived</b></div>
      </div>:<div className="ajo-list ajo-section">
        <div className="ajo-list-row"><span>Payments recorded</span><b>₦10,000 · two receipts</b></div>
        <div className="ajo-list-row"><span>Unused credit</span><b>₦500 · separately preserved</b></div>
        <div className="ajo-list-row"><span>Contribution debt</span><b>₦5,000 · remains distinct</b></div>
        <div className="ajo-list-row"><span>Proposed refund</span><b>{settlement==="Propose outside-app refund for owner review"?money(refund):"None"}</b></div>
        {settlement==="Propose outside-app refund for owner review"&&<label className="ajo-field"><span>Owner-proposed outside-app amount · capped at illustrative ₦500 credit</span><input type="number" min="0" max="500" value={refundAmount} onChange={e=>{setRefundAmount(e.target.value);setLeaveReview(false)}}/><small>This is only a proposal, not an entitlement or net settlement. Payment and funding/equality effects remain pending.</small></label>}
      </div>}
      <div className="ajo-notice warn ajo-section"><CircleAlert size={18}/><span>No automatic refund, debt forgiveness, or history erasure. Funding, equal-payout and cycle-completion effects are unresolved; a local review cannot settle them.</span></div>
      <label className="ajo-field ajo-section"><span>Reason for departure decision (required)</span><textarea value={leaveReason} onChange={e=>{setLeaveReason(e.target.value);setLeaveReview(false)}} placeholder="Record the member's request and review context"/></label>
      <div className="ajo-actions ajo-section"><Button disabled={role!=="Owner preview"||leaveReason.trim().length<4||departure==="Has not collected"&&settlement==="Propose outside-app refund for owner review"&&!refundValid} onClick={()=>setConfirmKind("leave")}>Review departure decision</Button>{leaveReview&&<Status kind="warn">Draft owner review · funding/equality plan pending</Status>}</div>
    </section>
    {confirmKind&&<Confirm title={confirmKind==="join"?"Confirm late-join review?":"Confirm departure review?"} body={confirmKind==="join"?`Review ${startFrom.toLowerCase()} obligations: ${overdueDates.length} due-so-far date(s), ${futureDates.length} future scheduled date(s). No history or completed payout changes.`:`Owner review only: ${departure==="Already collected"?owed:`${settlement}${settlement==="Propose outside-app refund for owner review"?` · proposed ${money(refund)}`:""}`}. Existing records remain unchanged; no refund or obligation adjustment is executed.`} confirm="Confirm local review" onCancel={()=>setConfirmKind(null)} onDone={confirmReview}/>}
    <p className="ajo-help ajo-section">Each screen preview is independent and resets on reload. These decisions do not change other screen fixtures.</p>
  </div>;
}
