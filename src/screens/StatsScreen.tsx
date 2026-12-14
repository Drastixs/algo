import { Fragment } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { describeUse } from '../core/limits';
import { formatDuration, lastDays } from '../core/time';
import { PLATFORMS } from '../platforms';
import { usageFor, useData } from '../state/store';
import { Caption, Divider, PlatformMark, Section } from '../ui/components';
import { radius, space, type, useColors } from '../ui/theme';
import { useNow } from '../ui/useNow';

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function StatsScreen() {
  const c = useColors();
  const data = useData();
  const now = useNow(30_000);

  const today = PLATFORMS.map((p) => ({ platform: p, usage: usageFor(data, p.id, now), limits: data.settings.platforms[p.id].limits }));
  const totalToday = today.reduce((sum, t) => sum + t.usage.seconds, 0);

  const days = lastDays(now, 7).map((day) => {
    const perPlatform = data.usage[day] ?? {};
    const seconds = Object.values(perPlatform).reduce((sum, u) => sum + (u?.seconds ?? 0), 0);
    const hits = Object.values(perPlatform).reduce((sum, u) => sum + (u?.hit.length ?? 0), 0);
    const [y, m, d] = day.split('-').map(Number);
    return { day, seconds, hits, label: WEEKDAY[new Date(y, m - 1, d).getDay()] };
  });
  const maxDay = Math.max(60, ...days.map((d) => d.seconds));
  const weekTotal = days.reduce((s, d) => s + d.seconds, 0);
  const weekHits = days.reduce((s, d) => s + d.hits, 0);

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.content}>
      <Caption style={styles.kicker}>TODAY</Caption>
      <Text style={[type.display, { color: c.text }]}>{formatDuration(totalToday)}</Text>
      <Caption style={styles.sub}>on social media through Algo. Messages are not counted.</Caption>

      <Section title="By platform">
        {today.map(({ platform, usage, limits }, i) => {
          const fraction = Math.min(1, usage.seconds / (limits.minutesPerDay * 60));
          const u = usage;
          return (
            <Fragment key={platform.id}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.platform}>
                <View style={styles.platformHead}>
                  <PlatformMark mark={platform.mark} color={platform.color} active size={22} />
                  <Text style={[type.bodyStrong, styles.flex, { color: c.text }]}>{platform.name}</Text>
                  <Text style={[type.body, { color: c.muted }]}>{describeUse('time', limits, u)}</Text>
                </View>
                <View style={[styles.track, { backgroundColor: c.surfaceStrong }]}>
                  <View style={[styles.fill, { width: `${fraction * 100}%`, backgroundColor: c.text }]} />
                </View>
                <Caption>
                  {describeUse('refreshes', limits, u)} · {describeUse('posts', limits, u)}
                  {u.searches ? ` · ${u.searches} ${u.searches === 1 ? 'search' : 'searches'}` : ''}
                  {u.hit.length ? ` · locked today` : ''}
                </Caption>
              </View>
            </Fragment>
          );
        })}
      </Section>

      <Section title="Last 7 days" footer={`${formatDuration(weekTotal)} in total. ${weekHits === 1 ? '1 limit' : `${weekHits} limits`} reached.`}>
        <View style={styles.week}>
          {days.map((d, i) => (
            <View key={d.day} style={styles.dayRow}>
              <Text style={[type.caption, styles.dayLabel, { color: i === days.length - 1 ? c.text : c.muted }]}>{d.label}</Text>
              <View style={[styles.dayTrack]}>
                <View
                  style={[
                    styles.dayBar,
                    { width: `${Math.max(d.seconds > 0 ? 2 : 0, (d.seconds / maxDay) * 100)}%`, backgroundColor: i === days.length - 1 ? c.text : c.muted },
                  ]}
                />
              </View>
              <Text style={[type.caption, styles.dayValue, { color: c.muted }]}>{d.seconds ? formatDuration(d.seconds) : '–'}</Text>
            </View>
          ))}
        </View>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: space.xxl },
  kicker: { marginTop: space.xl, fontWeight: '600', letterSpacing: 0.8 },
  sub: { marginTop: space.xs, marginBottom: space.xl },
  flex: { flex: 1 },
  platform: { padding: space.lg, gap: space.sm },
  platformHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  week: { padding: space.lg, gap: space.md },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dayLabel: { width: 32 },
  dayTrack: { flex: 1, height: 8, justifyContent: 'center' },
  dayBar: { height: 8, borderRadius: radius.sm },
  dayValue: { width: 72, textAlign: 'right' },
});
