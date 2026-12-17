import { useMemo, useState } from "react";
import { CalendarDays, CircleAlert, LockKeyhole } from "lucide-react";
import { Button, Confirm, PageTitle, Status, money } from "./ajo-shared";

type Props={mode:"settings"|"operations"};
const dateText=(value:string)=>new Date(`${value}T12:00:00`).toLocaleDateString("en-NG",{day:"numeric",month:"short",year:"numeric"});
const moneyExact=(value:number)=>`₦${value.toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2})}`;
const shiftedDate=(value:string,days:number)=>{const date=new Date(`${value}T12:00:00`);date.setDate(date.getDate()+days);return date.toISOString().slice(0,10)};

export function GroupPolicyPanels({mode}:Props){
  const [separate,setSeparate]=useState(false);
  const [collectionSchedule,setCollectionSchedule]=useState("Every 2 contribution periods");
  const [basis,setBasis]=useState("Before fees");
  const [advanceRule,setAdvanceRule]=useState("Oldest unpaid dates first");
  const [feeType,setFeeType]=useState("Fixed Naira");
  const [feeAmount,setFeeAmount]=useState("500");
  const [feeMethod,setFeeMethod]=useState("Deduct from payout");
  const [feeFrequency,setFeeFrequency]=useState("Once per member per cycle");
  const [exception,setException]=useState("500");
  const [exceptionCheck,setExceptionCheck]=useState(false);
  const [payoutMode,setPayoutMode]=useState("Full payout only");
  const [lockRule,setLockRule]=useState("After first payment");
  const [reversalRule,setReversalRule]=useState("Keep locked pending owner approval");
  const [pauseChoice,setPauseChoice]=useState("Keep dates unchanged");
  const [paused,setPaused]=useState(false);
  const [pauseDialog,setPauseDialog]=useState(false);
  const [effective,setEffective]=useState("2026-06-19");
  const [newAmount,setNewAmount]=useState("6000");
  const [prepaid,setPrepaid]=useState("Keep old covered amounts");
  const [pauseStart,setPauseStart]=useState("2026-06-12");
  const [resumeDate,setResumeDate]=useState("2026-06-19");
  const [renewComplete,setRenewComplete]=useState(false);
  const [renewStarted,setRenewStarted]=useState(false);
  const [renewAck,setRenewAck]=useState(false);
  const [renewDialog,setRenewDialog]=useState(false);
  const [creditDecision,setCreditDecision]=useState("");
  const [carryLinked,setCarryLinked]=useState(false);
  const [creditReason,setCreditReason]=useState("");
  const [refundAmount,setRefundAmount]=useState("500");
  const [refundPaid,setRefundPaid]=useState(false);
  const [approvedRefundAmount,setApprovedRefundAmount]=useState<number|null>(null);
  const [refundDialog,setRefundDialog]=useState(false);
  const expectedPot=50000, members=10;
  const numericFee=Number(feeAmount);
  const rawPercentFeeKobo=2500000*numericFee/100;
  const fee=feeType==="Fixed Naira"?numericFee||0:rawPercentFeeKobo/100;
  const occurrences=feeFrequency==="Once per member per cycle"?1:5;
  const feeTotalPerMember=fee*occurrences;
  const cycleFee=feeTotalPerMember*members;
  const separateFeeUnresolved=feeMethod==="Collect separately"&&basis==="After fees";
  const feeGrossExample=25000;
  const individualNet=feeGrossExample-feeTotalPerMember, exceptionTotal=(Number(exception)||0)*occurrences;
  const exceptionNet=feeGrossExample-exceptionTotal;
  const feeValid=feeAmount.trim()!==""&&Number.isFinite(numericFee)&&numericFee>=0&&individualNet>=0&&(feeType==="Fixed Naira"?Number.isInteger(numericFee):numericFee<=100&&Number.isInteger(rawPercentFeeKobo));
  const feeOccurrenceLabel=feeType==="Percentage of scheduled gross payout"&&!Number.isInteger(rawPercentFeeKobo)?`${rawPercentFeeKobo} kobo · fractional, blocked`:moneyExact(fee);
  const exceptionValid=exception.trim()!==""&&Number.isInteger(Number(exception))&&Number(exception)>=0&&Number(exception)<=25000&&exceptionTotal<=feeGrossExample;
  const nextAmount=Number(newAmount),amountValid=Number.isInteger(nextAmount)&&nextAmount>0&&effective>"2026-06-10";
  const equalityValid=feeValid&&exceptionValid&&!separateFeeUnresolved&&(basis==="Before fees"||individualNet===exceptionNet);
  const effectivePrepaidAffected=effective<="2026-06-19";
  const refundNumeric=Number(refundAmount),refundValid=Number.isFinite(refundNumeric)&&refundNumeric>0&&refundNumeric<=500&&Number.isInteger(refundNumeric);
  const mapped=useMemo(()=>{
    const sameDates=["2026-06-05","2026-06-12","2026-06-19","2026-06-26","2026-07-03"];
    const pairDates=[
      ["2026-06-05","2026-06-12"],["2026-06-19","2026-06-26"],["2026-07-03","2026-07-10"],
      ["2026-07-17","2026-07-24"],["2026-07-31","2026-08-07"],
    ];
    const rows=!separate?sameDates.map((date,index)=>({date,turn:index+1,contributionDates:[date],pot:expectedPot})):
      collectionSchedule==="Every 2 contribution periods"?pairDates.map((contributionDates,index)=>({date:contributionDates[1],turn:index+1,contributionDates,pot:expectedPot*2})):
      ["2026-06-12","2026-07-12","2026-08-12","2026-09-12","2026-10-12"].map((date,index)=>({date,turn:index+1,contributionDates:[],pot:0}));
    return rows;
  },[separate,collectionSchedule]);
  const pauseDaysRaw=Math.round((new Date(`${resumeDate}T12:00:00`).getTime()-new Date(`${pauseStart}T12:00:00`).getTime())/86400000);
  const pauseDays=Number.isFinite(pauseDaysRaw)?Math.max(0,pauseDaysRaw):0;
  const pauseRangeValid=resumeDate>pauseStart;
  const commitPause=()=>{if(!pauseRangeValid)return;setPaused(true);setPauseDialog(false)};
  return <div className="ajo-section">
    {mode==="settings"?<>
      <section className="ajo-card"><PageTitle title="Owner group rules" detail="Illustrative settings only. No fee amount or rate has been approved."/>
        <details className="ajo-policy-details" open><summary>Schedules and expected pots</summary>
          <div className="ajo-form-row ajo-section">
            <label className="ajo-field"><span>Schedule relationship</span><select value={separate?"Separate schedules":"Same schedule"} onChange={e=>setSeparate(e.target.value==="Separate schedules")}><option>Same schedule</option><option>Separate schedules</option></select></label>
            {separate&&<label className="ajo-field"><span>Collection schedule</span><select value={collectionSchedule} onChange={e=>setCollectionSchedule(e.target.value)}><option>Every 2 contribution periods</option><option>Monthly · date review required</option></select></label>}
          </div>
          <div className="ajo-table-wrap"><table className="ajo-table"><thead><tr><th>Turn</th><th>Expected collection</th><th>Contribution dates included</th><th>Expected pot</th><th>Expected share each · 2 recipients</th></tr></thead><tbody>{mapped.map(row=><tr key={row.turn}><td>{row.turn}</td><td>{dateText(row.date)}</td><td>{row.contributionDates.length?row.contributionDates.map(dateText).join(" + "):"Monthly mapping not confirmed"}</td><td className="money">{row.pot?money(row.pot):"Pending review"}</td><td className="money">{row.pot?money(row.pot/2):"Pending review"}</td></tr>)}</tbody></table></div>
          <p className="ajo-help">{separate&&collectionSchedule.startsWith("Monthly")?"Monthly calendar and contribution-to-pot mapping need review; expected pots are not approved and the schedule must not be activated.":"Dates and expected pots are deterministic illustrations. Each mapped period is counted once; review irregular periods before real use."}</p>
        </details>
        <details className="ajo-policy-details"><summary>Equal payouts and organiser fees</summary>
          <div className="ajo-form-row ajo-section">
            <label className="ajo-field"><span>Equality basis</span><select value={basis} onChange={e=>{setBasis(e.target.value);setExceptionCheck(false)}}><option>Before fees</option><option>After fees</option></select></label>
            <label className="ajo-field"><span>Fee type · illustrative</span><select value={feeType} onChange={e=>{setFeeType(e.target.value);setExceptionCheck(false)}}><option>Fixed Naira</option><option>Percentage of scheduled gross payout</option></select></label>
          </div>
          <div className="ajo-form-row">
            <label className="ajo-field"><span>{feeType==="Fixed Naira"?"Illustrative fee per occurrence (₦)":"Illustrative fee rate (%)"}</span><input type="number" min="0" max={feeType==="Fixed Naira"?25000:100} step={feeType==="Fixed Naira"?1:"any"} value={feeAmount} onChange={e=>{setFeeAmount(e.target.value);setExceptionCheck(false)}}/><small>Example only — no live amount/rate is approved. Percentage calculations yielding fractional kobo are blocked.</small></label>
            <label className="ajo-field"><span>How fee is collected</span><select value={feeMethod} onChange={e=>{setFeeMethod(e.target.value);setExceptionCheck(false)}}><option>Deduct from payout</option><option>Collect separately</option></select></label>
          </div>
          <div className="ajo-form-row ajo-section">
            <label className="ajo-field"><span>Fee frequency</span><select value={feeFrequency} onChange={e=>{setFeeFrequency(e.target.value);setExceptionCheck(false)}}><option>Once per member per cycle</option><option>Every contribution period</option></select></label>
            <label className="ajo-field"><span>Individual exception per occurrence (₦)</span><input type="number" min="0" max={25000/occurrences} value={exception} onChange={e=>{setException(e.target.value);setExceptionCheck(false)}}/></label>
          </div>
          <div className={`ajo-notice ${!feeValid||!exceptionValid||separateFeeUnresolved||basis==="After fees"&&!equalityValid?"warn":""}`}><CircleAlert size={18}/><span>Fee illustration is independent of the selected schedule: one member's illustrative gross payout is ₦25,000. Fee per occurrence {feeOccurrenceLabel} × {occurrences} occurrence(s) = total fee {feeValid?moneyExact(feeTotalPerMember):"Blocked"} per member; illustrative net {feeValid?moneyExact(individualNet):"Blocked · deduction exceeds gross or rate is invalid"}. Across 10 members the cycle fee total is {feeValid?moneyExact(cycleFee):"Blocked"}. Exception total: {moneyExact(Number(exception)||0)} × {occurrences} = {moneyExact(exceptionTotal)}; net {exceptionValid?moneyExact(exceptionNet):"Blocked · exception exceeds gross payout"}. {feeMethod==="Deduct from payout"?"Fees shown are deductions from payout in this separate example.":"Fee collection is separate from payout."} No extra fee is charged per receipt.{!feeValid?" Rate is out of range or percentage yields fractional kobo; this fee calculation is blocked.":""}{separateFeeUnresolved?" After-fee equality with separately collected fees is unresolved; no pass or activation is available.":""}</span></div>
          <div className="ajo-actions ajo-section"><Button kind="secondary" disabled={!feeValid||!exceptionValid} onClick={()=>setExceptionCheck(true)}>Check member exception against equality</Button>{exceptionCheck&&<Status kind={separateFeeUnresolved?"warn":equalityValid?"good":"bad"}>{separateFeeUnresolved?"Pending · separate-fee equality example unresolved":equalityValid?basis==="Before fees"?"Pass · before-fee equality":"Pass · after-fee equality":"Blocked · conflicting, fractional-kobo, or out-of-range fee"}</Status>}</div>
          {basis==="After fees"&&!equalityValid&&exceptionCheck&&<p className="ajo-error-text">Blocked: the selected basis cannot be verified for this example or the exception gives a different net payout. No balancing payment is invented.</p>}
          <p className="ajo-help">Percentage fractional-kobo outcomes and after-fee equality with separate fee collection remain pending approval.</p>
        </details>
        <details className="ajo-policy-details"><summary>Advance, payout and number-lock rules</summary>
          <div className="ajo-form-row ajo-section">
            <label className="ajo-field"><span>Advance allocation</span><select value={advanceRule} onChange={e=>setAdvanceRule(e.target.value)}><option>Oldest unpaid dates first</option><option>Operator-selected unpaid dates</option></select></label>
            <label className="ajo-field"><span>Payout completion</span><select value={payoutMode} onChange={e=>setPayoutMode(e.target.value)}><option>Full payout only</option><option>Instalments allowed</option></select></label>
          </div>
          <div className="ajo-form-row">
            <label className="ajo-field"><span>Number locks</span><select value={lockRule} onChange={e=>setLockRule(e.target.value)}><option>After first payment</option><option>After full payment</option></select></label>
            <label className="ajo-field"><span>After payout reversal</span><select value={reversalRule} onChange={e=>setReversalRule(e.target.value)}><option>Keep locked pending owner approval</option><option>Unlock when no recorded payout remains</option></select></label>
          </div>
          {payoutMode==="Instalments allowed"&&<div className="ajo-notice warn ajo-section"><CircleAlert size={18}/><span>Instalment example uses no fee deduction. Fee treatment across instalments is unresolved, so deductions are blocked in that scenario.</span></div>}
          <p className="ajo-help">Selected demo rule: {advanceRule}; numbers lock {lockRule.toLowerCase()}. Settings shown here do not secure or authorise actions.</p>
        </details>
      </section>
      <section className="ajo-card ajo-section"><PageTitle title="Future contribution amount change" detail="Owner review · effective prospectively only."/>
        <div className="ajo-form-row"><label className="ajo-field"><span>New amount (₦)</span><input type="number" min="1" value={newAmount} aria-invalid={!amountValid} onChange={e=>setNewAmount(e.target.value)}/></label><label className="ajo-field"><span>Effective contribution date</span><input type="date" value={effective} aria-invalid={!amountValid} onChange={e=>setEffective(e.target.value)}/></label></div>
        <label className="ajo-field ajo-section"><span>Prepaid 19 Jun period</span><select value={prepaid} disabled={!effectivePrepaidAffected} onChange={e=>setPrepaid(e.target.value)}><option>Keep old covered amounts</option><option>Adjust future coverage to new amount</option></select></label>
        {amountValid?<div className="ajo-notice ajo-section"><CalendarDays size={18}/><span>Before: 10 members × ₦5,000 = ₦50,000 expected pot; with 2 recipients, ₦25,000 gross share each. After {effective}: 10 × {money(nextAmount)} = {money(nextAmount*10)} expected pot; illustrative share {money(nextAmount*5)} each. Prepaid 19 Jun {effectivePrepaidAffected?prepaid==="Keep old covered amounts"?`remains covered at ${money(5000)}`:`would follow ${money(nextAmount)}; top-up/decrease handling is pending`:"is before the selected effective date and remains covered at ₦5,000 regardless of this choice"}. Expected payout/equality impact needs owner review; no completed payout or earlier receipt changes.</span></div>:<div className="ajo-notice warn ajo-section">Enter a positive whole-naira amount and a future effective date to see a valid before/after preview. No proposal is applied.</div>}
        <div className="ajo-notice warn ajo-section">This preview does not apply the amount change. The payout/equality plan is pending; top-up, decrease-to-credit and refund cases remain blocked until an approved example exists.</div>
        <Button kind="secondary" disabled>Pending owner payout/equality review</Button>
      </section>
    </>:<>
      <div className="ajo-grid two">
        <section className="ajo-card"><PageTitle title="Pause or resume group" detail="Owner chooses what happens to future dates."/><Status kind={paused?"warn":"good"}>{paused?"Paused":"Active"}</Status>
          <div className="ajo-form-row ajo-section"><label className="ajo-field"><span>Illustrative pause begins</span><input type="date" value={pauseStart} onChange={e=>setPauseStart(e.target.value)} disabled={paused}/></label><label className="ajo-field"><span>Illustrative resume date</span><input type="date" value={resumeDate} onChange={e=>setResumeDate(e.target.value)} disabled={paused}/></label></div>
          <label className="ajo-field ajo-section"><span>Future date choice</span><select value={pauseChoice} onChange={e=>setPauseChoice(e.target.value)} disabled={paused}><option>Keep dates unchanged</option><option>Shift future dates forward</option></select></label>
          <div className="ajo-notice ajo-section"><CalendarDays size={18}/><span>Demo pause period: {dateText(pauseStart)} to {dateText(resumeDate)} ({pauseDays} calendar days). Preview: future contribution and collection dates {pauseChoice==="Keep dates unchanged"?"stay on their scheduled dates":`shift by ${pauseDays} days; 12 Jun → ${dateText(shiftedDate("2026-06-12",pauseDays))}`}.</span></div>
          {!pauseRangeValid&&<p className="ajo-error-text">Choose a resume date after the pause date.</p>}
          <p className="ajo-help">Whether obligations accrue during a keep-dates pause and the effect on funded periods are unresolved. This dated example does not alter funded dates or arrears.</p>
          <Button kind={paused?"secondary":"primary"} disabled={!paused&&!pauseRangeValid} onClick={()=>paused?setPaused(false):setPauseDialog(true)}>{paused?"Resume preview":"Pause group"}</Button>
        </section>
        <section className="ajo-card"><PageTitle title="Cycle renewal" detail="A new cycle never starts automatically."/>
          <div className="ajo-notice warn"><LockKeyhole size={18}/><span>{renewStarted?"Owner confirmed the next cycle in this local example.":renewComplete?"Completed-cycle illustration: all members collected once.":"Current fixture is not complete: 2 members collected; 8 remain. Renewal is blocked."}</span></div>
          <Button kind="secondary" small onClick={()=>{setRenewComplete(value=>!value);setRenewStarted(false);setRenewAck(false);setRenewDialog(false);setCreditDecision("");setCarryLinked(false);setRefundPaid(false);setApprovedRefundAmount(null);setRefundDialog(false)}}>{renewComplete?"Return to active fixture":"Show completed-cycle local scenario"}</Button>
          {renewComplete&&<div className="ajo-section"><p><b>Owner review before start · no-fee demo terms</b></p><div className="ajo-table-wrap"><table className="ajo-table"><thead><tr><th>Collection date</th><th>Order / recipients</th><th>Expected pot</th><th>Gross each</th></tr></thead><tbody>{[
            ["12 Jun 2026","1 · Amina Bello + Grace Eze"],["19 Jun 2026","2 · Ngozi Okafor + Sarah Adeyemi"],["26 Jun 2026","3 · Bisi Lawal + Fatima Yusuf"],["3 Jul 2026","4 · Esther Nwosu + Chika Obi"],["10 Jul 2026","5 · Zainab Musa + Funmi Adebayo"],
          ].map(([date,people])=><tr key={date}><td>{date}</td><td>{people}</td><td>{money(50000)}</td><td>{money(25000)}</td></tr>)}</tbody></table></div>
            <div className="ajo-list"><div className="ajo-list-row"><span>Member count / contribution</span><b>10 · ₦5,000 weekly</b></div><div className="ajo-list-row"><span>Fees</span><b>No fee in this completed-cycle demo</b></div><div className="ajo-list-row"><span>Old balances</span><b>Debt and credit stay separate</b></div></div>
            <label className="ajo-list-row ajo-permission"><span>I reviewed these illustrative members, order, dates, amount and no-fee terms; this is a local-only scenario.</span><input type="checkbox" checked={renewAck} onChange={e=>setRenewAck(e.target.checked)} disabled={renewStarted}/></label>
            <Button disabled={!renewAck||renewStarted} onClick={()=>setRenewDialog(true)}>{renewStarted?"Cycle start confirmed locally":"Review and confirm demo cycle start"}</Button>
          </div>}
          <p className="ajo-help">Only the completed-cycle local scenario can be confirmed. The active fixture remains blocked. Starting the demo creates a visible Cycle 2 destination; it does not move debt or credit automatically.</p>
        </section>
      </div>
      <section className="ajo-card ajo-section"><PageTitle title="Unused credit at cycle end" detail="Owner decision only; this does not move money."/>
        <div className="ajo-list-row"><div><b>Sarah Adeyemi · Market Women</b><div className="ajo-row-detail">Source credit ₦500 · separate from contribution debt · original receipt remains</div></div><Status kind={refundPaid||carryLinked?"good":"warn"}>{refundPaid?"External refund confirmed":carryLinked?"Linked to Cycle 2":"Decision needed"}</Status></div>
        <div className="ajo-list-row"><span>Available credit state</span><b>{refundPaid?money(500-(approvedRefundAmount||0)):money(500)} · historical source remains visible</b></div>
        <label className="ajo-field ajo-section"><span>Owner review reason</span><textarea value={creditReason} onChange={e=>setCreditReason(e.target.value)} placeholder="Explain the member's credit settlement choice"/></label>
        <label className="ajo-field ajo-section"><span>Proposed outside-app refund (₦) · cannot exceed illustrative ₦500 credit</span><input type="number" min="1" max="500" value={refundAmount} onChange={e=>{setRefundAmount(e.target.value);if(creditDecision==="Refund approved"){setCreditDecision("");setApprovedRefundAmount(null)}}} disabled={refundPaid||creditDecision==="Refund approved"}/></label>
        <div className="ajo-actions ajo-section"><Button kind="secondary" disabled={creditReason.trim().length<4||carryLinked||creditDecision==="Carry-forward approved"} onClick={()=>{setCreditDecision("Carry-forward approved");setRefundPaid(false)}}>Approve carry to next cycle in same group</Button><Button kind="secondary" disabled={creditReason.trim().length<4||!refundValid||refundPaid||creditDecision==="Refund approved"} onClick={()=>{setCreditDecision("Refund approved");setApprovedRefundAmount(refundNumeric);setRefundPaid(false)}}>Approve proposed external refund</Button></div>
        {creditDecision==="Carry-forward approved"&&<div className="ajo-notice ajo-section"><CalendarDays size={18}/><span>{renewStarted?"Cycle 2 exists. Link source credit to Sarah's Cycle 2 balance; this is not new receipt income.":"Carry approved, but no destination cycle exists yet. Source credit stays available and visible."}</span></div>}
        {creditDecision==="Carry-forward approved"&&renewStarted&&!carryLinked&&<Button kind="soft" onClick={()=>setCarryLinked(true)}>Link ₦500 source credit to Cycle 2</Button>}
        {carryLinked&&<div className="ajo-list-row"><span>Cycle 2 linked balance</span><b>₦500 · linked source credit, not fresh income</b></div>}
        {creditDecision==="Refund approved"&&<div className="ajo-notice warn ajo-section"><CircleAlert size={18}/><span>{money(refundNumeric)} refund approved only; no money has moved. Credit stays visible until the outside-app payment is actually confirmed.</span></div>}
        {creditDecision==="Refund approved"&&!refundPaid&&<Button kind="secondary" disabled={!approvedRefundAmount} onClick={()=>setRefundDialog(true)}>Confirm {money(approvedRefundAmount||0)} refund paid outside the app</Button>}
        {refundPaid&&<p className="ajo-help">The confirmed external settlement is recorded in this preview; original credit and approval remain in history. No transfer was made by the app.</p>}
      </section>
    </>}
    {pauseDialog&&<Confirm title="Pause Market Women?" body={`Illustrative pause: ${dateText(pauseStart)} through ${dateText(resumeDate)} (${pauseDays} days). Future dates ${pauseChoice==="Keep dates unchanged"?"stay as scheduled":`shift by ${pauseDays} days`}. Past payments and arrears stay unchanged. Pause accrual and already-funded future-period effects remain unresolved.`} confirm="Confirm local pause preview" onCancel={()=>setPauseDialog(false)} onDone={commitPause}/>}
    {renewDialog&&<Confirm title="Start the reviewed demo cycle?" body="This is a local-only completed-cycle illustration. It records the owner's confirmation of the shown five dates, member order, ₦5,000 contribution and no-fee terms; no real cycle or money movement is created." confirm="Confirm demo cycle start" onCancel={()=>setRenewDialog(false)} onDone={()=>{if(renewComplete&&renewAck)setRenewStarted(true);setRenewDialog(false)}}/>}
    {refundDialog&&<Confirm title="Confirm outside-app refund paid?" body={`Confirm that ${money(approvedRefundAmount||0)} was actually paid outside this app. This closes that portion of the visible credit settlement while retaining the original credit and settlement history.`} confirm="Confirm payment occurred" onCancel={()=>setRefundDialog(false)} onDone={()=>{if(creditDecision==="Refund approved"&&approvedRefundAmount!==null)setRefundPaid(true);setRefundDialog(false)}}/>}
    <p className="ajo-help ajo-section">Each preview screen has its own local state. Reload resets these demonstrations; nothing is shared or saved.</p>
  </div>;
}
