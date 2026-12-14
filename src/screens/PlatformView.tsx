import { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import type { Account } from '../core/allowlist';
import type { LimitStatus } from '../core/limits';
import type { PlatformSettings } from '../core/settings';
import { formatClock, formatDuration, nextDayStart } from '../core/time';
import { enginePlatform, engineScript, engineUpdateScript, parseMessage, PAUSE_SCRIPT, type EngineConfig } from '../engine/engine';
import type { PlatformDef, RouteKind } from '../platforms/types';
import { Body, Button, Caption } from '../ui/components';
import { radius, space, type, useColors } from '../ui/theme';
import { useNow } from '../ui/useNow';

export interface PlatformViewHandle {
  /** Goes back in the web view. Returns false when there is nowhere to go back to. */
  goBack: () => boolean;
}

export type PlatformEvent =
  | { type: 'route'; kind: RouteKind; counts: boolean }
  | { type: 'posts'; n: number }
  | { type: 'search' }
  | { type: 'add'; handle: string }
  | { type: 'allowlist' };

interface Props {
  ref?: Ref<PlatformViewHandle>;
  platform: PlatformDef;
  visible: boolean;
  settings: PlatformSettings;
  allowlist: Account[];
  searchEndsAt: number;
  status: LimitStatus;
  limitText: string;
  onEvent: (platform: PlatformDef, event: PlatformEvent) => void;
  onEndSearch: (platform: PlatformDef) => void;
}

/** Hosts that may load inside this platform's web view. */
export function isAllowedHost(platform: PlatformDef, url: string): boolean {
  const match = /^https:\/\/([^/:?#]+)/i.exec(url);
  if (!match) return false;
  const host = match[1].toLowerCase();
  return platform.hosts.some((h) => host === h || host.endsWith('.' + h));
}

function PlatformViewInner({
  ref,
  platform,
  visible,
  settings,
  allowlist,
  searchEndsAt,
  status,
  limitText,
  onEvent,
  onEndSearch,
}: Props) {
  const c = useColors();
  // The default type parameter makes the props `never` under strict TypeScript.
  const web = useRef<WebView<object>>(null);
  const canGoBack = useRef(false);
  const [route, setRoute] = useState<RouteKind>('other');

  const config: EngineConfig = useMemo(
    () => ({
      mode: 'browse',
      platform: enginePlatform(platform, settings),
      allow: allowlist.map((a) => a.handle),
      searchEndsAt,
      locked: status.locked,
    }),
    [platform, settings, allowlist, searchEndsAt, status.locked],
  );
  const configRef = useRef(config);

  // The first script is fixed for the life of the web view. Later configs are sent with update().
  const [startScript] = useState(() => engineScript(config));

  useEffect(() => {
    configRef.current = config;
    web.current?.injectJavaScript(engineUpdateScript(config));
  }, [config]);

  useEffect(() => {
    if (!visible) web.current?.injectJavaScript(PAUSE_SCRIPT);
  }, [visible]);

  useImperativeHandle(ref, () => ({
    goBack: () => {
      if (!canGoBack.current) return false;
      web.current?.goBack();
      return true;
    },
  }));

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      const m = parseMessage(e.nativeEvent.data);
      if (!m) return;
      switch (m.t) {
        case 'route':
          setRoute(m.kind);
          // A new page load may have started with an old config.
          if (m.entry === 'load') web.current?.injectJavaScript(engineUpdateScript(configRef.current));
          onEvent(platform, { type: 'route', kind: m.kind, counts: m.entry === 'load' || m.entry === 'push' });
          break;
        case 'posts':
          if (typeof m.n === 'number' && m.n > 0) onEvent(platform, { type: 'posts', n: Math.min(m.n, 100) });
          break;
        case 'action':
          if (m.action === 'search') onEvent(platform, { type: 'search' });
          else if (m.action === 'allowlist') onEvent(platform, { type: 'allowlist' });
          else if (m.action === 'add' && typeof m.handle === 'string') onEvent(platform, { type: 'add', handle: m.handle });
          break;
      }
    },
    [onEvent, platform],
  );

  const onShouldStart = useCallback(
    (req: ShouldStartLoadRequest) => {
      if (req.url.startsWith('about:') || req.url.startsWith('blob:') || req.url.startsWith('data:')) return true;
      if (isAllowedHost(platform, req.url)) return true;
      // Other web links open in the browser. App links (intent:, vnd.youtube:) are ignored.
      if (/^https?:/i.test(req.url)) Linking.openURL(req.url).catch(() => undefined);
      return false;
    },
    [platform],
  );

  const onNav = useCallback((nav: WebViewNavigation) => {
    canGoBack.current = nav.canGoBack;
  }, []);

  const goTo = (path: string) => web.current?.injectJavaScript(`location.assign(${JSON.stringify(path)});true;`);

  const showLock = status.locked && route !== 'dm';
  const searching = searchEndsAt > 0 && !showLock;

  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, opacity: visible ? 1 : 0, zIndex: visible ? 1 : 0 }]}
      pointerEvents={visible ? 'auto' : 'none'}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      <WebView
        ref={web}
        source={{ uri: platform.origin + platform.homePath }}
        injectedJavaScriptBeforeContentLoaded={startScript}
        onMessage={onMessage}
        onShouldStartLoadWithRequest={onShouldStart}
        onNavigationStateChange={onNav}
        onRenderProcessGone={() => web.current?.reload()}
        style={{ backgroundColor: c.bg }}
        setSupportMultipleWindows={false}
        allowsBackForwardNavigationGestures
        mediaPlaybackRequiresUserAction
        allowsInlineMediaPlayback
        thirdPartyCookiesEnabled
        sharedCookiesEnabled
        domStorageEnabled
        javaScriptEnabled
        pullToRefreshEnabled={false}
        overScrollMode="never"
        textZoom={100}
      />
      {searching ? <SearchPill endsAt={searchEndsAt} onEnd={() => onEndSearch(platform)} /> : null}
      {showLock ? (
        <LockScreen
          platform={platform}
          status={status}
          limitText={limitText}
          onOpenMessages={platform.dmPath ? () => goTo(platform.dmPath!) : undefined}
        />
      ) : null}
    </View>
  );
}

