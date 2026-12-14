import Constants from 'expo-constants';
import { Fragment, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Limits } from '../core/limits';
import {
  COOLING_OFF_OPTIONS,
  getValue,
  pendingFor,
  targetValue,
  type SettingKey,
  type SettingsState,
} from '../core/settings';
import { formatDuration } from '../core/time';
import { PLATFORMS, type PlatformDef } from '../platforms';
import { changeSetting, useData } from '../state/store';
import { Caption, Divider, PlatformMark, Row, Section, Stepper, TextAction, Toggle } from '../ui/components';
import { space, type, useColors } from '../ui/theme';
import { useNow } from '../ui/useNow';

interface LimitSpec {
  limit: keyof Limits;
  label: string;
  options: number[];
  format: (v: number) => string;
}

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let v = from; v <= to; v += step) out.push(v);
  return out;
}

const LIMIT_SPECS: LimitSpec[] = [
  {
    limit: 'minutesPerDay',
    label: 'Time per day',
    options: [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180, 240],
    format: (v) => formatDuration(v * 60),
  },
  { limit: 'refreshesPerDay', label: 'Refreshes per day', options: range(1, 30, 1), format: (v) => String(v) },
  { limit: 'postsPerDay', label: 'Posts shown per day', options: [10, 20, 30, 40, 50, 75, 100, 150, 200, 300, 500], format: (v) => String(v) },
];

function step(options: number[], value: number, direction: 1 | -1): number | null {
  if (direction === 1) return options.find((o) => o > value) ?? null;
  return [...options].reverse().find((o) => o < value) ?? null;
}

function hoursText(h: number): string {
  return h % 24 === 0 ? (h === 24 ? '1 day' : `${h / 24} days`) : `${h} h`;
}

export function SettingsScreen({ onOpenAllowlist }: { onOpenAllowlist: (p: PlatformDef) => void }) {
  const c = useColors();
  const data = useData();
  const [platform, setPlatform] = useState<PlatformDef>(PLATFORMS[0]);
  const state: SettingsState = { settings: data.settings, pending: data.pending };
  const now = useNow(30_000);
  const cooling = hoursText(data.settings.coolingOffHours);

  const pendingNote = (key: SettingKey, describe: (v: number | boolean) => string) => {
    const p = pendingFor(state, key);
    if (!p) return undefined;
    return (
      <View style={styles.pending}>
        <Caption>
          {describe(p.value)} in {formatDuration((p.effectiveAt - now) / 1000)}
        </Caption>
        <TextAction title="Cancel" onPress={() => changeSetting(key, getValue(data.settings, key))} />
      </View>
    );
  };

  const allowCount = data.allowlists[platform.id].length;

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
      <Text style={[type.title, styles.heading, { color: c.text }]}>Settings</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
        {PLATFORMS.map((p) => {
          const active = p.id === platform.id;
          return (
            <Pressable
              key={p.id}
              onPress={() => setPlatform(p)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.chip, { backgroundColor: active ? c.accent : c.surface }]}
            >
              <PlatformMark mark={p.mark} color={p.color} active={active} size={20} />
              <Text style={[type.bodyStrong, { color: active ? c.onAccent : c.text }]}>{p.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Section title="Accounts">
        <Row
          label="Allowlist"
          detail={allowCount === 1 ? '1 account' : `${allowCount} accounts`}
          onPress={() => onOpenAllowlist(platform)}
        />
      </Section>

      <Section title="Hide" footer={`Hiding applies at once. Showing waits ${cooling}.`}>
        {platform.filters.map((f, i) => {
          const key: SettingKey = { kind: 'filter', platform: platform.id, id: f.id };
          const target = targetValue(state, key) as boolean;
          return (
            <Fragment key={f.id}>
              {i > 0 ? <Divider /> : null}
              <Row
                label={f.label}
                note={pendingNote(key, () => 'Shown')}
                right={<Toggle label={`Hide ${f.label}`} value={target} onChange={(v) => changeSetting(key, v)} />}
              />
            </Fragment>
          );
        })}
      </Section>

      <Section title="Daily limits" footer={`Lower limits apply at once. Higher limits wait ${cooling}. Algo nudges you at 80% and locks ${platform.name} at the limit. Messages are never counted.`}>
        {LIMIT_SPECS.map((spec, i) => {
          const key: SettingKey = { kind: 'limit', platform: platform.id, limit: spec.limit };
          const target = targetValue(state, key) as number;
          const down = step(spec.options, target, -1);
          const up = step(spec.options, target, 1);
          return (
            <Fragment key={spec.limit}>
              {i > 0 ? <Divider /> : null}
              <Row
                label={spec.label}
                note={pendingNote(key, (v) => `Rises to ${spec.format(v as number)}`)}
                right={
                  <Stepper
                    label={spec.label}
                    value={spec.format(target)}
                    canDecrease={down !== null}
                    canIncrease={up !== null}
                    onDecrease={() => down !== null && changeSetting(key, down)}
                    onIncrease={() => up !== null && changeSetting(key, up)}
                  />
                }
              />
            </Fragment>
          );
        })}
      </Section>

      <Section
        title="All platforms"
        footer="A longer cooling-off period applies at once. A shorter one waits for the current period."
      >
        {(() => {
          const key: SettingKey = { kind: 'coolingOff' };
          const target = targetValue(state, key) as number;
          const down = step(COOLING_OFF_OPTIONS, target, -1);
          const up = step(COOLING_OFF_OPTIONS, target, 1);
          return (
            <Row
              label="Cooling-off period"
              note={pendingNote(key, (v) => `Shortens to ${hoursText(v as number)}`)}
              right={
                <Stepper
                  label="cooling-off period"
                  value={hoursText(target)}
                  canDecrease={down !== null}
                  canIncrease={up !== null}
                  onDecrease={() => down !== null && changeSetting(key, down)}
                  onIncrease={() => up !== null && changeSetting(key, up)}
                />
              }
            />
          );
        })()}
      </Section>

      <View style={styles.about}>
        <Caption style={styles.center}>Everything stays on this device. No account, no tracking, no ads.</Caption>
        <Caption style={styles.center}>Algo {Constants.expoConfig?.version ?? ''}</Caption>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: space.xxl },
  heading: { marginTop: space.lg, marginBottom: space.lg },
  chipScroll: { marginHorizontal: -space.lg, marginBottom: space.xl },
  chips: { paddingHorizontal: space.lg, gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 40, borderRadius: 999, paddingLeft: space.sm, paddingRight: space.lg },
  pending: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  about: { gap: space.xs, marginTop: space.sm },
  center: { textAlign: 'center' },
});
