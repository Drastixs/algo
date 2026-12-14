import { useState } from 'react';
import { FlatList, Keyboard, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { handleFromInput, type Account } from '../core/allowlist';
import type { PlatformDef } from '../platforms/types';
import { addToAllowlist, removeFromAllowlist, useData } from '../state/store';
import { Body, Button, Caption, Divider } from '../ui/components';
import { radius, space, type, useColors } from '../ui/theme';
import { ImportScreen } from './ImportScreen';

export function displayHandle(platform: PlatformDef, handle: string): string {
  return platform.displayPrefix + handle;
}

export function AllowlistScreen({
  platform,
  onClose,
  onOpenPlatform,
}: {
  platform: PlatformDef;
  onClose: () => void;
  onOpenPlatform: () => void;
}) {
  const c = useColors();
  const list = useData().allowlists[platform.id];
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const add = () => {
    const handle = handleFromInput(platform, input);
    if (!handle) {
      setError('Enter a username or a profile link.');
      return;
    }
    if (list.some((a) => a.handle === handle)) {
      setError(`${displayHandle(platform, handle)} is already on your allowlist.`);
      return;
    }
    addToAllowlist(platform.id, [{ handle, name: '', addedAt: Date.now() }]);
    setInput('');
    setError(null);
    Keyboard.dismiss();
  };

  const sorted = [...list].reverse();

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <SafeAreaView style={[styles.screen, { backgroundColor: c.bg }]} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={[type.title, { color: c.text }]}>{platform.name} allowlist</Text>
          <Button title="Done" variant="plain" onPress={onClose} style={styles.done} />
        </View>
        <Body muted style={styles.intro}>
          Algo shows posts only from these accounts. Removing an account applies at once.
        </Body>

        <View style={styles.addRow}>
          <TextInput
            value={input}
            onChangeText={(t) => {
              setInput(t);
              setError(null);
            }}
            onSubmitEditing={add}
            placeholder={platform.addPlaceholder}
            placeholderTextColor={c.muted}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            accessibilityLabel="Account to add"
            style={[type.body, styles.input, { backgroundColor: c.surface, color: c.text }]}
          />
          <Button title="Add" onPress={add} disabled={!input.trim()} />
        </View>
        {error ? <Caption style={[styles.error, { color: c.danger }]}>{error}</Caption> : null}

        <Button
          title="Import the accounts you follow"
          variant="secondary"
          onPress={() => setImporting(true)}
          style={styles.import}
        />

        <FlatList
          data={sorted}
          keyExtractor={(a) => a.handle}
          ItemSeparatorComponent={Divider}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <Caption style={styles.count}>
              {list.length === 1 ? '1 account' : `${list.length} accounts`}
            </Caption>
          }
          ListEmptyComponent={
            <Body muted style={styles.empty}>
              No accounts yet. Until you add some, the {platform.name} feed stays empty.
            </Body>
          }
          renderItem={({ item }) => (
            <AccountRow platform={platform} account={item} onRemove={() => removeFromAllowlist(platform.id, item.handle)} />
          )}
        />
      </SafeAreaView>
      {importing ? (
        <ImportScreen
          platform={platform}
          existing={list}
          onClose={() => setImporting(false)}
          onOpenPlatform={() => {
            setImporting(false);
            onOpenPlatform();
          }}
        />
      ) : null}
    </Modal>
  );
}

function AccountRow({ platform, account, onRemove }: { platform: PlatformDef; account: Account; onRemove: () => void }) {
  const c = useColors();
  const handle = displayHandle(platform, account.handle);
  return (
    <View style={styles.accountRow}>
      <View style={styles.accountText}>
        <Text style={[type.body, { color: c.text }]} numberOfLines={1}>
          {account.name || handle}
        </Text>
        {account.name ? <Caption>{handle}</Caption> : null}
      </View>
      <Pressable
        onPress={onRemove}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${handle}`}
        style={({ pressed }) => [styles.remove, { backgroundColor: pressed ? c.surfaceStrong : c.surface }]}
      >
        <Text style={[type.caption, styles.removeText, { color: c.text }]}>Remove</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.lg },
  done: { paddingHorizontal: space.sm, marginRight: -space.sm },
  intro: { marginTop: space.xs, marginBottom: space.lg },
  addRow: { flexDirection: 'row', gap: space.sm },
  input: { flex: 1, height: 48, borderRadius: radius.md, paddingHorizontal: space.lg },
  error: { marginTop: space.sm },
  import: { marginTop: space.md },
  list: { paddingBottom: space.xxl },
  count: { marginTop: space.xl, marginBottom: space.xs },
  empty: { marginTop: space.lg },
  accountRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md },
  accountText: { flex: 1 },
  remove: { borderRadius: 999, paddingHorizontal: space.md, height: 32, justifyContent: 'center' },
  removeText: { fontWeight: '600' },
});
