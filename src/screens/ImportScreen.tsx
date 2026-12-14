import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import type { Account } from '../core/allowlist';
import { enginePlatform, engineScript, parseMessage, type ImportedAccount } from '../engine/engine';
import type { PlatformDef } from '../platforms/types';
import { addToAllowlist, getData } from '../state/store';
import { Body, Button, Caption, Divider } from '../ui/components';
import { radius, space, type, useColors } from '../ui/theme';

type Status = 'opening' | 'reading' | 'done' | 'login' | 'failed';

/**
 * Reads the accounts the user follows from the platform's own web page, in a
 * web view that stays behind this screen. The user picks which to add.
 */
export function ImportScreen({
  platform,
  existing,
  onClose,
  onOpenPlatform,
}: {
  platform: PlatformDef;
  existing: Account[];
  onClose: () => void;
  onOpenPlatform: () => void;
}) {
  const c = useColors();
  const [status, setStatus] = useState<Status>('opening');
  const [found, setFound] = useState<ImportedAccount[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');

  const [script] = useState(() =>
    engineScript({
      mode: 'import',
      platform: enginePlatform(platform, getData().settings.platforms[platform.id]),
      allow: [],
      searchEndsAt: 0,
      locked: false,
      importDef: platform.importFollows,
    }),
  );

  const already = useMemo(() => new Set(existing.map((a) => a.handle)), [existing]);

  const onMessage = (e: WebViewMessageEvent) => {
    const m = parseMessage(e.nativeEvent.data);
    if (!m || m.t !== 'import') return;
    if (status === 'done') return;
    setStatus(m.status);
    if (Array.isArray(m.accounts)) setFound(m.accounts.filter((a) => typeof a.handle === 'string'));
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return found;
    return found.filter((a) => a.handle.includes(q) || a.name.toLowerCase().includes(q));
  }, [found, query]);

  const choosable = found.filter((a) => !already.has(a.handle));
  const allPicked = choosable.length > 0 && choosable.every((a) => picked.has(a.handle));

  const toggle = (handle: string) => {
    const next = new Set(picked);
    if (next.has(handle)) next.delete(handle);
    else next.add(handle);
    setPicked(next);
  };

  const confirm = () => {
    const now = Date.now();
    addToAllowlist(
      platform.id,
      found.filter((a) => picked.has(a.handle)).map((a) => ({ handle: a.handle, name: a.name, addedAt: now })),
    );
    onClose();
  };

  const busy = status === 'opening' || status === 'reading';

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.fill}>
        {status !== 'done' ? (
          <WebView
            source={{ uri: platform.origin + platform.importFollows.startPath }}
            injectedJavaScriptBeforeContentLoaded={script}
            onMessage={onMessage}
            onShouldStartLoadWithRequest={(r) => r.url.startsWith('https://')}
            setSupportMultipleWindows={false}
            thirdPartyCookiesEnabled
            sharedCookiesEnabled
            mediaPlaybackRequiresUserAction
            style={styles.fill}
          />
        ) : null}
        <SafeAreaView style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: c.bg }]} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <Text style={[type.title, { color: c.text }]}>Import follows</Text>
            <Button title="Cancel" variant="plain" onPress={onClose} style={styles.cancel} />
          </View>

          {status === 'login' ? (
            <View style={styles.message}>
              <Body>Log in to {platform.name} first.</Body>
              <Body muted style={styles.gap}>
                Open the {platform.name} tab, log in on its own page, then come back here.
              </Body>
              <Button title={`Open ${platform.name}`} onPress={onOpenPlatform} />
            </View>
          ) : status === 'failed' && found.length === 0 ? (
            <View style={styles.message}>
              <Body>Algo could not read your follows.</Body>
              <Body muted style={styles.gap}>
                {platform.name} may have changed its page. You can still add accounts by username.
              </Body>
              <Button title="Back" variant="secondary" onPress={onClose} />
            </View>
          ) : (
            <>
              <View style={styles.statusRow}>
                {busy ? <ActivityIndicator color={c.muted} /> : null}
                <Caption>
                  {busy
                    ? `Reading the accounts you follow… ${found.length || ''}`
                    : `${found.length} accounts found. Choose the ones to see in Algo.`}
                </Caption>
              </View>
              {found.length > 8 ? (
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Filter"
                  placeholderTextColor={c.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[type.body, styles.input, { backgroundColor: c.surface, color: c.text }]}
                />
              ) : null}
              {choosable.length > 0 ? (
                <Pressable
                  onPress={() => setPicked(allPicked ? new Set() : new Set(choosable.map((a) => a.handle)))}
                  style={styles.selectAll}
                  accessibilityRole="button"
                >
                  <Text style={[type.bodyStrong, { color: c.text }]}>{allPicked ? 'Clear selection' : 'Select all'}</Text>
                </Pressable>
              ) : null}
              <FlatList
                data={shown}
                keyExtractor={(a) => a.handle}
                ItemSeparatorComponent={Divider}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.list}
                renderItem={({ item }) => {
                  const onList = already.has(item.handle);
                  const checked = onList || picked.has(item.handle);
                  const handle = platform.displayPrefix + item.handle;
                  return (
                    <Pressable
                      disabled={onList}
                      onPress={() => toggle(item.handle)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked, disabled: onList }}
                      style={styles.item}
                    >
                      <View style={styles.itemText}>
                        <Text style={[type.body, { color: c.text }]} numberOfLines={1}>
                          {item.name || handle}
                        </Text>
                        <Caption>{onList ? `${handle} · already added` : item.name ? handle : ' '}</Caption>
                      </View>
                      <View
                        style={[
                          styles.check,
                          { borderColor: checked ? c.accent : c.muted, backgroundColor: checked ? c.accent : 'transparent', opacity: onList ? 0.4 : 1 },
                        ]}
                      >
                        {checked ? <Text style={[styles.tick, { color: c.onAccent }]}>✓</Text> : null}
                      </View>
                    </Pressable>
                  );
                }}
              />
              <Button
                title={picked.size === 0 ? 'Choose accounts' : picked.size === 1 ? 'Add 1 account' : `Add ${picked.size} accounts`}
                onPress={confirm}
                disabled={picked.size === 0}
                style={styles.confirm}
              />
            </>
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { paddingHorizontal: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.lg, marginBottom: space.md },
  cancel: { paddingHorizontal: space.sm, marginRight: -space.sm },
  message: { flex: 1, justifyContent: 'center', paddingBottom: space.xxl },
  gap: { marginTop: space.sm, marginBottom: space.xl },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 24, marginBottom: space.md },
  input: { height: 44, borderRadius: radius.md, paddingHorizontal: space.lg, marginBottom: space.sm },
  selectAll: { paddingVertical: space.sm, alignSelf: 'flex-start' },
  list: { paddingBottom: space.lg },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md },
  itemText: { flex: 1 },
  check: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 14, fontWeight: '700', marginTop: -1 },
  confirm: { marginBottom: space.md },
});
