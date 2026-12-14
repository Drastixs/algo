import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, space, type, useColors } from './theme';

export function Title({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={[type.title, { color: c.text }]}>{children}</Text>;
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  const c = useColors();
  return <Text style={[type.body, { color: muted ? c.muted : c.text }, style]}>{children}</Text>;
}

export function Caption({ children, style }: { children: ReactNode; style?: object }) {
  const c = useColors();
  return <Text style={[type.caption, { color: c.muted }, style]}>{children}</Text>;
}

export function Section({ title, children, footer }: { title?: string; children: ReactNode; footer?: string }) {
  const c = useColors();
  return (
    <View style={styles.section}>
      {title ? <Text style={[type.label, styles.sectionTitle, { color: c.muted }]}>{title.toUpperCase()}</Text> : null}
      <View style={[styles.card, { backgroundColor: c.surface }]}>{children}</View>
      {footer ? <Caption style={styles.sectionFooter}>{footer}</Caption> : null}
    </View>
  );
}

export function Divider() {
  const c = useColors();
  return <View style={[styles.divider, { backgroundColor: c.border }]} />;
}

export function Row({
  label,
  detail,
  note,
  right,
  onPress,
}: {
  label: string;
  detail?: string;
  note?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const c = useColors();
  const content = (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={[type.body, { color: c.text }]}>{label}</Text>
        {note ? <View style={styles.rowNote}>{note}</View> : null}
      </View>
      {detail ? <Text style={[type.body, { color: c.muted }]}>{detail}</Text> : null}
      {right}
      {onPress ? <Text style={[type.body, styles.chevron, { color: c.muted }]}>›</Text> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} android_ripple={{ color: c.surfaceStrong }} accessibilityRole="button">
      {content}
    </Pressable>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const c = useColors();
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      accessibilityLabel={label}
      trackColor={{ false: c.surfaceStrong, true: c.accent }}
      thumbColor={value ? c.onAccent : c.bg}
    />
  );
}

export function Stepper({
  value,
  onDecrease,
  onIncrease,
  canDecrease,
  canIncrease,
  label,
}: {
  value: string;
  onDecrease: () => void;
  onIncrease: () => void;
  canDecrease: boolean;
  canIncrease: boolean;
  label: string;
}) {
  const c = useColors();
  return (
    <View style={styles.stepper}>
      <StepButton text="−" onPress={onDecrease} disabled={!canDecrease} label={`Decrease ${label}`} />
      <Text style={[type.bodyStrong, styles.stepValue, { color: c.text }]}>{value}</Text>
      <StepButton text="+" onPress={onIncrease} disabled={!canIncrease} label={`Increase ${label}`} />
    </View>
  );
}

function StepButton({ text, onPress, disabled, label }: { text: string; onPress: () => void; disabled: boolean; label: string }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.stepButton,
        { backgroundColor: pressed ? c.border : c.surfaceStrong, opacity: disabled ? 0.35 : 1 },
      ]}
    >
      <Text style={[type.bodyStrong, { color: c.text }]}>{text}</Text>
    </Pressable>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'plain';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const bg = variant === 'primary' ? c.accent : variant === 'secondary' ? c.surfaceStrong : 'transparent';
  const fg = variant === 'primary' ? c.onAccent : c.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      <Text style={[type.bodyStrong, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

/** A small text link, for actions such as "Cancel". */
export function TextAction({ title, onPress }: { title: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button">
      <Text style={[type.caption, styles.textAction, { color: c.text }]}>{title}</Text>
    </Pressable>
  );
}

export function PlatformMark({ mark, color, active, size = 24 }: { mark: string; color: string; active: boolean; size?: number }) {
  const c = useColors();
  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: active ? color : 'transparent',
          borderColor: active ? color : c.muted,
        },
      ]}
    >
      <Text style={[styles.markText, { color: active ? '#FFFFFF' : c.muted, fontSize: size * 0.42 }]}>{mark}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  section: { marginBottom: space.xl },
  sectionTitle: { marginBottom: space.sm, marginLeft: space.xs },
  sectionFooter: { marginTop: space.sm, marginHorizontal: space.xs },
  card: { borderRadius: radius.lg, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.md },
  rowText: { flex: 1 },
  rowNote: { marginTop: 2 },
  chevron: { fontSize: 22, marginTop: -2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 64, textAlign: 'center' },
  button: { height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  textAction: { fontWeight: '600', textDecorationLine: 'underline' },
  mark: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  markText: { fontWeight: '700', letterSpacing: -0.3 },
});
