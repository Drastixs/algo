import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PLATFORMS, type PlatformId } from '../platforms';
import { PlatformMark } from '../ui/components';
import { space, useColors } from '../ui/theme';

export type Tab = PlatformId | 'stats' | 'settings';

export function TabBar({ tab, onChange, locked }: { tab: Tab; onChange: (t: Tab) => void; locked: Set<PlatformId> }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { backgroundColor: c.bg, borderTopColor: c.border, paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      {PLATFORMS.map((p) => (
        <Item key={p.id} label={p.name} active={tab === p.id} onPress={() => onChange(p.id)} dimmed={locked.has(p.id)}>
          <PlatformMark mark={p.mark} color={p.color} active={tab === p.id} />
        </Item>
      ))}
      <Item label="Stats" active={tab === 'stats'} onPress={() => onChange('stats')}>
        <StatsGlyph color={tab === 'stats' ? c.text : c.muted} />
      </Item>
      <Item label="Settings" active={tab === 'settings'} onPress={() => onChange('settings')}>
        <SettingsGlyph color={tab === 'settings' ? c.text : c.muted} bg={c.bg} />
      </Item>
    </View>
  );
}

function Item({
  label,
  active,
  onPress,
  dimmed,
  children,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  dimmed?: boolean;
  children: React.ReactNode;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={dimmed ? `${label}, locked` : label}
      style={[styles.item, { opacity: dimmed && !active ? 0.45 : 1 }]}
      android_ripple={{ color: c.surface, borderless: true, radius: 36 }}
    >
      <View style={styles.icon}>{children}</View>
      <Text numberOfLines={1} style={[styles.label, { color: active ? c.text : c.muted, fontWeight: active ? '600' : '400' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function StatsGlyph({ color }: { color: string }) {
  return (
    <View style={styles.statsGlyph}>
      {[10, 18, 13].map((h, i) => (
        <View key={i} style={{ width: 4, height: h, borderRadius: 2, backgroundColor: color }} />
      ))}
    </View>
  );
}

function SettingsGlyph({ color, bg }: { color: string; bg: string }) {
  return (
    <View style={styles.settingsGlyph}>
      {[6, 13].map((left, i) => (
        <View key={i} style={styles.sliderLine}>
          <View style={{ height: 2, borderRadius: 1, backgroundColor: color }} />
          <View style={[styles.knob, { left, borderColor: color, backgroundColor: bg }]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  item: { flex: 1, alignItems: 'center', paddingBottom: space.sm, gap: space.xs },
  icon: { height: 24, justifyContent: 'center', alignItems: 'center' },
  label: { fontSize: 11, lineHeight: 14 },
  statsGlyph: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 20 },
  settingsGlyph: { width: 22, height: 20, justifyContent: 'space-around' },
  sliderLine: { justifyContent: 'center', height: 8 },
  knob: { position: 'absolute', width: 8, height: 8, borderRadius: 4, borderWidth: 2, top: 0 },
});
