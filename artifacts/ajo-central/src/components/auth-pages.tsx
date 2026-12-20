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

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function AuthFrame({ children, note }: { children: ReactNode; note: string }) {
  return (
    <div className="ajo-app">
      <div className="ajo-login-wrap">
        <section className="ajo-login-side">
          <Link href="/" className="ajo-brand" style={{ padding: 0 }}>
            <img src={`${basePath}/logo.svg`} alt="" width={44} height={44} />
            <span><span className="ajo-brand-name" style={{ display: 'block' }}>AJO CENTRAL</span><span className="ajo-brand-tag" style={{ display: 'block' }}>Savings group book</span></span>
          </Link>
          <div>
            <h1 className="ajo-login-title">Your ajo book, kept straight.</h1>
            <p>{note}</p>
          </div>
          <p className="ajo-footnote" style={{ fontSize: 13 }}>Email and password only. The owner approves access to the book.</p>
        </section>
        <section className="ajo-login-form-area">{children}</section>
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
    <AuthFrame note="Sign-in is not available until the Firebase settings are added to this deployment.">
      <AuthCard title="Sign-in is not configured">
        <div className="ajo-notice warn" role="status">
          Add the Firebase web configuration to the deployment environment, then rebuild the site. No account details have been sent.
        </div>
      </AuthCard>
    </AuthFrame>
  );
}

function errorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/weak-password') return 'Use a stronger password with at least 8 characters.';
  if (code === 'auth/email-already-in-use') return 'This email already has a Firebase account. Sign in instead.';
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
      setMessage('A new verification email has been sent.');
    } catch (e) {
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
      if (refreshed?.emailVerified) setLocation('/dashboard');
      else setMessage('The address is not verified yet. Open the email from Firebase, then check again.');
    } catch (e) {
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
          <button className="ajo-btn" disabled={busy} onClick={check}>{busy ? 'Checking…' : 'I verified my email'}</button>
          <button className="ajo-btn secondary" disabled={busy} onClick={resend}>Send another email</button>
          <button className="ajo-btn secondary" onClick={() => firebaseAuth && void signOut(firebaseAuth)}>Sign out</button>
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
      if (!credential.user.emailVerified) return;
      setLocation('/dashboard');
    } catch (e) {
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
            <input id="sign-in-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field id="sign-in-password" label="Password">
            <input id="sign-in-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <div className="ajo-notice error" role="alert">{error}</div>}
          <button className="ajo-btn" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <div className="ajo-actions" style={{ justifyContent: 'space-between' }}>
            <Link href="/forgot-password" className="ajo-link">Forgot password?</Link>
            <Link href="/sign-up" className="ajo-link">Create account</Link>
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
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame note="Creating a Firebase account does not grant access. The owner must already have invited this email and approve the account link.">
      <AuthCard title="Create your sign-in">
        <form className="ajo-form" onSubmit={submit} noValidate>
          <Field id="sign-up-email" label="Invited email address">
            <input id="sign-up-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field id="sign-up-password" label="Create a password">
            <input id="sign-up-password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field id="sign-up-confirm" label="Confirm password">
            <input id="sign-up-confirm" type="password" autoComplete="new-password" required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
          </Field>
          {error && <div className="ajo-notice error" role="alert">{error}</div>}
          <div className="ajo-notice"><LockKeyhole size={18} />Your account stays separate from savings data until your email is verified and the owner approves it.</div>
          <button className="ajo-btn" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          <p className="ajo-help">Already signed up? <Link href="/sign-in" className="ajo-link">Sign in</Link></p>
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
      setSent(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame note="Use the email address on your Firebase sign-in.">
      <AuthCard title="Reset your password">
        {sent ? (
          <div className="ajo-notice" role="status"><MailCheck size={18} />If Firebase can reset this address, it will send a password-reset email.</div>
        ) : (
          <form className="ajo-form" onSubmit={submit} noValidate>
            <p className="ajo-subtitle">Enter your email and Firebase will send a reset link if it has an account for that address.</p>
            <Field id="reset-email" label="Email address">
              <input id="reset-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            {error && <div className="ajo-notice error" role="alert">{error}</div>}
            <button className="ajo-btn" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
          </form>
        )}
        <p className="ajo-help" style={{ marginTop: 16 }}><Link href="/sign-in" className="ajo-link">Back to sign in</Link></p>
      </AuthCard>
    </AuthFrame>
  );
}

export { VerificationNotice };
