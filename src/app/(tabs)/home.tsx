import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Poof } from '@/components/Poof';
import { DarkBg } from '@/components/DarkBg';
import { TabBar } from '@/components/TabBar';
import { TodayIntensityDisplay } from '@/components/TodayIntensityDisplay';
import { useAuthStore } from '@/lib/auth-store';
import { palette } from '@/lib/theme';
import { formatDuration } from '@/lib/format';
import {
  useRecentSessions,
  useSessionStore,
  useStreak,
  useTodaySession,
} from '@/lib/session-store';
import { useSyncPulse } from '@/lib/use-pulse';
import type { Session } from '@/types';

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

// Lower craving intensity after a session is the good outcome.
function chipForIntensity(after: number | null) {
  if (after === null) return { bg: '#FFF5E6', color: '#7A5010', label: 'Mixed' };
  if (after <= 2) return { bg: '#E6FAF0', color: '#1A6B44', label: 'Eased' };
  if (after === 3) return { bg: '#FFF5E6', color: '#7A5010', label: 'Mixed' };
  return { bg: '#FFE6F0', color: '#8A1840', label: 'Strong' };
}

function intensityLabel(m: number | null | undefined) {
  if (!m) return '—';
  if (m <= 2) return 'Low';
  if (m === 3) return 'Mid';
  return 'High';
}

// All PulseCard instances share the exact same sharedScale — perfectly in sync
function PulseCard({ style, children }: { style?: any; children: React.ReactNode }) {
  const scale = useSyncPulse();
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}

export default function HomeScreen() {
  const name = useAuthStore((s) => s.user?.name ?? 'friend');
  const userId = useAuthStore((s) => s.user?.id);
  const firstName = name.split(' ')[0];
  const streak = useStreak();
  const todaySession = useTodaySession();
  const recent = useRecentSessions();
  const { loadStreak, loadTodaySession, loadRecentSessions } = useSessionStore.getState();

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      loadStreak(userId).catch(console.error);
      loadTodaySession(userId).catch(console.error);
      loadRecentSessions(userId).catch(console.error);
    }, [userId]),
  );

  const today = new Date();
  const dateStr = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const greeting = (() => {
    const h = today.getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  const totalSessions = recent.length;
  const avgIntensityNum = recent.length
    ? Math.round(recent.reduce((acc, s) => acc + (s.intensity_after ?? 0), 0) / recent.length)
    : null;

  const weekHeights = computeWeekHeights(recent);

  return (
    <View style={styles.screen}>
      <DarkBg />

      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.dateStr}>{dateStr}</Text>
          <Text style={styles.greet}>
            {greeting}, {firstName} ✦
          </Text>
        </View>

        {/* Check-in card — pulse */}
        <PulseCard style={styles.checkin}>
          <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }} onPress={() => router.push('/session')}>
            <View style={styles.ciLeft}>
              <View style={styles.ciTag}>
                <Text style={styles.ciTagText}>Today</Text>
              </View>
              <Text style={styles.ciTitle}>
                {todaySession ? 'Session done ✓' : 'Ready for your\ndaily session?'}
              </Text>
              <Text style={styles.ciSub}>
                {todaySession ? 'Tap to start another' : '~10 min · Poof is here'}
              </Text>
              <View style={styles.ciBtn}>
                <Text style={styles.ciBtnText}>
                  {todaySession ? 'New session' : 'Start session'}
                </Text>
              </View>
            </View>
            <View style={styles.ciMascot}>
              <Poof state={todaySession ? 'happy' : 'idle'} size={64} glow={false} />
            </View>
          </Pressable>
        </PulseCard>

        {/* Last session's intensity — read-only display */}
        <PulseCard style={styles.moodCheckinWrap}>
          <TodayIntensityDisplay />
        </PulseCard>

        {/* Streak cards — pulse */}
        <Text style={styles.secTitle}>Your streak</Text>
        <View style={styles.streakRow}>
          <PulseCard style={styles.streakCard}>
            <Text style={styles.sv}>{streak} 🔥</Text>
            <Text style={styles.sl}>Day streak</Text>
          </PulseCard>
          <PulseCard style={styles.streakCard}>
            <Text style={[styles.sv, { color: palette.goldDark }]}>{totalSessions}</Text>
            <Text style={styles.sl}>Sessions total</Text>
          </PulseCard>
          <PulseCard style={styles.streakCard}>
            <Text style={[styles.sv, { fontSize: 20 }]}>{intensityLabel(avgIntensityNum)}</Text>
            <Text style={styles.sl}>Avg. craving</Text>
          </PulseCard>
        </View>

        {/* Week bars */}
        <Text style={styles.secTitle}>This week</Text>
        <PulseCard style={styles.weekCard}>
          <View style={styles.weekRow}>
            {DAYS.map((d, i) => {
              const isNow = i === new Date().getDay() - 1 || (new Date().getDay() === 0 && i === 6);
              const h = weekHeights[i] || 0;
              return (
                <View key={d} style={styles.wd}>
                  {h === 0 ? (
                    <View style={[styles.wb, { height: 20, backgroundColor: 'rgba(168,136,40,0.25)' }]} />
                  ) : (
                    <View style={[styles.wb, { height: Math.max(h, 10), backgroundColor: palette.gold }]} />
                  )}
                  <Text style={[styles.wl, isNow && { color: palette.goldDark, fontWeight: '700' }]}>{d}</Text>
                </View>
              );
            })}
          </View>
        </PulseCard>

        {/* Recent sessions */}
        <Text style={styles.secTitle}>Recent sessions</Text>
        <PulseCard style={styles.recentCard}>
          {recent.slice(0, 5).map((s, i) => {
            const d = new Date(s.created_at);
            const day = d.getDate();
            const lbl = d.toLocaleDateString('en-US', { weekday: 'short' });
            const cs = chipForIntensity(s.intensity_after ?? null);
            return (
              <View key={s.id} style={[styles.moodItem, i > 0 && styles.moodItemBorder]}>
                <View style={styles.md}>
                  <Text style={styles.mdN}>{day}</Text>
                  <Text style={styles.mdL}>{lbl}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mt}>{s.cigarette_type || (s.mode === 'breathe' ? 'Breathing session' : 'Talked with Poof')}</Text>
                  <Text style={styles.mn} numberOfLines={2}>
                    {s.recap_text || `${formatDuration(s.duration)} · ${s.mode}`}
                  </Text>
                </View>
                <View style={[styles.chip, { backgroundColor: cs.bg }]}>
                  <Text style={[styles.chipText, { color: cs.color }]}>{cs.label}</Text>
                </View>
              </View>
            );
          })}
          {recent.length === 0 && (
            <Text style={styles.emptyText}>
              No sessions yet — tap "Start session" the next time a craving hits 💨
            </Text>
          )}
        </PulseCard>
      </ScrollView>

      <TabBar />
    </View>
  );
}

