import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { describeUse, type LimitKind } from './src/core/limits';
import { getPlatform, PLATFORMS, PLATFORM_IDS, type PlatformDef, type PlatformId, type RouteKind } from './src/platforms';
import { AllowlistScreen } from './src/screens/AllowlistScreen';
import { PlatformView, type PlatformEvent, type PlatformViewHandle } from './src/screens/PlatformView';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { TabBar, type Tab } from './src/screens/TabBar';
import { Toast, type ToastMessage } from './src/screens/Toast';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import {
  addToAllowlist,
  endSearch,
  finishOnboarding,
  getData,
  load,
  recordUsage,
  save,
  settlePending,
  startSearch,
  statusFor,
  usageFor,
  useData,
} from './src/state/store';
import { Body, Title } from './src/ui/components';
import { space, useColors } from './src/ui/theme';
import { useNow } from './src/ui/useNow';

export default function App() {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    load().then(
      () => setState('ready'),
      () => setState('error'),
    );
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      {state === 'ready' ? <Root /> : state === 'error' ? <LoadError /> : <Blank />}
    </SafeAreaProvider>
  );
}

function Blank() {
  const c = useColors();
  return <View style={[styles.fill, { backgroundColor: c.bg }]} />;
}

function LoadError() {
  const c = useColors();
  return (
    <View style={[styles.fill, styles.center, { backgroundColor: c.bg }]}>
      <Title>Algo could not read its data</Title>
      <Body muted style={styles.errorText}>
        Your settings are safe and were not changed. Close Algo and open it again.
      </Body>
    </View>
  );
}

function Root() {
  const data = useData();
  if (!data.onboarded) return <WelcomeScreen onStart={finishOnboarding} />;
  return <Main />;
}

function nudgeText(platform: PlatformDef, kind: LimitKind): string {
  const d = getData();
  const use = describeUse(kind, d.settings.platforms[platform.id].limits, usageFor(d, platform.id, Date.now()));
  return `${platform.name}: ${use} used today.`;
}

function Main() {
  const c = useColors();
  const data = useData();
  const [tab, setTab] = useState<Tab>('youtube');
  const [mounted, setMounted] = useState<Set<PlatformId>>(() => new Set(['youtube']));
  const [allowlistFor, setAllowlistFor] = useState<PlatformDef | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const routes = useRef<Partial<Record<PlatformId, RouteKind>>>({});
  const views = useRef<Partial<Record<PlatformId, PlatformViewHandle | null>>>({});
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const active = useRef(AppState.currentState === 'active');

  const now = useNow(1000);
  const statuses = Object.fromEntries(PLATFORM_IDS.map((id) => [id, statusFor(data, id, now)])) as Record<
    PlatformId,
    ReturnType<typeof statusFor>
  >;
  const locked = new Set(PLATFORM_IDS.filter((id) => statuses[id].locked));

  const notify = useCallback((platform: PlatformDef, kinds: LimitKind[]) => {
    if (kinds.length === 0) return;
    setToast({ id: Date.now(), text: nudgeText(platform, kinds[0]) });
  }, []);

  const select = useCallback((next: Tab) => {
    setTab(next);
    if (next !== 'stats' && next !== 'settings') setMounted((m) => (m.has(next) ? m : new Set(m).add(next)));
  }, []);

  // Time: count one second at a time while a platform is on screen, outside messages.
  useEffect(() => {
    const id = setInterval(() => {
      const current = tabRef.current;
      if (!active.current || current === 'stats' || current === 'settings') return;
      if (routes.current[current] === 'dm') return;
      if (statusFor(getData(), current, Date.now()).locked) return;
      notify(getPlatform(current), recordUsage(current, { seconds: 1 }).nudge);
    }, 1000);
    return () => clearInterval(id);
  }, [notify]);

  // Cooling-off: apply due changes now and then, and when the app returns.
  useEffect(() => {
    settlePending();
    const id = setInterval(settlePending, 60_000);
    const sub = AppState.addEventListener('change', (s) => {
      active.current = s === 'active';
      if (s === 'active') settlePending();
      else save().catch(() => undefined);
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const current = tabRef.current;
      if (current === 'stats' || current === 'settings') return false;
      return views.current[current]?.goBack() ?? false;
    });
    return () => sub.remove();
  }, []);

  const onEvent = useCallback(
    (platform: PlatformDef, event: PlatformEvent) => {
      const id = platform.id;
      switch (event.type) {
        case 'route':
          routes.current[id] = event.kind;
          if (event.kind === 'feed' && event.counts && !statusFor(getData(), id, Date.now()).locked) {
            notify(platform, recordUsage(id, { refreshes: 1 }).nudge);
          }
          break;
        case 'posts':
          if (routes.current[id] !== 'dm' && !statusFor(getData(), id, Date.now()).locked) {
            notify(platform, recordUsage(id, { posts: event.n }).nudge);
          }
          break;
        case 'search':
          startSearch(id);
          break;
        case 'add':
          addToAllowlist(id, [{ handle: event.handle, name: '', addedAt: Date.now() }]);
          break;
        case 'allowlist':
          setAllowlistFor(platform);
          break;
      }
    },
    [notify],
  );

  const onEndSearch = useCallback((platform: PlatformDef) => endSearch(platform.id), []);
  const clearToast = useCallback(() => setToast(null), []);

  return (
    <View style={[styles.fill, { backgroundColor: c.bg }]}>
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        <View style={styles.fill}>
          {PLATFORMS.filter((p) => mounted.has(p.id)).map((p) => {
            const status = statuses[p.id];
            const usage = usageFor(data, p.id, now);
            const limits = data.settings.platforms[p.id].limits;
            return (
              <PlatformView
                key={p.id}
                ref={(h) => {
                  views.current[p.id] = h;
                }}
                platform={p}
                visible={tab === p.id}
                settings={data.settings.platforms[p.id]}
                allowlist={data.allowlists[p.id]}
                searchEndsAt={data.searchEndsAt[p.id] ?? 0}
                status={status}
                limitText={status.locked ? describeUse(status.lockedBy[0], limits, usage) : ''}
                onEvent={onEvent}
                onEndSearch={onEndSearch}
              />
            );
          })}
          {tab === 'stats' ? (
            <View style={[StyleSheet.absoluteFill, styles.top]}>
              <StatsScreen />
            </View>
          ) : null}
          {tab === 'settings' ? (
            <View style={[StyleSheet.absoluteFill, styles.top]}>
              <SettingsScreen onOpenAllowlist={setAllowlistFor} />
            </View>
          ) : null}
        </View>
      </SafeAreaView>
      <TabBar tab={tab} onChange={select} locked={locked} />
      {toast ? <Toast message={toast} onDone={clearToast} /> : null}
      {allowlistFor ? (
        <AllowlistScreen
          platform={allowlistFor}
          onClose={() => setAllowlistFor(null)}
          onOpenPlatform={() => {
            const id = allowlistFor.id;
            setAllowlistFor(null);
            select(id);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { justifyContent: 'center', padding: space.xl },
  errorText: { marginTop: space.sm },
  top: { zIndex: 5 },
});
