import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Activity, ArrowDownToLine, Banknote, CalendarDays, Check, ChevronRight, CircleHelp, ClipboardList, Clock3, FileText, Home, LayoutGrid, LockKeyhole, MoreHorizontal, Plus, Search, Settings, ShieldCheck, Users, WalletCards, X } from "lucide-react";

export const BASE = "/__mockup/preview/ajo-central/";
export const DEMO_TODAY = "2026-06-10";
export const demoPages = [
  ["Login","Login"],["Dashboard","Dashboard"],["Groups","Groups"],["GroupForm","Group form"],["GroupDetails","Group details"],["GroupMembers","Group members"],["MemberForm","Member form"],["CollectionNumbers","Collection numbers"],["Payments","Payments"],["AdvancePayment","Advance payment"],["ContributionHistory","Contribution history"],["CollectionCalendar","Collection calendar"],["Payouts","Payouts"],["MemberProfile","Member profile"],["Reports","Reports"],["ActivityHistory","Activity history"],["Administrators","Administrators"],["Settings","Settings"],["States","States"],
] as const;
const iconFor: Record<string, typeof Home> = { Dashboard:Home, Groups:LayoutGrid, GroupForm:Plus, GroupDetails:FileText, GroupMembers:Users, MemberForm:Plus, CollectionNumbers:ClipboardList, Payments:Banknote, AdvancePayment:ArrowDownToLine, ContributionHistory:Clock3, CollectionCalendar:CalendarDays, Payouts:WalletCards, MemberProfile:Users, Reports:FileText, ActivityHistory:Activity, Administrators:ShieldCheck, Settings:Settings, States:CircleHelp };
const subtitles: Record<string,string> = {
  Dashboard:"A clear view of what needs your attention today.",Groups:"Keep each savings group organised in one place.",GroupForm:"Set up the group details carefully. Changes apply going forward.",
  GroupDetails:"The people, collection plan and money position for this group.",GroupMembers:"Each person can have a separate membership in another group.",
  MemberForm:"Add or update a membership without removing past records.",CollectionNumbers:"Assign turns by hand. A shared number means an expected split.",
  Payments:"Confirm money only after checking that it reached you.",AdvancePayment:"One receipt can cover several upcoming contribution dates.",
  ContributionHistory:"Receipts and allocations stay visible, including reversals.",CollectionCalendar:"See who is due to collect, grouped by number and date.",
  Payouts:"Track money paid out separately from contributions received.",MemberProfile:"One person may have different memberships and histories.",
  Reports:"Illustrative summaries only; choose the correct date basis.",ActivityHistory:"A read-only example of the changes worth keeping.",
  Administrators:"Permission examples only. This preview does not enforce access.",Settings:"Business preferences and future security concepts.",
  States:"Reference states for messages, errors and important decisions.",
};
const money = (n:number) => `₦${Math.round(n).toLocaleString("en-NG")}`;
function Link({href,children,className,onClick,style}:{href:string,children:ReactNode,className?:string,onClick?:()=>void,style?:CSSProperties}) { return <a href={href} className={className} onClick={onClick} style={style}>{children}</a>; }

export function AppShell({name,children}:{name:string,children:ReactNode}) {
  const [indexOpen,setIndexOpen] = useState(false);
  const isLogin = name === "Login";
  const navItems = [["Dashboard","Home"],["Groups","Groups"],["Payments","Payments"],["CollectionCalendar","Collections"]] as const;
  return <div className="ajo-app">
    {!isLogin && <div className="ajo-layout">
      <aside className="ajo-sidebar">
        <Link href={BASE+"Dashboard"} className="ajo-brand"><span className="ajo-brand-mark">A</span><span><span className="ajo-brand-name">AJO CENTRAL</span><span className="ajo-brand-tag">Smarter Ajo Management</span></span></Link>
        <nav className="ajo-nav" aria-label="Main navigation"><div className="ajo-nav-label">Your business</div>{navItems.map(([key,label])=>{const Icon=iconFor[key];return <Link key={key} href={BASE+key} className={name===key?"active":""}><Icon size={18}/>{label}</Link>})}</nav>
        <button className="ajo-btn secondary" onClick={()=>setIndexOpen(true)}><MoreHorizontal size={17}/>All screens</button>
        <button className="ajo-btn secondary" onClick={()=>window.location.reload()}><X size={16}/>Reset demo</button>
        <div className="ajo-preview-note"><b>Design preview</b><br/>Illustrative actions reset on reload. Nothing is saved.</div>
      </aside>
      <main className="ajo-main">
        <header className="ajo-topbar"><div className="ajo-breadcrumb">Ajo Central <ChevronRight size={13}/>{demoPages.find(p=>p[0]===name)?.[1]||name}</div><div className="ajo-top-actions"><span className="ajo-role">Preview mode</span><button className="ajo-icon-btn" aria-label="Open screen index" onClick={()=>setIndexOpen(true)}><MoreHorizontal size={20}/></button></div></header>
        <div className="ajo-heading-row"><div><h1>{demoPages.find(p=>p[0]===name)?.[1]||name}</h1><p className="ajo-subtitle">{subtitles[name]}</p></div></div>
        <div className="ajo-content"><PreviewBanner/>{children}</div>
      </main>
      <nav className="ajo-mobile-nav" aria-label="Mobile navigation">
        {navItems.map(([key,label])=>{const Icon=iconFor[key];return <Link key={key} href={BASE+key} className={name===key?"active":""}><Icon/><span>{label}</span></Link>})}
        <button onClick={()=>setIndexOpen(true)}><MoreHorizontal/><span>More</span></button>
      </nav>
    </div>}
    {isLogin && children}
    {indexOpen&&<ScreenIndex onClose={()=>setIndexOpen(false)}/>}
  </div>;
}
function ScreenIndex({onClose}:{onClose:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal()},[]);
  const close=()=>{ref.current?.close();onClose()};
  return <dialog ref={ref} className="ajo-native-dialog" aria-labelledby="screen-index-title" onCancel={e=>{e.preventDefault();close()}}>
    <section className="ajo-dialog-inner ajo-index"><div className="ajo-section-head"><h2 id="screen-index-title">All Ajo Central screens</h2><button className="ajo-icon-btn" onClick={close} aria-label="Close screen index"><X/></button></div>
      <div className="ajo-index-list">{demoPages.map(([key,label])=><Link key={key} href={BASE+key} className="ajo-btn secondary">{label}</Link>)}</div>
      <div className="ajo-dialog-actions"><Button kind="secondary" onClick={()=>window.location.reload()}>Reset demo</Button><Button onClick={close}>Close</Button></div>
    </section>
  </dialog>;
}

