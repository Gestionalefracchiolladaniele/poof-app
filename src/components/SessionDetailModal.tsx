import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { PoofMini, poofVariantForIntensity, emberForIntensity } from '@/components/PoofMini';
import { DarkBg } from '@/components/DarkBg';
import { formatDuration } from '@/lib/format';
import { palette } from '@/lib/theme';
import type { Session } from '@/types';

const INTENSITY_LABEL: Record<number, string> = {
  1: 'Faint',
  2: 'Mild',
  3: 'Moderate',
  4: 'Strong',
  5: 'Intense',
};

export interface SessionDetailModalProps {
  session: Session | null;
  visible: boolean;
  onClose: () => void;
}

export function SessionDetailModal({ session, visible, onClose }: SessionDetailModalProps) {
  if (!session) {
    return (
      <Modal visible={visible} animationType="slide" onRequestClose={onClose} />
    );
  }

  const d = new Date(session.created_at);
  const dateStr = d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const timeStr = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const isBreathe = session.mode === 'breathe';
  // Lower intensity after = relief. drop > 0 means the craving eased.
  const drop = session.intensity_before - session.intensity_after;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: palette.bgPrimary, overflow: 'hidden' }}>
        <DarkBg />
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.hero}>
            <Pressable onPress={onClose} style={styles.backBtn}>
              <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
                <Path
                  d="M10 3L5 8l5 5"
                  stroke="rgba(255,255,255,0.8)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </Pressable>
            <View style={styles.modeChip}>
              <Text style={styles.modeChipText}>
                {isBreathe ? '🌬️ Breathe session' : '💬 Chat session'}
              </Text>
            </View>
            <Text style={styles.dateLine}>{dateStr}</Text>
            <Text style={styles.timeLine}>{timeStr}</Text>
          </View>

          {/* Card */}
          <View style={styles.card}>
            {/* Food / title */}
            <Text style={styles.title}>
              {session.cigarette_type || (isBreathe ? 'Breathing session' : 'Talked with Poof')}
            </Text>

            {/* Intensity before → after row */}
            <View style={styles.moodRow}>
              <View style={styles.moodSlot}>
                <Text style={styles.moodLabel}>Before</Text>
                <PoofMini state={poofVariantForIntensity(session.intensity_before)} ember={emberForIntensity(session.intensity_before)} size={56} />
                <Text style={styles.moodValue}>{INTENSITY_LABEL[session.intensity_before] ?? '—'}</Text>
              </View>

              <View style={styles.moodArrow}>
                <Svg width={28} height={20} viewBox="0 0 28 20" fill="none">
                  <Path
                    d="M2 10 L24 10 M18 4 L24 10 L18 16"
                    stroke={palette.gold}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
                {drop !== 0 && (
                  <Text style={[styles.deltaText, drop > 0 ? styles.deltaUp : styles.deltaDown]}>
                    {drop > 0 ? `-${drop}` : `+${-drop}`}
                  </Text>
                )}
              </View>

              <View style={styles.moodSlot}>
                <Text style={styles.moodLabel}>After</Text>
                <PoofMini state={poofVariantForIntensity(session.intensity_after)} ember={emberForIntensity(session.intensity_after)} size={56} />
                <Text style={styles.moodValue}>{INTENSITY_LABEL[session.intensity_after] ?? '—'}</Text>
              </View>
            </View>

            {/* Stats row */}
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statVal}>{formatDuration(session.duration)}</Text>
                <Text style={styles.statLbl}>Duration</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statVal}>
                  {drop > 0 ? `-${drop}` : drop === 0 ? '—' : `+${-drop}`}
                </Text>
                <Text style={styles.statLbl}>Craving shift</Text>
              </View>
            </View>

            {/* Recap */}
            <Text style={styles.section}>Poof's recap</Text>
            <View style={styles.recapBox}>
              <Text style={styles.recapText}>
                {session.recap_text || 'No recap was generated for this session.'}
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  backBtn: {
    position: 'absolute',
    top: 50,
    left: 16,
    zIndex: 10,
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeChip: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 14,
  },
  modeChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.92)',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  dateLine: { fontSize: 18, fontWeight: '700', color: 'white', marginTop: 14 },
  timeLine: { fontSize: 13, color: 'rgba(255,255,255,0.6)', marginTop: 4 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 36,
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: palette.textOnCard,
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  moodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    backgroundColor: 'rgba(168,136,40,0.07)',
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  moodSlot: { flex: 1, alignItems: 'center', gap: 6 },
  moodLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(44,30,12,0.5)',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  moodValue: { fontSize: 14, fontWeight: '700', color: palette.textOnCard },
  moodArrow: { alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  deltaText: { fontSize: 13, fontWeight: '700' },
  deltaUp: { color: '#1A6B44' },
  deltaDown: { color: '#8A1840' },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(168,136,40,0.07)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 3,
  },
  statVal: { fontSize: 20, fontWeight: '700', color: palette.textOnCard },
  statLbl: { fontSize: 11, color: 'rgba(44,30,12,0.55)', fontWeight: '500' },
  section: {
    fontSize: 11,
    fontWeight: '700',
    color: palette.goldDark,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginTop: 22,
    marginBottom: 10,
  },
  recapBox: {
    backgroundColor: 'rgba(168,136,40,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(168,136,40,0.2)',
    borderRadius: 18,
    padding: 16,
  },
  recapText: { fontSize: 14, lineHeight: 22, color: palette.textOnCard },
});
