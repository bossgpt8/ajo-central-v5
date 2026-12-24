import { useEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Redirect, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Shell } from '@/components/shell';
import { CommandProvider } from '@/components/command';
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
import { FirebaseAuthProvider, useFirebaseAuth } from '@/lib/firebase-auth';
import { ForgotPasswordPage, SignInPage, SignUpPage, VerificationNotice } from '@/components/auth-pages';
import { MemberAccessPage, MemberGroupPage, MemberGroupsPage } from '@/pages/member-portal';
import { MemberReviewPage } from '@/pages/member-review';
import { SoundEffectsRuntime } from '@/components/sound-effects';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, refetchOnMount: 'always' } },
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function AuthLoadingScreen() {
  return (
    <main className="ajo-app ajo-auth-loading" role="status" aria-live="polite">
      <div className="ajo-auth-loading-card">
        <div className="ajo-auth-loading-brand">
          <img src={`${basePath}/logo.svg`} alt="" width={48} height={48} />
          <div><strong>AJO CENTRAL</strong><span>Save together · Grow together</span></div>
        </div>
        <span className="ajo-auth-loading-spinner" aria-hidden="true" />
        <p>Opening your savings book…</p>
      </div>
    </main>
  );
}

function FirebaseQueryClientCacheInvalidator() {
  const { user } = useFirebaseAuth();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const userId = user?.uid ?? null;
    if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) qc.clear();
    prevUserIdRef.current = userId;
  }, [user?.uid, qc]);

  return null;
}

function HomeRedirect() {
  const { user, loading } = useFirebaseAuth();
  if (loading) return <AuthLoadingScreen />;
  if (!user) return <MemberAccessPage />;
  return user.emailVerified ? <Redirect to="/dashboard" /> : <VerificationNotice />;
}

function protect(Page: ComponentType, variant: 'v5' | 'legacy' = 'v5') {
  return function Protected() {
    const { user, loading } = useFirebaseAuth();
    if (loading) return <AuthLoadingScreen />;
    if (!user) return <Redirect to="/sign-in" />;
    if (!user.emailVerified) return <VerificationNotice />;
    return <Shell variant={variant}><Page /></Shell>;
  };
}

function protectPreview(Page: ComponentType) {
  return function ProtectedPreview() {
    const { user, loading } = useFirebaseAuth();
    if (loading) return <AuthLoadingScreen />;
    if (!user) return <Redirect to="/sign-in" />;
    if (!user.emailVerified) return <VerificationNotice />;
    return <Page />;
  };
}

function protectStandalone(Page: ComponentType) {
  return function ProtectedStandalone() {
    const { user, loading } = useFirebaseAuth();
    if (loading) return <AuthLoadingScreen />;
    if (!user) return <Redirect to="/sign-in" />;
    if (!user.emailVerified) return <VerificationNotice />;
    return <CommandProvider><Page /></CommandProvider>;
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
  memberReview: protectStandalone(MemberReviewPage),
  settings: protect(SettingsPage),
  designComparison: protect(DesignComparisonPage),
};

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function AppRoutes() {
  return (
    <QueryClientProvider client={queryClient}>
      <FirebaseQueryClientCacheInvalidator />
      <SoundEffectsRuntime />
      <TooltipProvider>
        <RoutedErrorBoundary>
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/member/sign-in" component={MemberAccessPage} />
            <Route path="/member/groups" component={MemberGroupsPage} />
            <Route path="/member/groups/:id" component={MemberGroupPage} />
            <Route path="/member-review" component={P.memberReview} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/forgot-password" component={ForgotPasswordPage} />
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
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <FirebaseAuthProvider>
        <AppRoutes />
      </FirebaseAuthProvider>
    </WouterRouter>
  );
}

export default App;