function computeWeekHeights(sessions: Session[]): number[] {
  const buckets = [0, 0, 0, 0, 0, 0, 0];
  const now = new Date();
  const sevenAgo = new Date();
  sevenAgo.setDate(now.getDate() - 6);

  for (const s of sessions) {
    const d = new Date(s.created_at);
    if (d < sevenAgo) continue;
    const day = d.getDay();
    const idx = day === 0 ? 6 : day - 1;
    buckets[idx] += Math.max(s.duration / 60, 5);
  }
  const max = Math.max(...buckets, 1);
  return buckets.map((b) => Math.round((b / max) * 52));
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.bgPrimary, overflow: 'hidden' },
  scroll: { flex: 1 },
  header: { paddingHorizontal: 22, paddingTop: 60, paddingBottom: 14 },
  dateStr: { fontSize: 13, fontWeight: '500', color: 'rgba(245,238,216,0.55)' },
  greet: { fontSize: 27, fontWeight: '700', color: 'white', marginTop: 3 },
  secTitle: {
    fontSize: 12, fontWeight: '600', color: 'rgba(245,238,216,0.42)',
    letterSpacing: 1.5, textTransform: 'uppercase',
    paddingHorizontal: 22, paddingTop: 20, paddingBottom: 10,
  },
  checkin: {
    marginHorizontal: 18,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)',
    borderRadius: 26, padding: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2, shadowRadius: 40, elevation: 8,
  },
  ciLeft: { flex: 1 },
  ciMascot: { width: 70, height: 150, alignItems: 'center', justifyContent: 'center' },
  ciTag: {
    backgroundColor: 'rgba(168,136,40,0.1)', borderRadius: 10,
    paddingVertical: 3, paddingHorizontal: 10, alignSelf: 'flex-start',
  },
  ciTagText: { fontSize: 11, fontWeight: '600', color: '#A88828', letterSpacing: 1, textTransform: 'uppercase' },
  ciTitle: { fontSize: 20, fontWeight: '700', color: '#2C1E0C', marginTop: 8, lineHeight: 24 },
  ciSub: { fontSize: 13, color: 'rgba(44,30,12,0.52)', marginTop: 4 },
  ciBtn: {
    backgroundColor: '#A88828', borderRadius: 14,
    paddingVertical: 10, paddingHorizontal: 16, marginTop: 14, alignSelf: 'flex-start',
    shadowColor: '#A88828', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35, shadowRadius: 20, elevation: 6,
  },
  ciBtnText: { color: 'white', fontSize: 14, fontWeight: '700' },
  streakRow: { paddingHorizontal: 18, flexDirection: 'row', gap: 10 },
  streakCard: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)',
    borderRadius: 20, paddingVertical: 16, paddingHorizontal: 14, gap: 4,
  },
  sv: { fontSize: 28, fontWeight: '700', color: '#2C1E0C', lineHeight: 30 },
  sl: { fontSize: 12, color: 'rgba(44,30,12,0.52)', fontWeight: '500' },
  moodCheckinWrap: { marginHorizontal: 18, marginTop: 12, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  weekCard: { marginHorizontal: 18, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 20, paddingVertical: 14, paddingHorizontal: 14 },
  weekRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  wd: { flex: 1, alignItems: 'center', gap: 5 },
  wb: { width: '100%', borderRadius: 5 },
  wl: { fontSize: 10, fontWeight: '600', color: 'rgba(44,30,12,0.4)' },
  moodList: { paddingHorizontal: 18, gap: 9 },
  recentCard: {
    marginHorizontal: 18,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 22,
    paddingHorizontal: 15,
    paddingVertical: 4,
  },
  moodItem: {
    paddingVertical: 13,
    flexDirection: 'row', alignItems: 'center', gap: 13,
  },
  moodItemBorder: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(44,30,12,0.06)',
  },
  md: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: 'rgba(168,136,40,0.1)',
    alignItems: 'center', justifyContent: 'center',
  },
  mdN: { fontSize: 15, fontWeight: '700', color: '#A88828', lineHeight: 16 },
  mdL: { fontSize: 9, fontWeight: '600', color: 'rgba(168,136,40,0.6)', textTransform: 'uppercase' },
  mt: { fontSize: 14, fontWeight: '600', color: '#2C1E0C' },
  mn: { fontSize: 12, color: 'rgba(44,30,12,0.52)', marginTop: 2, lineHeight: 16 },
  chip: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 10 },
  chipText: { fontSize: 11, fontWeight: '600' },
  emptyCard: { backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 18, padding: 22, alignItems: 'center' },
  emptyText: { color: 'rgba(44,30,12,0.6)', fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
});
