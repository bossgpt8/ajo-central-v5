import { useEffect, useMemo, useRef, useState } from "react";
import { Banknote, Check, CircleAlert, LockKeyhole, RotateCcw, WalletCards } from "lucide-react";
import { AppShell, Button, Confirm, Metric, PageTitle, Status, money } from "./ajo-shared";
import { dateLabel, initialPayouts } from "./fixtures";

type PaymentEvent={id:string,amount:number,actor:string,time:string,reversed?:{reason:string,actor:string,paymentActor:string,time:string}};
type PayoutRecord={membershipId:string,member:string,group:string,number:number,dueDate:string,gross:number,overdueClearanceRequired?:boolean,ownerUnlockApproved?:boolean,events:PaymentEvent[]};
const TIME="10:30 am";
const fixture:PayoutRecord[]=initialPayouts.map(row=>({
  membershipId:row.membershipId,member:row.member,group:row.group,number:row.number,dueDate:row.dueDate,gross:row.amount,
  overdueClearanceRequired:row.member==="Sarah Adeyemi",
  ownerUnlockApproved:false,events:row.status==="paid"?[{id:`initial-${row.membershipId}`,amount:row.amount,actor:"Owner preview",time:row.time}]:[],
}));

export function Payouts(){
  const [records,setRecords]=useState(fixture);const [group,setGroup]=useState("Market Women");const [member,setMember]=useState("");const [date,setDate]=useState("");
  const [role,setRole]=useState("Owner");const [adminGrant,setAdminGrant]=useState(false);const [payoutMode,setPayoutMode]=useState("Full payout only");
  const [adminRevokeGrant,setAdminRevokeGrant]=useState(false);
  const [lockRule,setLockRule]=useState("After first payment");const [reversalRule,setReversalRule]=useState("Keep locked pending owner approval");
  const [amount,setAmount]=useState("24500");const [shortfallAck,setShortfallAck]=useState(false);const [target,setTarget]=useState("");const [eventTarget,setEventTarget]=useState("");const [notice,setNotice]=useState("");
  const [unlockTarget,setUnlockTarget]=useState("");
  const [confirmedAction,setConfirmedAction]=useState<"pay"|"revoke"|null>(null);
  const paymentForm = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (target && !eventTarget && !confirmedAction) {
      paymentForm.current?.scrollIntoView({ block: "center" });
      paymentForm.current?.focus({ preventScroll: true });
    }
  }, [target, eventTarget, confirmedAction]);
  const valueFor=(row:PayoutRecord)=>row.events.filter(event=>!event.reversed).reduce((sum,event)=>sum+event.amount,0);
  const visible=records.filter(row=>(role==="Restricted staff"?row.group==="Market Women":group==="All groups"||row.group===group)&&row.member.toLowerCase().includes(member.toLowerCase())&&(!date||row.dueDate===date));
  const settled=visible.reduce((sum,row)=>sum+valueFor(row),0);
  const pending=visible.reduce((sum,row)=>sum+Math.max(0,row.gross-valueFor(row)),0);
  const selected=records.find(row=>row.membershipId===target);
  const selectedPaid=selected?valueFor(selected):0;
  const remaining=selected?selected.gross-selectedPaid:0;
  const fee=()=>0;
  const canAct=role==="Owner"||(role==="Authorised administrator"&&adminGrant);
  const canRevoke=role==="Owner"||(role==="Authorised administrator"&&adminRevokeGrant);
  const isLocked=(row:PayoutRecord)=>{
    const total=valueFor(row),hasPayments=row.events.some(event=>!event.reversed);
    const hasReversal=row.events.some(event=>event.reversed);
    if(hasReversal&&reversalRule==="Keep locked pending owner approval"){
      if(hasPayments)return true;
      if(!row.ownerUnlockApproved)return true;
      return lockRule==="After first payment"?hasPayments:total>=row.gross;
    }
    if(hasReversal&&reversalRule==="Unlock when no recorded payout remains")return hasPayments;
    return lockRule==="After first payment"?hasPayments:total>=row.gross;
  };
  const submitPayment=()=>{
    if(!selected||!canAct)return;
    const numeric=Number(amount);
    if(!Number.isInteger(numeric)||numeric<=0||numeric>remaining){setNotice("Enter a whole-naira amount above zero and no greater than the remaining payout.");return}
    if(payoutMode==="Full payout only"&&numeric!==remaining){setNotice("Full-only rule: record the complete remaining payout in one payment.");return}
    if(selected.overdueClearanceRequired){setNotice("Blocked: this member has an owner-set overdue-clearance requirement. A general shortfall acknowledgement cannot bypass it.");return}
    if(!shortfallAck){setNotice("Acknowledge the ₦10,000 contribution shortfall before reviewing this payout.");return}
    setConfirmedAction("pay");
  };
  const commit=(reason:string)=>{
    if(!selected||confirmedAction==="pay"&&!canAct||eventTarget&&(!canAct||!canRevoke))return;
    if(confirmedAction==="pay"){
      const numeric=Number(amount);
      if(selected.overdueClearanceRequired||!shortfallAck||!Number.isInteger(numeric)||numeric<=0||numeric>remaining||(payoutMode==="Full payout only"&&numeric!==remaining)){setNotice("Payout was not recorded: the role, member clearance, acknowledgement, or amount check no longer passes.");return}
      setRecords(rows=>rows.map(row=>row.membershipId!==selected.membershipId?row:{...row,ownerUnlockApproved:false,events:[...row.events,{id:`PAY-${row.membershipId}-${row.events.length+1}`,amount:numeric,actor:role==="Owner"?"Owner preview":"Authorised admin preview",time:TIME}]}));
      setNotice(`${money(numeric)} payment event recorded for ${selected.member}. Remaining balance: ${money(Math.max(0,remaining-numeric))}.`);
    }else if(eventTarget){
      const originalEvent=selected.events.find(event=>event.id===eventTarget&&!event.reversed);
      if(!canRevoke||!originalEvent){setNotice("This payout event cannot be reversed in the selected preview role or state.");return}
      setRecords(rows=>rows.map(row=>row.membershipId!==selected.membershipId?row:{...row,events:row.events.map(event=>event.id===eventTarget&&!event.reversed?{...event,reversed:{reason,actor:role==="Owner"?"Owner preview":"Authorised admin preview",paymentActor:event.actor,time:TIME}}:event)}));
      const remainingEvents=selected.events.filter(event=>!event.reversed&&event.id!==eventTarget).length;
      setNotice(`Payment event reversed for record correction only. No returned cash is implied. ${reversalRule==="Unlock when no recorded payout remains"&&remainingEvents===0?"No unreversed payout payment remains; the demo unlock rule may release the number.":"The number remains locked."}`);
    }
    setTarget("");setEventTarget("");setConfirmedAction(null);setShortfallAck(false);
  };
  const openPay=(row:PayoutRecord)=>{
    setTarget(row.membershipId);setEventTarget("");setAmount(payoutMode==="Full payout only"?String(row.gross-valueFor(row)):"5000");setShortfallAck(false);setNotice("");
  };
  const openRevoke=(row:PayoutRecord,event:PaymentEvent)=>{if(!canRevoke)return;setTarget(row.membershipId);setEventTarget(event.id);setConfirmedAction("revoke")};
  const metricPaid=useMemo(()=>visible.filter(row=>valueFor(row)>=row.gross).length,[visible]);
  return <AppShell name="Payouts">
    <section className="ajo-card"><details className="ajo-policy-details"><summary>Preview owner roles and payout rules</summary><PageTitle title="Payout rules · local demonstration" detail="Choose a scenario to see which confirmations are allowed. This is not real access control."/>
      <div className="ajo-form-row">
        <label className="ajo-field"><span>Role preview</span><select value={role} onChange={e=>{setRole(e.target.value);if(e.target.value==="Restricted staff")setGroup("Market Women")}}><option>Owner</option><option>Authorised administrator</option><option>Restricted staff</option></select></label>
        <label className="ajo-field"><span>Payout policy · group demo</span><select value={payoutMode} onChange={e=>{setPayoutMode(e.target.value);if(target){setTarget("");setShortfallAck(false);setNotice("Closed the pending review because the payout scenario changed. Recorded payment events are unchanged.")}}}><option>Full payout only</option><option>Instalments allowed</option></select></label>
      </div>
      {role==="Authorised administrator"&&<label className="ajo-list-row ajo-permission"><span>Owner grants this administrator permission to record shortfall payouts</span><input type="checkbox" checked={adminGrant} onChange={e=>setAdminGrant(e.target.checked)}/></label>}
      {role==="Authorised administrator"&&<label className="ajo-list-row ajo-permission"><span>Separate permission to revoke payout records</span><input type="checkbox" checked={adminRevokeGrant} onChange={e=>setAdminRevokeGrant(e.target.checked)}/></label>}
      <div className="ajo-form-row ajo-section">
        <label className="ajo-field"><span>Number-lock threshold · scenario preview</span><select value={lockRule} onChange={e=>setLockRule(e.target.value)}><option>After first payment</option><option>After full payment</option></select></label>
        <label className="ajo-field"><span>After reversing payment event</span><select value={reversalRule} onChange={e=>setReversalRule(e.target.value)}><option>Keep locked pending owner approval</option><option>Unlock when no recorded payout remains</option></select></label>
      </div>
      <p className="ajo-help">Admin can act only with this specific grant; restricted staff cannot. An overdue-clearance restriction still blocks all shortfall scenarios. Changing a policy after payment begins needs a safeguarded review; this selector only previews lock thresholds.</p>
    </details></section>
    <div className="ajo-grid two ajo-section">
      <Metric label="Recorded payout events" value={money(settled)} foot={`${metricPaid} member payout(s) fully paid`} icon={<Check size={18}/>}/>
      <Metric label="Remaining payout balances" value={money(pending)} foot="Balance across filtered memberships" icon={<WalletCards size={18}/>}/>
    </div>
    <section className="ajo-card ajo-section"><PageTitle title="Find payouts"/><div className="ajo-form-row">
      <label className="ajo-field"><span>Group</span><select value={role==="Restricted staff"?"Market Women":group} disabled={role==="Restricted staff"} onChange={e=>setGroup(e.target.value)}><option>All groups</option><option>Market Women</option><option>Daily Savers</option></select></label>
      <label className="ajo-field"><span>Member</span><input value={member} onChange={e=>setMember(e.target.value)} placeholder="Search member name"/></label>
      <label className="ajo-field"><span>Collection date</span><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
    </div></section>
    <div className="ajo-notice warn ajo-section"><CircleAlert size={18}/><span><b>Market Women fixture:</b> ₦50,000 expected, ₦40,000 received, ₦10,000 outstanding. This contribution shortfall does not say how much cash is available.</span></div>
    <div className="ajo-notice ajo-section"><Banknote size={18}/><span>Actionable payout scenario is no-fee in either mode: gross equals net. Changing full-only/instalment preview never changes payment events already recorded. Fee deduction examples are handled separately in owner group settings.</span></div>
    {visible.length===0?<div className="ajo-empty">No payout records match the chosen filters.</div>:<div className="ajo-grid two ajo-section">{visible.map(row=>{
      const paid=valueFor(row),balance=Math.max(0,row.gross-paid),done=balance===0,slotLocked=isLocked(row);
      const net=row.gross-fee();
      return <article className="ajo-card" key={row.membershipId}>
        <div className="ajo-small-caps">{dateLabel(row.dueDate)} · Number {row.number}</div>
        <div className="ajo-list-row"><div><b>{row.member}</b><div className="ajo-row-detail">{row.group} · independent payout entitlement</div></div><Status kind={done?"good":paid?"warn":"neutral"}>{done?"Paid":paid?"Partly paid":"Awaiting payout"}</Status></div>
        <div className="ajo-list"><div className="ajo-list-row"><span>Gross expected</span><b>{money(row.gross)}</b></div><div className="ajo-list-row"><span>Fee applied in this payout scenario</span><b>{money(fee())}</b></div><div className="ajo-list-row"><span>Net payout</span><b>{money(net)}</b></div><div className="ajo-list-row"><span>Recorded payments · remaining</span><b>{money(paid)} · {money(balance)}</b></div></div>
        {row.overdueClearanceRequired&&<div className="ajo-notice warn ajo-section"><LockKeyhole size={17}/><span>Owner-set overdue-clearance before collection. General shortfall permission does not bypass this member rule.</span></div>}
        <div className="ajo-list ajo-section">{row.events.map(event=><div className="ajo-list-row" key={event.id}><div><b>Payment event · {money(event.amount)}</b><div className="ajo-row-detail">{event.actor} · {event.time}{event.reversed?` · Reversed: ${event.reversed.reason} · Original payment actor: ${event.reversed.paymentActor} · Reversed by ${event.reversed.actor}`:""}</div></div>{!event.reversed&&<Button small kind="danger" disabled={!canRevoke} onClick={()=>openRevoke(row,event)}>Revoke this event</Button>}</div>)}</div>
        {!done&&<Button disabled={!canAct||!!row.overdueClearanceRequired} onClick={()=>openPay(row)}>Record payout payment</Button>}
        {slotLocked&&<div className="ajo-row-detail ajo-section"><LockKeyhole size={14}/> Number locked under {lockRule.toLowerCase()} policy. Reversed events remain in history.</div>}
        {row.events.some(event=>event.reversed)&&!row.events.some(event=>!event.reversed)&&reversalRule==="Keep locked pending owner approval"&&!row.ownerUnlockApproved&&role==="Owner"&&<Button kind="secondary" small onClick={()=>setUnlockTarget(row.membershipId)}>Approve number unlock</Button>}
        {row.ownerUnlockApproved&&<div className="ajo-row-detail">Owner approved the number unlock in this local preview. Reversal history remains.</div>}
      </article>;
    })}</div>}
    {notice&&<div role="status" className="ajo-notice ajo-section">{notice}</div>}
    <p className="ajo-help ajo-section">Only an owner or specifically authorised administrator may record a payout with a shortfall, after acknowledgement. Restricted staff are blocked. Local changes are isolated to this screen and reset on reload.</p>
    {selected&&confirmedAction==="pay"&&<Confirm title="Confirm money paid out?" body={`Record one actual ${money(Number(amount))} payment to ${selected.member}. Gross entitlement ${money(selected.gross)}; remaining before payment ${money(remaining)}. This does not transfer money or clear contribution arrears.`} confirm="Confirm payment event" onCancel={()=>{setTarget("");setConfirmedAction(null)}} onDone={commit}/>}
    {selected&&eventTarget&&confirmedAction==="revoke"&&<Confirm title="Revoke this payout payment event?" body={`Keep the original ${money(selected.events.find(event=>event.id===eventTarget)?.amount||0)} event and record a reason. This corrects the record only; it does not mean cash was returned. ${selected.events.filter(event=>!event.reversed&&event.id!==eventTarget).length?"Other unreversed payments remain; do not unlock the number.":reversalRule==="Keep locked pending owner approval"?"The number remains locked pending owner approval.":"No other unreversed payment remains under this selected rule."}`} needReason danger confirm="Record event reversal" onCancel={()=>{setTarget("");setEventTarget("");setConfirmedAction(null)}} onDone={commit}/>}
    {unlockTarget&&<Confirm title="Approve collection-number unlock?" body="This owner approval changes the lock state only. It is available only when no unreversed payout payment remains. The reversed payment stays in history and this record correction does not mean cash was returned." needReason confirm="Approve unlock" onCancel={()=>setUnlockTarget("")} onDone={()=>{const row=records.find(item=>item.membershipId===unlockTarget);if(!row||row.events.some(event=>!event.reversed)){setNotice("Unlock blocked: an unreversed payout payment still exists.");setUnlockTarget("");return}setRecords(rows=>rows.map(item=>item.membershipId===unlockTarget?{...item,ownerUnlockApproved:true}:item));setNotice("Owner approval recorded locally. The normal selected lock threshold is recalculated; payout history remains unchanged.");setUnlockTarget("")}}/>}
    {selected&&!confirmedAction&&<div className="ajo-native-dialog-placeholder" ref={paymentForm} tabIndex={-1} aria-label={`Payment review for ${selected.member}`}><section className="ajo-card ajo-section"><PageTitle title={`Confirm payout · ${selected.member}`}/><div className="ajo-form-row"><label className="ajo-field"><span>Actual amount paid (₦)</span><input type="number" min="1" step="1" max={remaining} value={amount} onChange={e=>setAmount(e.target.value)}/></label><div className="ajo-field"><span>Balance check</span><div className="ajo-form-card">Remaining {money(remaining)} · amount cannot exceed this balance.</div></div></div>
      {payoutMode==="Full payout only"&&Number(amount)!==remaining&&<p className="ajo-error-text">Full-only rule requires exactly {money(remaining)}. Partial events are blocked.</p>}
      <label className="ajo-list-row ajo-permission"><span>I have checked the contribution shortfall warning and the actual external payout amount.</span><input type="checkbox" checked={shortfallAck} onChange={e=>setShortfallAck(e.target.checked)}/></label>
      <div className="ajo-actions"><Button kind="secondary" onClick={()=>setTarget("")}>Cancel</Button><Button disabled={!canAct||!shortfallAck||!Number.isInteger(Number(amount))||Number(amount)<=0||Number(amount)>remaining||(payoutMode==="Full payout only"&&Number(amount)!==remaining)||!!selected.overdueClearanceRequired} onClick={submitPayment}>Review payment</Button></div>
    </section></div>}
  </AppShell>;
}