export const PlatformView = memo(PlatformViewInner);

function SearchPill({ endsAt, onEnd }: { endsAt: number; onEnd: () => void }) {
  const c = useColors();
  const now = useNow(1000);
  if (now >= endsAt) return null;
  return (
    <View style={styles.pillWrap} pointerEvents="box-none">
      <View style={[styles.pill, { backgroundColor: c.accent }]}>
        <Text style={[type.caption, styles.pillText, { color: c.onAccent }]}>Search · {formatClock(endsAt - now)}</Text>
        <Text
          onPress={onEnd}
          accessibilityRole="button"
          style={[type.caption, styles.pillText, styles.pillEnd, { color: c.onAccent }]}
        >
          End
        </Text>
      </View>
    </View>
  );
}

function LockScreen({
  platform,
  status,
  limitText,
  onOpenMessages,
}: {
  platform: PlatformDef;
  status: LimitStatus;
  limitText: string;
  onOpenMessages?: () => void;
}) {
  const c = useColors();
  const now = useNow(30_000);
  const reason = status.lockedBy[0];
  const headline =
    reason === 'time'
      ? 'You have used your time for today.'
      : reason === 'refreshes'
        ? 'You have used your refreshes for today.'
        : 'You have seen your posts for today.';
  return (
    <View style={[StyleSheet.absoluteFill, styles.lock, { backgroundColor: c.bg }]}>
      <View style={styles.lockBody}>
        <Caption style={styles.lockKicker}>{platform.name.toUpperCase()} IS LOCKED</Caption>
        <Text style={[type.title, { color: c.text }]}>{headline}</Text>
        <Body muted style={styles.lockText}>
          {limitText}
        </Body>
        <Body muted>Unlocks at midnight, in {formatDuration((nextDayStart(now) - now) / 1000)}.</Body>
      </View>
      {onOpenMessages ? (
        <View style={styles.lockActions}>
          <Button title="Open messages" variant="secondary" onPress={onOpenMessages} />
          <Caption style={styles.lockCaption}>Messages stay open and never count towards a limit.</Caption>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pillWrap: { position: 'absolute', top: space.sm, left: 0, right: 0, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingLeft: space.md,
    paddingRight: space.xs,
    height: 32,
    elevation: 4,
  },
  pillText: { fontWeight: '600' },
  pillEnd: { paddingHorizontal: space.sm, paddingVertical: space.xs, marginLeft: space.xs, borderRadius: radius.sm, opacity: 0.8 },
  lock: { padding: space.xl, justifyContent: 'space-between', zIndex: 10 },
  lockBody: { flex: 1, justifyContent: 'center', maxWidth: 420 },
  lockKicker: { fontWeight: '600', letterSpacing: 0.8, marginBottom: space.md },
  lockText: { marginTop: space.sm, marginBottom: space.lg },
  lockActions: { paddingBottom: space.lg },
  lockCaption: { textAlign: 'center', marginTop: space.md },
});
