import { Link } from 'wouter';
import { CalendarDays, LockKeyhole, ReceiptText, WalletCards } from 'lucide-react';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

const steps = [
  { icon: ReceiptText, title: 'Write down money only when it reaches you', text: 'Each contribution is recorded by hand after you check your account or cash. Extra money stays as visible credit. Short money is never marked as paid.' },
  { icon: CalendarDays, title: 'Know who collects, and when', text: 'Collection numbers are set by you. Two people can share a number and split the pot equally. Dates you choose stay as you chose them.' },
  { icon: WalletCards, title: 'Pay out with the sums shown plainly', text: 'Gross, organiser fee and the cash to hand over are shown before anything is saved. Mistakes are corrected with a reason, never erased.' },
];

export default function Landing() {
  return (
    <div className="ajo-app">
      <div className="ajo-login-wrap" style={{ minHeight: '78dvh' }}>
        <section className="ajo-login-side" style={{ display: 'flex' }}>
          <div className="ajo-brand" style={{ padding: 0 }}>
            <img src={`${basePath}/logo.svg`} alt="" width={44} height={44} />
            <span><span className="ajo-brand-name" style={{ display: 'block' }}>AJO CENTRAL</span><span className="ajo-brand-tag" style={{ display: 'block' }}>Savings group book</span></span>
          </div>
          <div>
            <h1 className="ajo-login-title" data-testid="text-landing-title">Every contribution, every turn, written down properly.</h1>
            <p>A careful record book for running ajo and esusu groups in naira. You confirm every receipt and payout yourself. Nothing moves money for you.</p>
          </div>
          <p className="ajo-footnote" style={{ fontSize: 13 }}>Times follow Lagos. Amounts are kept to the exact kobo.</p>
        </section>
        <section className="ajo-login-form-area">
          <div className="ajo-login-card">
            <div className="ajo-small-caps">Invite only</div>
            <h2 style={{ font: "600 30px/1.15 'Newsreader', serif", margin: '8px 0 10px' }}>Open your savings book</h2>
            <p className="ajo-subtitle" style={{ marginBottom: 20 }}>Sign in with the email address the owner invited. If you have not been invited, creating an account will not show any records.</p>
            <div className="ajo-form">
              <Link href="/sign-in" className="ajo-btn" data-testid="link-sign-in">Sign in with email</Link>
              <Link href="/sign-up" className="ajo-btn secondary" data-testid="link-sign-up">I was invited: create my password</Link>
            </div>
            <div className="ajo-notice" style={{ marginTop: 20 }}><LockKeyhole size={18} style={{ flexShrink: 0 }} /><span>Forgot your password? Use the reset option on the sign-in page. The owner will never ask you to share a password.</span></div>
          </div>
        </section>
      </div>
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '56px 22px 80px' }}>
        <div className="ajo-small-caps">How the book works</div>
        <h2 style={{ font: "600 clamp(1.6rem,3vw,2.2rem)/1.2 'Newsreader', serif", margin: '8px 0 26px', maxWidth: 620 }}>Plain records you can read aloud to a member.</h2>
        <div className="ajo-card">
          <div className="ajo-list">
            {steps.map((s, i) => (
              <div className="ajo-list-row" key={s.title} style={{ alignItems: 'flex-start', justifyContent: 'flex-start', gap: 18 }}>
                <span className="ajo-stat-icon" style={{ flexShrink: 0 }}><s.icon size={19} /></span>
                <div><div className="ajo-small-caps">Step {i + 1}</div><div className="ajo-row-title" style={{ fontSize: 18, marginTop: 4 }}>{s.title}</div><p className="ajo-row-detail" style={{ fontSize: 15 }}>{s.text}</p></div>
              </div>
            ))}
          </div>
        </div>
        <div className="ajo-grid two ajo-section">
          <div className="ajo-card"><h3>Written statuses, not just colours</h3><div className="ajo-actions"><span className="ajo-status good">Paid</span><span className="ajo-status warn">Held, top-up needed</span><span className="ajo-status bad">Overdue</span></div><p className="ajo-row-detail">Green, yellow and red always come with words, so the meaning is clear on any screen.</p></div>
          <div className="ajo-card"><h3>Access by invitation</h3><p className="ajo-row-detail">The owner decides who can see each group and what they may do. Staff only see the groups they are given.</p></div>
        </div>
      </section>
    </div>
  );
}
