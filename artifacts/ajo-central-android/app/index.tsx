import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType, Ref } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Network from 'expo-network';
import * as Haptics from 'expo-haptics';
import { AppIcon } from '@/components/AppIcon';
import {
  WebView as NativeWebView,
  type WebViewMessageEvent,
  type WebViewNavigation,
} from 'react-native-webview';
import type {
  ShouldStartLoadRequest,
  WebViewErrorEvent,
  WebViewHttpErrorEvent,
  WebViewRenderProcessGoneEvent,
} from 'react-native-webview/lib/WebViewTypes';
import type { NetworkState } from 'expo-network';
import { useColors } from '@/hooks/useColors';

type AppIssue = 'offline' | 'load' | 'records' | 'save' | 'configuration' | null;
type BridgeMessage =
  | { type: 'save-unconfirmed' }
  | { type: 'records-unavailable' }
  | { type: 'records-confirmed' };

const configuredDomain = process.env.EXPO_PUBLIC_DOMAIN
  ?.trim()
  .replace(/^https?:\/\//i, '')
  .replace(/\/.*$/, '');
const serviceUrl = configuredDomain ? `https://${configuredDomain}` : null;
const serviceOrigin = serviceUrl ? new URL(serviceUrl).origin : null;
type WebViewHandle = { goBack: () => void; reload: () => void; injectJavaScript: (script: string) => void };
type AppWebViewProps = {
  ref?: Ref<WebViewHandle>;
  source: { uri: string };
  style?: StyleProp<ViewStyle>;
  javaScriptEnabled?: boolean;
  domStorageEnabled?: boolean;
  sharedCookiesEnabled?: boolean;
  thirdPartyCookiesEnabled?: boolean;
  cacheEnabled?: boolean;
  mixedContentMode?: 'never' | 'always' | 'compatibility';
  setSupportMultipleWindows?: boolean;
  javaScriptCanOpenWindowsAutomatically?: boolean;
  injectedJavaScriptBeforeContentLoaded?: string;
  onMessage?: (event: WebViewMessageEvent) => void;
  onShouldStartLoadWithRequest?: (request: ShouldStartLoadRequest) => boolean;
  onNavigationStateChange?: (state: WebViewNavigation) => void;
  onLoad?: () => void;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onError?: (event: WebViewErrorEvent) => void;
  onHttpError?: (event: WebViewHttpErrorEvent) => void;
  onRenderProcessGone?: (event: WebViewRenderProcessGoneEvent) => void;
  pullToRefreshEnabled?: boolean;
  allowsBackForwardNavigationGestures?: boolean;
  originWhitelist?: string[];
  accessibilityLabel?: string;
  testID?: string;
};
const AppWebView = NativeWebView as unknown as ComponentType<AppWebViewProps>;

const requestMonitor = `
(function () {
  if (window.__ajoConnectionMonitorInstalled) return;
  window.__ajoConnectionMonitorInstalled = true;
  function notify(message) {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(message));
      }
    } catch (_) {}
  }
  var originalFetch = window.fetch;
  if (!originalFetch) return;
  window.fetch = function (input, init) {
    var rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
    var path = '';
    var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    try { path = new URL(rawUrl, window.location.href).pathname; } catch (_) {}
    var isCommand = method === 'POST' && /\\/api\\/ajo\\/commands?$/.test(path);
    var isWorkspace = method === 'GET' && /\\/api\\/ajo\\/workspace$/.test(path);
    var request;
    try {
      request = originalFetch.apply(this, arguments);
    } catch (error) {
      if (isCommand) notify({ type: 'save-unconfirmed' });
      else if (isWorkspace) notify({ type: 'records-unavailable' });
      throw error;
    }
    return Promise.resolve(request).then(function (response) {
      if (isCommand && response.status >= 500) notify({ type: 'save-unconfirmed' });
      if (isWorkspace) {
        if (response.ok) notify({ type: 'records-confirmed' });
        else if (response.status >= 500) notify({ type: 'records-unavailable' });
      }
      return response;
    }).catch(function (error) {
      if (isCommand) notify({ type: 'save-unconfirmed' });
      else if (isWorkspace) notify({ type: 'records-unavailable' });
      throw error;
    });
  };
})();
true;
`;

const issuePriority: Record<Exclude<AppIssue, null>, number> = {
  configuration: 6,
  save: 5,
  records: 4,
  load: 3,
  offline: 2,
};

const communityHeroImage = require('../assets/images/community-hero.jpg');
const offlineHeroImage = require('../assets/images/offline-hero.jpg');
const appIconImage = require('../assets/images/icon.png');

function isOnlineState(state: NetworkState): boolean {
  return state.isConnected === true && state.isInternetReachable !== false;
}

function App() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors.background, colors.border, colors.foreground, colors.muted, colors.mutedForeground, colors.primary, colors.primaryForeground, colors.secondary, colors.secondaryForeground, colors.radius]);
  const webViewRef = useRef<WebViewHandle>(null);
  const issueRef = useRef<AppIssue>(null);
  const lastConnectedRef = useRef<boolean | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [opened, setOpened] = useState(false);
  const [webReady, setWebReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [issue, setIssue] = useState<AppIssue>(null);
  const [helpExpanded, setHelpExpanded] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [targetUrl, setTargetUrl] = useState(serviceUrl ?? '');
  const [canGoBack, setCanGoBack] = useState(false);

  const setPrioritizedIssue = useCallback((next: Exclude<AppIssue, null>) => {
    setIssue((current) => {
      const chosen = current && issuePriority[current] > issuePriority[next] ? current : next;
      issueRef.current = chosen;
      return chosen;
    });
  }, []);

  const clearIssue = useCallback(() => {
    issueRef.current = null;
    setIssue(null);
    setStatusMessage('');
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!serviceUrl) {
      setPrioritizedIssue('configuration');
      return;
    }

    let mounted = true;
    const updateConnection = (state: NetworkState) => {
      if (!mounted) return;
      const connected = isOnlineState(state);
      const previous = lastConnectedRef.current;
      lastConnectedRef.current = connected;
      setOnline(connected);
      if (previous === null || previous !== connected) {
        webViewRef.current?.injectJavaScript(
          `window.dispatchEvent(new CustomEvent('ajo-network-status',{detail:{online:${connected},initial:${previous === null}}}));true;`,
        );
      }
      if (!connected) {
        setPrioritizedIssue('offline');
      } else {
        setStatusMessage('');
      }
    };

    const subscription = Network.addNetworkStateListener(updateConnection);
    void Network.getNetworkStateAsync().then(updateConnection).catch(() => {
      if (mounted) {
        setOnline(false);
        setPrioritizedIssue('offline');
      }
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, [setPrioritizedIssue]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (online && canGoBack) {
        webViewRef.current?.goBack();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [canGoBack, online]);

  const handleRetry = useCallback(async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStatusMessage('');

    if (online === false) {
      setStatusMessage('Still no connection. Check your Wi-Fi or mobile data and try again.');
      return;
    }
    if (!serviceUrl) {
      setPrioritizedIssue('configuration');
      return;
    }

    setLoading(true);
    if (!opened) {
      setOpened(true);
      setTargetUrl(serviceUrl);
      return;
    }

    if (issueRef.current === 'save' || issueRef.current === 'records' || issueRef.current === 'offline') {
      setTargetUrl(new URL('/history', serviceUrl).toString());
      return;
    }

    webViewRef.current?.reload();
  }, [online, opened, setPrioritizedIssue]);

  const handleEntryNavigation = useCallback((path: '/' | '/sign-in' | '/sign-up') => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStatusMessage('');
    if (online === false) {
      setPrioritizedIssue('offline');
      return;
    }
    if (!serviceUrl) {
      setPrioritizedIssue('configuration');
      return;
    }

    setTargetUrl(new URL(path, serviceUrl).toString());
    setOpened(true);
    setLoading(true);
  }, [online, setPrioritizedIssue]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    let message: BridgeMessage | null = null;
    try {
      message = JSON.parse(event.nativeEvent.data) as BridgeMessage;
    } catch {
      return;
    }

    if (message.type === 'save-unconfirmed') {
      setLoading(false);
      setPrioritizedIssue('save');
    } else if (message.type === 'records-unavailable') {
      setLoading(false);
      setPrioritizedIssue('records');
    } else if (message.type === 'records-confirmed') {
      clearIssue();
      setWebReady(true);
      setLoading(false);
    }
  }, [clearIssue, setPrioritizedIssue]);

  const allowNavigation = useCallback((url: string) => {
    if (url === 'about:blank') return true;
    if (!serviceOrigin) return false;
    try {
      return new URL(url).origin === serviceOrigin;
    } catch {
      return false;
    }
  }, []);

  const handleNavigationChange = useCallback((state: { url: string; canGoBack: boolean }) => {
    setCanGoBack(state.canGoBack);
    if (/\/(sign-in|sign-up|forgot-password)(?:\/|$|\?)/.test(state.url)) {
      clearIssue();
      setWebReady(true);
      setLoading(false);
    }
  }, [clearIssue]);

  const handleLoad = useCallback(() => {
    setWebReady(true);
    setLoading(false);
    if (issueRef.current === 'load') clearIssue();
  }, [clearIssue]);

  const handleLoadError = useCallback(() => {
    setLoading(false);
    setPrioritizedIssue(online === false ? 'offline' : 'load');
  }, [online, setPrioritizedIssue]);

  const handleHttpError = useCallback((event: WebViewHttpErrorEvent) => {
    const { statusCode, url } = event.nativeEvent;
    if (statusCode < 400 || !serviceOrigin || !url.startsWith(serviceOrigin)) return;
    const isOpeningPage = url === targetUrl;
    if (statusCode < 500 && !isOpeningPage) return;
    setLoading(false);
    setStatusMessage(
      statusCode >= 500
        ? 'AJO CENTRAL is having a problem right now. Please try again shortly.'
        : 'AJO CENTRAL could not open this screen. Check your connection and try again.',
    );
    setPrioritizedIssue(online === false ? 'offline' : 'load');
  }, [online, setPrioritizedIssue, targetUrl]);

  const browserPreview = Platform.OS === 'web';
  const showConnectionScreen = !browserPreview && (!serviceUrl || online === false || issue !== null);
  const showLoadingScreen = !browserPreview && opened && !showConnectionScreen && (loading || !webReady);
  const showLaunchScreen = browserPreview || (!opened && !showConnectionScreen);
  const isSaveUnconfirmed = issue === 'save';
  const isRecordsUnavailable = issue === 'records';
  const issueHeading = browserPreview
    ? 'Open your savings book on Android'
    : isSaveUnconfirmed
    ? 'We couldn’t confirm that update'
    : isRecordsUnavailable
      ? 'We couldn’t confirm your latest records'
      : issue === 'configuration'
        ? 'Connection isn’t set up'
        : issue === 'load'
          ? 'AJO CENTRAL couldn’t be reached'
          : issue === 'offline' && online
            ? 'Connection restored'
            : 'No internet connection';
  const issueCopy = browserPreview
    ? 'Install the Android app on your phone to sign in and open your AJO CENTRAL savings book.'
    : isSaveUnconfirmed
    ? 'The connection ended before AJO CENTRAL confirmed whether the update was saved. Don’t enter it again yet. Reconnect and check the latest group activity first.'
    : isRecordsUnavailable
      ? 'The latest group records could not be confirmed. Reconnect and check them before making another entry.'
      : issue === 'configuration'
        ? 'This app needs its secure service address. Contact the person who installed the app.'
        : issue === 'load'
          ? 'Check your internet connection and try again.'
          : issue === 'offline' && online
            ? 'Check the latest group records before entering anything again.'
            : 'Please check your Wi-Fi or mobile data, then try again.';
  const actionLabel = browserPreview
    ? ''
    : isSaveUnconfirmed || isRecordsUnavailable || (issue === 'offline' && opened)
    ? 'Check latest records'
    : 'Try again';

  const content = Platform.OS !== 'web' && opened && serviceUrl ? (
    <AppWebView
      ref={webViewRef}
      source={{ uri: targetUrl }}
      style={[styles.webView, !online && styles.hiddenWebView]}
      javaScriptEnabled
      domStorageEnabled
      sharedCookiesEnabled
      thirdPartyCookiesEnabled
      cacheEnabled
      mixedContentMode="never"
      setSupportMultipleWindows={false}
      javaScriptCanOpenWindowsAutomatically={false}
      injectedJavaScriptBeforeContentLoaded={requestMonitor}
      onMessage={handleMessage}
      onShouldStartLoadWithRequest={(request) => allowNavigation(request.url)}
      onNavigationStateChange={handleNavigationChange}
      onLoad={handleLoad}
      onLoadStart={() => setLoading(true)}
      onLoadEnd={() => setLoading(false)}
      onError={handleLoadError}
      onHttpError={handleHttpError}
      onRenderProcessGone={handleLoadError}
      pullToRefreshEnabled={false}
      allowsBackForwardNavigationGestures={false}
      originWhitelist={['https://*']}
      accessibilityLabel="AJO CENTRAL group records"
      testID="ajo-central-service"
    />
  ) : null;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      {content}
      {showLaunchScreen && (
        <LaunchScreen
          colors={colors}
          styles={styles}
          previewMode={browserPreview}
          onGetStarted={() => handleEntryNavigation('/sign-up')}
          onSignIn={() => handleEntryNavigation('/sign-in')}
        />
      )}
      {showLoadingScreen && (
        <ConnectionScreen
          colors={colors}
          styles={styles}
          title="Opening AJO CENTRAL"
          description="Opening your secure AJO CENTRAL account."
          buttonLabel=""
          busy
          helpExpanded={false}
          onToggleHelp={() => undefined}
          onRetry={() => undefined}
          statusMessage=""
        />
      )}
      {showConnectionScreen && (
        <ConnectionScreen
          colors={colors}
          styles={styles}
          title={issueHeading}
          description={issueCopy}
          buttonLabel={actionLabel}
          busy={!browserPreview && loading && online === true}
          buttonDisabled={issue === 'configuration'}
          helpExpanded={helpExpanded}
          onToggleHelp={() => setHelpExpanded((current) => !current)}
          onRetry={() => void handleRetry()}
          statusMessage={statusMessage}
          showReconnectStatus={online === true && issue === 'offline'}
          previewMode={browserPreview}
        />
      )}
    </SafeAreaView>
  );
}

