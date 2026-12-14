import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, Caption } from '../ui/components';
import { space, type, useColors } from '../ui/theme';

const POINTS: [string, string][] = [
  ['Only the accounts you choose', 'Add accounts to an allowlist for each platform. Algo hides everything else, including recommendations.'],
  ['Limits that hold', 'Each platform has a daily limit for time, refreshes and posts. At the limit, it locks until midnight. Messages stay open.'],
  ['Stricter now, looser later', 'Making a limit stricter applies at once. Relaxing one waits 24 hours.'],
  ['Stays on your phone', 'You log in on each platform’s own page. Algo has no account, no server and no tracking.'],
];

export function WelcomeScreen({ onStart }: { onStart: () => void }) {
  const c = useColors();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.bg }]} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[type.display, { color: c.text }]}>Algo</Text>
        <Body muted style={styles.lead}>
          Social media, without the feed that owns you.
        </Body>
        {POINTS.map(([title, text]) => (
          <View key={title} style={styles.point}>
            <Text style={[type.bodyStrong, { color: c.text }]}>{title}</Text>
            <Body muted>{text}</Body>
          </View>
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <Button title="Get started" onPress={onStart} />
        <Caption style={styles.caption}>Start in any tab: log in, then choose who to see.</Caption>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.xl, paddingTop: space.xxl * 2 },
  lead: { marginTop: space.sm, marginBottom: space.xxl },
  point: { marginBottom: space.xl, gap: space.xs },
  footer: { paddingHorizontal: space.xl, paddingBottom: space.lg },
  caption: { textAlign: 'center', marginTop: space.md },
});
