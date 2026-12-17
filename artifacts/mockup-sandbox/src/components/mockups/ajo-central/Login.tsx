import "./_group.css";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { BASE, Button, PreviewBanner } from "./_shared/ajo-shared";

export function Login(){
  return <main className="ajo-app ajo-login-wrap">
    <section className="ajo-login-side">
      <div className="ajo-brand">
        <span className="ajo-brand-mark">A</span>
        <span><span className="ajo-brand-name">AJO CENTRAL</span><span className="ajo-brand-tag">Smarter Ajo Management</span></span>
      </div>
      <div>
        <div className="ajo-small-caps">A quieter way to run your ajo</div>
        <h1 className="ajo-login-title">Your groups, in good order.</h1>
        <p>Keep track of contributions, collection turns and the people who make your savings circle work.</p>
      </div>
      <div className="ajo-footnote">Illustrative interface preview · Not a real account system</div>
    </section>
    <section className="ajo-login-form-area">
      <div className="ajo-login-card">
        <PreviewBanner/>
        <div className="ajo-stat-icon" style={{marginBottom:18}}><ShieldCheck size={20}/></div>
        <h1>Welcome back</h1>
        <p className="ajo-subtitle" style={{marginBottom:24}}>This prototype has no sign-in or real credentials. Enter the demo to explore the screens.</p>
        <Button style={{width:"100%"}} icon={<ArrowRight size={17}/>} onClick={()=>window.location.assign(BASE+"Dashboard")}>Enter demo preview</Button>
        <a href={BASE+"Dashboard"} className="ajo-btn secondary" style={{width:"100%",marginTop:10}}>Open dashboard</a>
        <Button kind="secondary" style={{width:"100%",marginTop:10}} onClick={()=>window.location.reload()}>Reset demo</Button>
        <div className="ajo-divider"/>
        <div className="ajo-footnote">All figures and actions are illustrative. They reset when this page reloads. No password is requested or stored.</div>
      </div>
    </section>
  </main>
}
