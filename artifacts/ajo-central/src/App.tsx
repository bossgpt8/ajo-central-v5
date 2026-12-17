import { useEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { ClerkProvider, SignIn, SignUp, Show, useClerk } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Redirect, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Landing from '@/pages/landing';
import { Shell } from '@/components/shell';
import Dashboard from '@/pages/dashboard';
import LegacyDashboard from '@/pages/dashboard-legacy';
import { GroupsPage, GroupDetailPage } from '@/pages/groups';
import { MembersPage, MemberDetailPage } from '@/pages/members';
import CollectionNumbersPage from '@/pages/collection-numbers';
import { PaymentsPage, AdvancesPage } from '@/pages/payments';
import HistoryPage from '@/pages/history';
import PayoutsPage from '@/pages/payouts';
import CalendarPage from '@/pages/calendar';
import { ReportsPage, ActivityPage } from '@/pages/reports';
import { AdministratorsPage, SettingsPage } from '@/pages/admin';
import DesignComparisonPage from '@/pages/design-comparison';
import DesignV5PreviewPage from '@/pages/design-v5-preview';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, refetchOnMount: 'always' } },
});

// REQUIRED — copy verbatim.
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

// REQUIRED — copy verbatim. Empty in dev, auto-set in prod.
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
}

const clerkAppearance = {
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#1d4ed8',
    colorForeground: '#172b4d',
    colorMutedForeground: '#4f6280',
    colorDanger: '#a84238',
    colorBackground: '#ffffff',
    colorInput: '#ffffff',
    colorInputForeground: '#172b4d',
    colorNeutral: '#172b4d',
    fontFamily: "'DM Sans', sans-serif",
    fontSize: '16px',
    borderRadius: '10px',
  },
  elements: {
    rootBox: 'w-full min-w-0 max-w-[440px] flex justify-center',
    cardBox: 'bg-white rounded-2xl !w-full !max-w-[440px] min-w-0 overflow-hidden border border-[#dce5f2] shadow-none',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: "text-[#172b4d] text-[28px] font-semibold [font-family:'Newsreader',serif]",
    headerSubtitle: 'text-[#4f6280] text-[15px]',
    socialButtonsBlockButtonText: 'text-[#172b4d]',
    formFieldLabel: 'text-[#172b4d] text-[15px] font-semibold',
    footerActionLink: 'text-[#1d4ed8] font-semibold',
    footerActionText: 'text-[#4f6280]',
    dividerText: 'text-[#4f6280]',
    identityPreviewEditButton: 'text-[#1d4ed8]',
    formFieldSuccessText: 'text-[#267146]',
    alertText: 'text-[#873d36]',
    logoBox: 'h-12 justify-center',
    logoImage: 'h-12 w-12',
    socialButtonsRoot: '!hidden',
    socialButtons: '!hidden',
    socialButtonsBlockButton: '!hidden',
    dividerRow: '!hidden',
    dividerLine: 'bg-[#dce5f2]',
    formButtonPrimary: 'bg-[#1d4ed8] hover:bg-[#1e40af] text-white min-h-[48px] text-[15px] font-bold normal-case',
    formFieldInput: 'min-h-[48px] text-[16px] border-[#c7d5e9] bg-white text-[#172b4d]',
    footerAction: 'justify-center',
    alert: 'bg-[#fbe9e6] border-[#f0d2ce]',
    otpCodeFieldInput: 'border-[#c7d5e9] text-[#172b4d]',
    formFieldRow: 'mb-1',
    main: 'gap-5',
  },
};