export function PreviewBanner(){return <div className="ajo-preview-banner"><ShieldCheck size={17}/><span><b>Design preview only.</b> Figures and actions are illustrative, local to this screen, and reset when it reloads. No real records are saved.</span></div>}
export function Status({kind="good",children}:{kind?:"good"|"warn"|"bad"|"neutral",children:string}) {return <span className={`ajo-status ${kind}`}>{children}</span>}
export function Button({children,onClick,kind="primary",icon,disabled,type="button",small,style}:{children:ReactNode,onClick?:()=>void,kind?:"primary"|"secondary"|"soft"|"danger",icon?:ReactNode,disabled?:boolean,type?:"button"|"submit",small?:boolean,style?:CSSProperties}) {return <button type={type} disabled={disabled} style={style} className={`ajo-btn ${kind==="primary"?"":kind} ${small?"small":""}`} onClick={onClick}>{icon}{children}</button>}
export function Confirm({title,body,confirm="Confirm",danger=false,onDone,onCancel,needReason=false}:{title:string,body:string,confirm?:string,danger?:boolean,onDone:(reason:string)=>void,onCancel:()=>void,needReason?:boolean}) {
  const dialogRef=useRef<HTMLDialogElement>(null); const previousFocus=useRef<HTMLElement|null>(null); const [reason,setReason]=useState("");
  useEffect(()=>{previousFocus.current=document.activeElement as HTMLElement|null;const dialog=dialogRef.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();if(previousFocus.current?.isConnected)previousFocus.current.focus()}},[]);
  const cancel=()=>{dialogRef.current?.close();onCancel()};
  const done=()=>{dialogRef.current?.close();onDone(reason)};
  return <dialog ref={dialogRef} className="ajo-native-dialog" aria-labelledby="confirm-title" onCancel={e=>{e.preventDefault();cancel()}}>
    <section className="ajo-dialog-inner"><h2 id="confirm-title">{title}</h2><p>{body}</p>{needReason&&<div className="ajo-field"><label htmlFor="confirm-reason">Reason (required)</label><textarea id="confirm-reason" value={reason} onChange={e=>setReason(e.target.value)} autoFocus placeholder="Explain what happened"/></div>}
      <div className="ajo-dialog-actions"><Button kind="secondary" onClick={cancel}>Cancel</Button><Button kind={danger?"danger":"primary"} disabled={needReason&&reason.trim().length<4} onClick={done}>{confirm}</Button></div>
    </section>
  </dialog>;
}
export function PageTitle({title,detail}:{title:string,detail?:string}){return <div className="ajo-section-head"><div><h2>{title}</h2>{detail&&<p className="ajo-help" style={{margin:0}}>{detail}</p>}</div></div>}
export function Metric({label,value,foot,icon}:{label:string,value:string,foot:string,icon:ReactNode}){return <section className="ajo-card"><div className="ajo-stat"><div><div className="ajo-stat-label">{label}</div><div className="ajo-stat-value">{value}</div><div className="ajo-stat-foot">{foot}</div></div><div className="ajo-stat-icon">{icon}</div></div></section>}
export function SearchBar({placeholder="Search by name",value,onChange}:{placeholder?:string,value:string,onChange:(v:string)=>void}){return <div style={{position:"relative",flex:"1 1 210px"}}><Search size={17} style={{position:"absolute",left:12,top:14,color:"#748078"}}/><input className="ajo-search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>onChange(e.target.value)} style={{paddingLeft:38}}/></div>}
export function GroupCard({name,amount,period,members,status="Active"}:{name:string,amount:number,period:string,members:number,status?:string}){return <Link href={BASE+"GroupDetails"} className="ajo-card" style={{display:"block"}}><div className="ajo-list-row" style={{paddingTop:0}}><div className="ajo-row-main"><div className="ajo-row-title">{name}</div><div className="ajo-row-detail">{money(amount)} {period.toLowerCase()} · {members} memberships</div></div><Status kind={status==="Active"?"good":"warn"}>{status}</Status></div></Link>}
export function IllustrativeData(){return <div className="ajo-notice warn"><CircleHelp size={18}/><div><b>Confirmed owner choices are included below.</b> Examples are not live policies. Rounding, funding and equality adjustments, receipt-cancellation semantics, and some calendar edge cases still need decisions before real use.</div></div>}
export function StaffModeNotice({on,setOn}:{on:boolean,setOn:(value:boolean)=>void}) {return <div className="ajo-card ajo-staff-bar"><div><b>Staff preview mode</b><div className="ajo-row-detail">{on?"Assigned group: Market Women only. Financial actions are blocked here.":"Owner preview. This is a visual role example, not access control."}</div></div><Button kind="secondary" small onClick={()=>setOn(!on)}>{on?"Switch to owner preview":"Switch to staff preview"}</Button></div>}
export {money};
