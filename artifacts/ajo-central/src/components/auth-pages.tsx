import { useState, type FormEvent, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { Link, Redirect, useLocation } from 'wouter';
import { CheckCircle2, LockKeyhole, MailCheck } from 'lucide-react';
import { Field } from '@/components/ajo';
import { firebaseAuth, useFirebaseAuth } from '@/lib/firebase-auth';
import { playFailureSound, playSoundEffect, SoundEffectsToggle } from '@/components/sound-effects';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function AuthFrame({ children, note }: { children: ReactNode; note: string }) {
  return (
    <div className="ajo-app ajo-operator-auth">
      <div className="ajo-login-wrap">
        <section className="ajo-login-side ajo-operator-side">
          <Link href="/" className="ajo-brand" style={{ padding: 0 }} data-testid="link-operator-auth-home">
            <img src={`${basePath}/logo.svg`} alt="" width={44} height={44} />
            <span><span className="ajo-brand-name" style={{ display: 'block' }}>AJO CENTRAL</span><span className="ajo-brand-tag" style={{ display: 'block' }}>Save together · grow together</span></span>
          </Link>
          <Link href="/member/sign-in" className="ajo-operator-member-shortcut" data-testid="link-member-sign-in-top">
            Member access <span>Phone + PIN</span><b aria-hidden="true">→</b>
          </Link>
          <div className="ajo-operator-story">
            <div className="ajo-operator-label"><span /> OPERATOR ACCESS</div>
            <h1 className="ajo-login-title">The group book,<br /><em>in good hands.</em></h1>
            <p>{note}</p>
            <div className="ajo-operator-art">
              <img src={`${basePath}/images/community-hero.jpg`} alt="A Nigerian savings group with a shared naira savings bag" />
              <span>For the people keeping every ajo record in order.</span>
            </div>
          </div>
          <p className="ajo-footnote ajo-operator-footnote" style={{ fontSize: 13 }}>Owner-controlled access. Email sign-in is for group operators.</p>
        </section>
        <section className="ajo-login-form-area ajo-operator-form-area">
          <div className="ajo-operator-form-kicker">
            <span>GROUP OPERATOR <i>·</i> SECURE SIGN-IN</span>
            <SoundEffectsToggle compact />
          </div>
          {children}
          <div className="ajo-member-switch">Here to check your own group record? <Link href="/member/sign-in" data-testid="link-member-sign-in">Member phone + PIN sign-in <span aria-hidden="true">→</span></Link></div>
        </section>
      </div>
    </div>
  );
}

function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="ajo-login-card">
      <div className="ajo-small-caps">AJO CENTRAL</div>
      <h2 style={{ font: "600 30px/1.15 'Newsreader', serif", margin: '8px 0 10px' }}>{title}</h2>
      {children}
    </div>
  );
}

function FirebaseSetupNotice() {
  return (
    <AuthFrame note="Sign-in is not ready yet. Ask the site owner to finish setting it up.">
      <AuthCard title="Sign-in is not configured">
        <div className="ajo-notice warn" role="status">
          The sign-in service needs to be connected to this site before anyone can sign in. No account details have been sent.
        </div>
      </AuthCard>
    </AuthFrame>
  );
}

function errorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/weak-password') return 'Use a stronger password with at least 8 characters.';
  if (code === 'auth/email-already-in-use') return 'This email already has an account. Sign in instead.';
  if (code === 'auth/too-many-requests') return 'There have been too many attempts. Wait a little and try again.';
  if (code === 'auth/network-request-failed') return 'Could not reach the sign-in service. Check your internet connection.';
  return 'We could not complete that request. Check the details and try again.';
}