function AuthFrame({ children, note }: { children: ReactNode; note: string }) {
  return (
    <div className="ajo-app">
      <div className="ajo-login-wrap">
        <section className="ajo-login-side">
          <div className="ajo-brand" style={{ padding: 0 }}>
            <img src={`${basePath}/logo.svg`} alt="" width={44} height={44} />
            <span><span className="ajo-brand-name" style={{ display: 'block' }}>AJO CENTRAL</span><span className="ajo-brand-tag" style={{ display: 'block' }}>Savings group book</span></span>
          </div>
          <div><h1 className="ajo-login-title">Your ajo book, kept straight.</h1><p>{note}</p></div>
          <p className="ajo-footnote" style={{ fontSize: 13 }}>Email and password only. Access is by invitation from the owner.</p>
        </section>
        <section className="ajo-login-form-area">{children}</section>
      </div>
    </div>
  );
}

function SignInPage() {
  return (
    <AuthFrame note="Sign in with the email address the owner invited. Use the password reset option if you have forgotten it.">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </AuthFrame>
  );
}

function SignUpPage() {
  return (
    <AuthFrame note="Only invited email addresses can open the book. Creating an account does not give access by itself, and does not make anyone the owner.">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </AuthFrame>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in"><Redirect to="/dashboard" /></Show>
      <Show when="signed-out"><Landing /></Show>
    </>
  );
}

function protect(Page: ComponentType, variant: 'v5' | 'legacy' = 'v5') {
  return function Protected() {
    return (
      <>
        <Show when="signed-in"><Shell variant={variant}><Page /></Shell></Show>
        <Show when="signed-out"><Redirect to="/" /></Show>
      </>
    );
  };
}

function protectPreview(Page: ComponentType) {
  return function ProtectedPreview() {
    return (
      <>
        <Show when="signed-in"><Page /></Show>
        <Show when="signed-out"><Redirect to="/" /></Show>
      </>
    );
  };
}

const P = {
  dashboard: protect(Dashboard),
  originalDashboard: protect(LegacyDashboard, 'legacy'),
  v5Preview: protectPreview(DesignV5PreviewPage),
  groups: protect(GroupsPage),
  group: protect(GroupDetailPage),
  members: protect(MembersPage),
  member: protect(MemberDetailPage),
  numbers: protect(CollectionNumbersPage),
  payments: protect(PaymentsPage),
  advances: protect(AdvancesPage),
  history: protect(HistoryPage),
  payouts: protect(PayoutsPage),
  calendar: protect(CalendarPage),
  reports: protect(ReportsPage),
  activity: protect(ActivityPage),
  admins: protect(AdministratorsPage),
  settings: protect(SettingsPage),
  designComparison: protect(DesignComparisonPage),
};

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: 'Sign in to AJO CENTRAL', subtitle: 'Use your invited email address and password' } },
        signUp: { start: { title: 'Set up your sign-in', subtitle: 'Use the exact email address the owner invited' } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <RoutedErrorBoundary>
            <Switch>
              <Route path="/" component={HomeRedirect} />
              <Route path="/sign-in/*?" component={SignInPage} />
              <Route path="/sign-up/*?" component={SignUpPage} />
              <Route path="/dashboard" component={P.dashboard} />
              <Route path="/dashboard-original" component={import.meta.env.DEV ? P.originalDashboard : NotFound} />
              <Route path="/design-v5" component={import.meta.env.DEV ? P.v5Preview : NotFound} />
              <Route path="/groups" component={P.groups} />
              <Route path="/groups/:id" component={P.group} />
              <Route path="/members" component={P.members} />
              <Route path="/members/:id" component={P.member} />
              <Route path="/collection-numbers" component={P.numbers} />
              <Route path="/payments" component={P.payments} />
              <Route path="/advances" component={P.advances} />
              <Route path="/history" component={P.history} />
              <Route path="/payouts" component={P.payouts} />
              <Route path="/calendar" component={P.calendar} />
              <Route path="/reports" component={P.reports} />
              <Route path="/activity" component={P.activity} />
              <Route path="/administrators" component={P.admins} />
              <Route path="/settings" component={P.settings} />
              <Route path="/design-comparison" component={import.meta.env.DEV ? P.designComparison : NotFound} />
              <Route component={NotFound} />
            </Switch>
          </RoutedErrorBoundary>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