function LaunchScreen({
  colors,
  styles,
  previewMode,
  onGetStarted,
  onSignIn,
}: {
  colors: ReturnType<typeof useColors>;
  styles: ReturnType<typeof makeStyles>;
  previewMode: boolean;
  onGetStarted: () => void;
  onSignIn: () => void;
}) {
  const [illustrationFailed, setIllustrationFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const buttonDisabled = previewMode;

  return (
    <View style={styles.launchScreen}>
      <View pointerEvents="none" style={styles.launchBlueOrb} />
      <ScrollView
        contentContainerStyle={styles.launchContent}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {previewMode && (
          <View style={styles.previewBanner}>
            <AppIcon name="phone-portrait-outline" size={16} color={colors.primary} />
            <Text style={styles.previewBannerText}>ANDROID APP PREVIEW</Text>
          </View>
        )}

        <View style={styles.launchBrand}>
          {logoFailed ? (
            <View style={styles.launchIconFallback}>
              <Text style={styles.launchIconLetter}>A</Text>
            </View>
          ) : (
            <Image
              source={appIconImage}
              style={styles.launchIcon}
              accessibilityLabel="AJO CENTRAL app icon"
              onError={() => setLogoFailed(true)}
            />
          )}
          <Text style={styles.launchTitle}>AJO CENTRAL</Text>
          <Text style={styles.launchTagline}>Save together · Grow together</Text>
        </View>

        <View style={styles.launchArtwork}>
          {illustrationFailed ? (
            <View style={styles.launchArtworkFallback}>
              <View style={styles.launchFallbackPeople}>
                <AppIcon name="people" size={54} color={colors.primary} />
              </View>
              <View style={styles.launchFallbackMoney}>
                <AppIcon name="wallet" size={40} color={colors.primaryForeground} />
              </View>
            </View>
          ) : (
            <Image
              source={communityHeroImage}
              style={styles.launchHeroImage}
              resizeMode="cover"
              accessibilityLabel="A community saving together"
              onError={() => setIllustrationFailed(true)}
            />
          )}
        </View>

        <View style={styles.launchFeatureGrid}>
          <View style={styles.launchFeature}>
            <AppIcon name="people-outline" size={23} color={colors.primary} />
            <Text style={styles.launchFeatureText}>Manage your Ajo groups</Text>
          </View>
          <View style={styles.launchFeature}>
            <AppIcon name="shield-checkmark-outline" size={23} color={colors.primary} />
            <Text style={styles.launchFeatureText}>Track contributions</Text>
          </View>
          <View style={styles.launchFeature}>
            <AppIcon name="stats-chart-outline" size={23} color={colors.primary} />
            <Text style={styles.launchFeatureText}>View reports and history</Text>
          </View>
          <View style={styles.launchFeature}>
            <AppIcon name="flash-outline" size={23} color={colors.primary} />
            <Text style={styles.launchFeatureText}>Simple, secure access</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Get started"
          accessibilityState={{ disabled: buttonDisabled }}
          onPress={onGetStarted}
          disabled={buttonDisabled}
          style={({ pressed }) => [
            styles.launchPrimaryButton,
            pressed && !buttonDisabled && styles.primaryButtonPressed,
            buttonDisabled && styles.primaryButtonDisabled,
          ]}
          testID="button-get-started"
        >
          <Text style={styles.launchPrimaryButtonText}>Get Started</Text>
          <AppIcon name="arrow-forward" size={20} color={colors.primaryForeground} />
        </Pressable>

        <View style={styles.launchSignInRow}>
          <Text style={styles.launchSignInPrompt}>Already have an account?</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            accessibilityState={{ disabled: buttonDisabled }}
            onPress={onSignIn}
            disabled={buttonDisabled}
            style={({ pressed }) => [styles.launchSignInButton, pressed && !buttonDisabled && styles.helpPressed]}
            testID="button-sign-in"
          >
            <Text style={styles.launchSignInText}>Sign In</Text>
            <AppIcon name="chevron-forward" size={17} color={colors.primary} />
          </Pressable>
        </View>

        <View style={styles.launchSafety}>
          <AppIcon name="lock-closed-outline" size={16} color={colors.primary} />
          <Text style={styles.launchSafetyText}>
            {previewMode
              ? 'Install the Android app to sign in and open your savings book.'
              : 'AJO CENTRAL records group activity. It does not hold or move your money.'}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function ConnectionScreen({
  colors,
  styles,
  title,
  description,
  buttonLabel,
  busy,
  buttonDisabled,
  helpExpanded,
  onToggleHelp,
  onRetry,
  statusMessage,
  showReconnectStatus,
  previewMode,
}: {
  colors: ReturnType<typeof useColors>;
  styles: ReturnType<typeof makeStyles>;
  title: string;
  description: string;
  buttonLabel: string;
  busy: boolean;
  buttonDisabled?: boolean;
  helpExpanded: boolean;
  onToggleHelp: () => void;
  onRetry: () => void;
  statusMessage: string;
  showReconnectStatus?: boolean;
  previewMode?: boolean;
}) {
  const isLoadingScreen = busy && !buttonLabel;
  const [illustrationFailed, setIllustrationFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const illustration = isLoadingScreen ? communityHeroImage : offlineHeroImage;

  return (
    <View style={styles.screen}>
      <View pointerEvents="none" style={styles.blueOrb} />
      <View pointerEvents="none" style={styles.lightOrb} />
      <ScrollView contentContainerStyle={styles.screenContent} bounces={false}>
        <View style={styles.brandHeader}>
          {logoFailed ? (
            <View style={styles.brandIconFallback}>
              <Text style={styles.brandIconLetter}>A</Text>
            </View>
          ) : (
            <Image
              source={appIconImage}
              style={styles.brandIcon}
              accessibilityLabel="AJO CENTRAL logo"
              onError={() => setLogoFailed(true)}
            />
          )}
          <View style={styles.brandCopy}>
            <Text style={styles.brandName}>AJO CENTRAL</Text>
            <Text style={styles.brandTagline}>Save together · Grow together</Text>
          </View>
          <View style={styles.secureMark}>
            <AppIcon name="shield-checkmark" size={19} color={colors.primary} />
          </View>
        </View>

        <View style={styles.mainCard}>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, (showReconnectStatus || previewMode) && styles.statusDotOnline]} />
            <Text style={styles.statusLabel}>
              {previewMode ? 'ANDROID APP PREVIEW' : showReconnectStatus ? 'CONNECTION RESTORED' : isLoadingScreen ? 'SECURE CONNECTION' : 'CONNECTION STATUS'}
            </Text>
          </View>
          {!previewMode && (
            <View style={styles.illustrationFrame}>
              {illustrationFailed ? (
                <View style={styles.illustrationFallback}>
                  <View style={styles.fallbackIconCircle}>
                    <AppIcon
                      name={isLoadingScreen ? 'people-outline' : 'cloud-offline-outline'}
                      size={42}
                      color={colors.primary}
                    />
                  </View>
                  {!isLoadingScreen && (
                    <View style={styles.fallbackShield}>
                      <AppIcon name="shield-checkmark" size={28} color={colors.primary} />
                    </View>
                  )}
                </View>
              ) : (
                <Image
                  source={illustration}
                  style={styles.connectionIllustration}
                  resizeMode="cover"
                  accessibilityLabel={isLoadingScreen ? 'Ajo community savings illustration' : 'Offline connection and money safety illustration'}
                  onError={() => setIllustrationFailed(true)}
                />
              )}
            </View>
          )}
          <View style={styles.signalIcon}>
            {isLoadingScreen ? (
              <ActivityIndicator size="large" color={colors.primary} />
            ) : (
              <AppIcon
                name={previewMode ? 'phone-portrait-outline' : showReconnectStatus ? 'cloud-done-outline' : 'cloud-offline-outline'}
                size={36}
                color={colors.primary}
              />
            )}
          </View>
          <Text style={styles.heading}>{title}</Text>
          <Text style={styles.body}>{description}</Text>
          {showReconnectStatus && (
            <View style={styles.reconnectedNote}>
              <AppIcon name="checkmark-circle" size={18} color={colors.primary} />
              <Text style={styles.reconnectedText}>
                Your connection is back. Check the latest records before entering anything again.
              </Text>
            </View>
          )}

          {!isLoadingScreen && (
            <View style={styles.safetyCard}>
              <View style={styles.safetyIcon}>
                <AppIcon name="lock-closed-outline" size={20} color={colors.primary} />
              </View>
              <View style={styles.safetyCopy}>
                <Text style={styles.safetyTitle}>Your funds remain with you</Text>
                <Text style={styles.safetyBody}>
                  AJO CENTRAL records savings activity. It does not hold, collect, or move your money.
                </Text>
              </View>
            </View>
          )}

          {statusMessage ? (
            <View style={styles.inlineMessage} accessibilityRole="alert">
              <AppIcon name="information-circle-outline" size={18} color={colors.primary} />
              <Text style={styles.inlineMessageText}>{statusMessage}</Text>
            </View>
          ) : null}

          {buttonLabel ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={buttonLabel}
              onPress={onRetry}
              disabled={buttonDisabled || busy}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && !buttonDisabled && !busy && styles.primaryButtonPressed,
                (buttonDisabled || busy) && styles.primaryButtonDisabled,
              ]}
              testID="button-connection-retry"
            >
              {busy ? (
                <ActivityIndicator color={colors.primaryForeground} />
              ) : (
                <>
                  <AppIcon name={buttonLabel === 'Check latest records' ? 'refresh' : 'wifi'} size={19} color={colors.primaryForeground} />
                  <Text style={styles.primaryButtonText}>{buttonLabel}</Text>
                  <AppIcon name="arrow-forward" size={18} color={colors.primaryForeground} />
                </>
              )}
            </Pressable>
          ) : null}

          {!isLoadingScreen && (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="What do I need an internet connection for?"
                accessibilityState={{ expanded: helpExpanded }}
                onPress={onToggleHelp}
                style={({ pressed }) => [styles.helpToggle, pressed && styles.helpPressed]}
                testID="button-internet-explanation"
              >
                <Text style={styles.helpQuestion}>What do I need an internet connection for?</Text>
                <AppIcon name={helpExpanded ? 'chevron-up' : 'chevron-down'} size={19} color={colors.primary} />
              </Pressable>
              {helpExpanded && (
                <View style={styles.helpPanel} accessibilityRole="text" testID="text-internet-explanation">
                  <Text style={styles.helpText}>
                    A connection lets AJO CENTRAL confirm the latest group records and save changes. Without it, records cannot be checked or updated. This app will not repeat a money entry for you.
                  </Text>
                </View>
              )}
            </>
          )}
        </View>

        {!isLoadingScreen && (
          <View style={styles.footer}>
            <AppIcon name="checkmark-circle-outline" size={17} color={colors.mutedForeground} />
            <Text style={styles.footerText}>Your signed-in account and group permissions stay in place.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    webView: { flex: 1, backgroundColor: colors.background },
    hiddenWebView: { opacity: 0 },
    launchScreen: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 2, backgroundColor: colors.background },
    launchBlueOrb: { position: 'absolute', width: 330, height: 330, borderRadius: 165, top: -230, right: -125, backgroundColor: colors.primary, opacity: 0.12 },
    launchContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 22, paddingTop: Platform.OS === 'web' ? 67 : 18, paddingBottom: Platform.OS === 'web' ? 34 : 18 },
    previewBanner: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 16, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, backgroundColor: colors.secondary },
    previewBannerText: { color: colors.secondaryForeground, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
    launchBrand: { alignItems: 'center' },
    launchIcon: { width: 74, height: 74, borderRadius: 22, backgroundColor: colors.primary },
    launchIconFallback: { width: 74, height: 74, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: colors.primary },
    launchIconLetter: { color: colors.primaryForeground, fontSize: 42, fontWeight: '900' },
    launchTitle: { marginTop: 12, color: colors.foreground, fontSize: 30, lineHeight: 36, fontWeight: '900', letterSpacing: -0.7 },
    launchTagline: { marginTop: 2, color: colors.secondaryForeground, fontSize: 15, fontWeight: '600' },
    launchArtwork: { width: '100%', aspectRatio: 2.1, marginTop: 21, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, borderRadius: 22, backgroundColor: colors.secondary },
    launchHeroImage: { width: '100%', height: '100%' },
    launchArtworkFallback: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 14, backgroundColor: colors.secondary },
    launchFallbackPeople: { width: 86, height: 86, alignItems: 'center', justifyContent: 'center', borderRadius: 26, backgroundColor: colors.card },
    launchFallbackMoney: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: colors.primary },
    launchFeatureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 17 },
    launchFeature: { flexGrow: 1, flexBasis: '46%', minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 17, backgroundColor: colors.card },
    launchFeatureText: { flex: 1, color: colors.foreground, fontSize: 12, lineHeight: 16, fontWeight: '700' },
    launchPrimaryButton: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 20, borderRadius: 18, backgroundColor: colors.primary, shadowColor: colors.primary, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 12, elevation: 4 },
    launchPrimaryButtonText: { color: colors.primaryForeground, fontSize: 16, fontWeight: '800' },
    launchSignInRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 13 },
    launchSignInPrompt: { color: colors.mutedForeground, fontSize: 13 },
    launchSignInButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 7 },
    launchSignInText: { color: colors.primary, fontSize: 14, fontWeight: '800' },
    launchSafety: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 7, marginTop: 10, paddingHorizontal: 10 },
    launchSafetyText: { flex: 1, maxWidth: 390, color: colors.mutedForeground, fontSize: 11, lineHeight: 16, textAlign: 'center' },
    screen: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 2, backgroundColor: colors.background },
    blueOrb: { position: 'absolute', width: 310, height: 310, borderRadius: 155, top: -185, right: -135, backgroundColor: colors.primary, opacity: 0.09 },
    lightOrb: { position: 'absolute', width: 250, height: 250, borderRadius: 125, bottom: -145, left: -115, backgroundColor: colors.primary, opacity: 0.055 },
    screenContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 22, paddingTop: Platform.OS === 'web' ? 67 : 22, paddingBottom: Platform.OS === 'web' ? 34 : 22 },
    brandHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 23 },
    brandIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.primary },
    brandIconFallback: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.primary },
    brandIconLetter: { color: colors.primaryForeground, fontSize: 27, fontWeight: '900' },
    brandCopy: { flex: 1 },
    brandName: { color: colors.foreground, fontSize: 15, fontWeight: '800', letterSpacing: 1.1 },
    brandTagline: { marginTop: 3, color: colors.mutedForeground, fontSize: 13, fontWeight: '500' },
    secureMark: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.secondary },
    mainCard: { width: '100%', maxWidth: 510, alignSelf: 'center', padding: 21, borderWidth: 1, borderColor: colors.border, borderRadius: 24, backgroundColor: colors.card, shadowColor: colors.foreground, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.08, shadowRadius: 24, elevation: 4 },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#a96618' },
    statusDotOnline: { backgroundColor: '#23764a' },
    statusLabel: { color: colors.mutedForeground, fontSize: 10, fontWeight: '800', letterSpacing: 1.25 },
    illustrationFrame: { width: '100%', aspectRatio: 2.4, marginTop: 14, overflow: 'hidden', borderRadius: 17, backgroundColor: colors.secondary },
    connectionIllustration: { width: '100%', height: '100%' },
    illustrationFallback: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 10 },
    fallbackIconCircle: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center', borderRadius: 28, backgroundColor: colors.card },
    fallbackShield: { width: 66, height: 78, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: colors.card },
    signalIcon: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', marginTop: 15, marginBottom: 12, borderRadius: 18, backgroundColor: colors.secondary },
    heading: { color: colors.foreground, fontSize: 26, lineHeight: 32, fontWeight: '800', letterSpacing: -0.5 },
    body: { marginTop: 9, color: colors.mutedForeground, fontSize: 15, lineHeight: 23 },
    reconnectedNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 15, padding: 12, borderRadius: 13, backgroundColor: colors.secondary },
    reconnectedText: { flex: 1, color: colors.secondaryForeground, fontSize: 13, lineHeight: 19, fontWeight: '600' },
    safetyCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, marginTop: 19, padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 15, backgroundColor: '#f9fbff' },
    safetyIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.secondary },
    safetyCopy: { flex: 1, paddingTop: 1 },
    safetyTitle: { color: colors.foreground, fontSize: 14, fontWeight: '800' },
    safetyBody: { marginTop: 4, color: colors.mutedForeground, fontSize: 12, lineHeight: 18 },
    inlineMessage: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 13 },
    inlineMessageText: { flex: 1, color: colors.mutedForeground, fontSize: 12, lineHeight: 18 },
    primaryButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 11, marginTop: 18, paddingHorizontal: 16, borderRadius: 15, backgroundColor: colors.primary },
    primaryButtonPressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
    primaryButtonDisabled: { opacity: 0.6 },
    primaryButtonText: { color: colors.primaryForeground, fontSize: 15, fontWeight: '800' },
    helpToggle: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 13, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
    helpPressed: { opacity: 0.7 },
    helpQuestion: { flex: 1, color: colors.secondaryForeground, fontSize: 13, lineHeight: 19, fontWeight: '700' },
    helpPanel: { marginTop: 0, padding: 13, borderRadius: 13, backgroundColor: colors.secondary },
    helpText: { color: colors.secondaryForeground, fontSize: 13, lineHeight: 20 },
    footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 17, paddingHorizontal: 8 },
    footerText: { color: colors.mutedForeground, fontSize: 11, lineHeight: 16, textAlign: 'center' },
  });
}

export default App;