function VerificationNotice() {
  const { user, refreshUser } = useFirebaseAuth();
  const [, setLocation] = useLocation();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const resend = async () => {
    if (!firebaseAuth?.currentUser) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await sendEmailVerification(firebaseAuth.currentUser);
      playSoundEffect('pending');
      setMessage('A new verification email has been sent.');
    } catch (e) {
      playFailureSound();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    setBusy(true);
    setError('');
    try {
      const refreshed = await refreshUser();
      if (refreshed?.emailVerified) { playSoundEffect('signin'); setLocation('/dashboard'); }
      else setMessage('The address is not verified yet. Open the verification email, then check again.');
    } catch (e) {
      playFailureSound();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!user) return <Redirect to="/sign-in" />;
  return (
    <AuthFrame note="Verify the email address you will use to sign in before the owner can approve access.">
      <AuthCard title="Check your email">
        <div className="ajo-notice"><MailCheck size={19} /><span>We sent a verification link to <b>{user.email}</b>. Verify that email before continuing.</span></div>
        {message && <div className="ajo-notice" role="status"><CheckCircle2 size={18} />{message}</div>}
        {error && <div className="ajo-notice error" role="alert">{error}</div>}
        <div className="ajo-actions" style={{ marginTop: 18 }}>
          <button className="ajo-btn" disabled={busy} onClick={check} data-testid="button-operator-verified">{busy ? 'Checking…' : 'I verified my email'}</button>
          <button className="ajo-btn secondary" disabled={busy} onClick={resend} data-testid="button-operator-resend-verification">Send another email</button>
          <button className="ajo-btn secondary" onClick={() => firebaseAuth && void signOut(firebaseAuth)} data-testid="button-operator-sign-out">Sign out</button>
        </div>
      </AuthCard>
    </AuthFrame>
  );
}

export function SignInPage() {
  const { user, loading, configured } = useFirebaseAuth();
  const auth = firebaseAuth;
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (loading) return <AuthFrame note="Checking your sign-in."><AuthCard title="Please wait">Checking your account…</AuthCard></AuthFrame>;
  if (!configured || !auth) return <FirebaseSetupNotice />;
  if (user) return user.emailVerified ? <Redirect to="/dashboard" /> : <VerificationNotice />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!credential.user.emailVerified) { playSoundEffect('pending'); return; }
      playSoundEffect('signin');
      setLocation('/dashboard');
    } catch (e) {
      playFailureSound();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame note="Sign in with the exact email address the owner invited. Verify the email before asking the owner to approve your account.">
      <AuthCard title="Sign in to your book">
        <form className="ajo-form" onSubmit={submit} noValidate>
          <Field id="sign-in-email" label="Email address">
            <input id="sign-in-email" data-testid="input-operator-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field id="sign-in-password" label="Password">
            <input id="sign-in-password" data-testid="input-operator-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <div className="ajo-notice error" role="alert">{error}</div>}
          <button className="ajo-btn" type="submit" disabled={busy} data-testid="button-operator-sign-in">{busy ? 'Signing in…' : 'Sign in'}</button>
          <div className="ajo-actions" style={{ justifyContent: 'space-between' }}>
            <Link href="/forgot-password" className="ajo-link" data-testid="link-operator-forgot-password">Forgot password?</Link>
            <Link href="/sign-up" className="ajo-link" data-testid="link-operator-create-account">Create account</Link>
          </div>
        </form>
      </AuthCard>
    </AuthFrame>
  );
}

export function SignUpPage() {
  const { user, loading, configured } = useFirebaseAuth();
  const auth = firebaseAuth;
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (loading) return <AuthFrame note="Checking your sign-in."><AuthCard title="Please wait">Checking your account…</AuthCard></AuthFrame>;
  if (!configured || !auth) return <FirebaseSetupNotice />;
  if (user) return user.emailVerified ? <Redirect to="/dashboard" /> : <VerificationNotice />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (password.length < 8) { setError('Use a password with at least 8 characters.'); return; }
    if (password !== confirmation) { setError('The passwords do not match.'); return; }
    setBusy(true);
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await sendEmailVerification(credential.user);
      playSoundEffect('pending');
    } catch (e) {
      playFailureSound();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame note="Creating a sign-in does not give access to the savings book. The owner must invite this email and approve it.">
      <AuthCard title="Create your sign-in">
        <form className="ajo-form" onSubmit={submit} noValidate>
          <Field id="sign-up-email" label="Invited email address">
            <input id="sign-up-email" data-testid="input-operator-register-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field id="sign-up-password" label="Create a password">
            <input id="sign-up-password" data-testid="input-operator-register-password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field id="sign-up-confirm" label="Confirm password">
            <input id="sign-up-confirm" data-testid="input-operator-register-confirm-password" type="password" autoComplete="new-password" required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
          </Field>
          {error && <div className="ajo-notice error" role="alert">{error}</div>}
          <div className="ajo-notice"><LockKeyhole size={18} />Your account stays separate from savings data until your email is verified and the owner approves it.</div>
          <button className="ajo-btn" type="submit" disabled={busy} data-testid="button-operator-create-account">{busy ? 'Creating account…' : 'Create account'}</button>
          <p className="ajo-help">Already signed up? <Link href="/sign-in" className="ajo-link" data-testid="link-operator-existing-account">Sign in</Link></p>
        </form>
      </AuthCard>
    </AuthFrame>
  );
}

export function ForgotPasswordPage() {
  const { loading, configured } = useFirebaseAuth();
  const auth = firebaseAuth;
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  if (loading) return <AuthFrame note="Check your account settings."><AuthCard title="Please wait">Checking your account…</AuthCard></AuthFrame>;
  if (!configured || !auth) return <FirebaseSetupNotice />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      playSoundEffect('pending');
      setSent(true);
    } catch (e) {
      playFailureSound();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame note="Use the email address you use to sign in.">
      <AuthCard title="Reset your password">
        {sent ? (
          <div className="ajo-notice" role="status"><MailCheck size={18} />If this email has an account, we will send a password reset link.</div>
        ) : (
          <form className="ajo-form" onSubmit={submit} noValidate>
            <p className="ajo-subtitle">Enter your email. If it has an account, we will send a reset link.</p>
            <Field id="reset-email" label="Email address">
            <input id="reset-email" data-testid="input-operator-reset-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            {error && <div className="ajo-notice error" role="alert">{error}</div>}
          <button className="ajo-btn" type="submit" disabled={busy} data-testid="button-operator-send-reset">{busy ? 'Sending…' : 'Send reset link'}</button>
          </form>
        )}
        <p className="ajo-help" style={{ marginTop: 16 }}><Link href="/sign-in" className="ajo-link" data-testid="link-operator-back-to-sign-in">Back to sign in</Link></p>
      </AuthCard>
    </AuthFrame>
  );
}

export { VerificationNotice };
