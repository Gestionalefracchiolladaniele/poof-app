import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Poof } from '@/components/Poof';
import { DarkBg } from '@/components/DarkBg';
import { palette } from '@/lib/theme';

type Plan = 'annual' | 'monthly';

const PLANS: Record<Plan, { name: string; desc: string; price: string; per: string }> = {
  annual: { name: 'Annual', desc: 'Billed once a year', price: '€3.99', per: '/mo' },
  monthly: { name: 'Monthly', desc: 'Billed every month', price: '€7.99', per: '/mo' },
};

const PERKS = [
  'Unlimited daily sessions with Poof',
  'Deep craving insights & weekly reports',
  'Personalized Poof companion',
];

interface PaywallSheetProps {
  onStart: () => void | Promise<void>;
  onBack?: () => void;
  saving?: boolean;
}

function PaywallSheet({ onStart, onBack, saving = false }: PaywallSheetProps) {
  const [plan, setPlan] = useState<Plan>('monthly');

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <View style={styles.hero}>
        {onBack && (
          <Pressable onPress={onBack} style={styles.backBtn}>
            <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
              <Path d="M10 3L5 8l5 5" stroke="rgba(255,255,255,0.8)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
        )}
        <View style={styles.heroLabel}>
          <Text style={styles.heroLabelText}>✦ Poof Premium</Text>
        </View>
        <View style={{ marginTop: 2 }}>
          <Poof state="happy" size={88} />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Unlock <Text style={styles.cardTitleEm}>full Poof</Text>
        </Text>
        <Text style={styles.cardSub}>Start free for 7 days. Cancel anytime.</Text>

        <View style={styles.plans}>
          <Pressable
            style={[styles.plan, plan === 'annual' && styles.planSelected]}
            onPress={() => setPlan('annual')}
          >
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Best value</Text>
            </View>
            <View>
              <Text style={styles.planName}>{PLANS.annual.name}</Text>
              <Text style={styles.planDesc}>{PLANS.annual.desc}</Text>
            </View>
            <Text style={styles.planPrice}>
              {PLANS.annual.price}
              <Text style={styles.planPer}> {PLANS.annual.per}</Text>
            </Text>
          </Pressable>

          <Pressable
            style={[styles.plan, plan === 'monthly' && styles.planSelected]}
            onPress={() => setPlan('monthly')}
          >
            <View>
              <Text style={styles.planName}>{PLANS.monthly.name}</Text>
              <Text style={styles.planDesc}>{PLANS.monthly.desc}</Text>
            </View>
            <Text style={styles.planPrice}>
              {PLANS.monthly.price}
              <Text style={styles.planPer}> {PLANS.monthly.per}</Text>
            </Text>
          </Pressable>
        </View>

        <View style={styles.perks}>
          {PERKS.map((p) => (
            <View key={p} style={styles.perkRow}>
              <View style={styles.perkDot}>
                <Svg width={12} height={12} viewBox="0 0 12 12" fill="none">
                  <Path d="M2 6l3 3 5-5" stroke={palette.gold} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </View>
              <Text style={styles.perkText}>{p}</Text>
            </View>
          ))}
        </View>

        <Pressable style={[styles.btnCta, saving && { opacity: 0.6 }]} onPress={onStart} disabled={saving}>
          <Text style={styles.btnCtaText}>{saving ? 'Setting up…' : 'Start 7-day free trial'}</Text>
        </Pressable>
        <Text style={styles.legal}>No charge today · Renews automatically · Cancel anytime</Text>
      </View>
    </ScrollView>
  );
}

interface PaywallModalProps {
  visible: boolean;
  onClose: () => void;
}

export function PaywallModal({ visible, onClose }: PaywallModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: palette.bgPrimary, overflow: 'hidden' }}>
        <DarkBg />
        <PaywallSheet onStart={onClose} onBack={onClose} />
      </View>
    </Modal>
  );
}

export { PaywallSheet };

const styles = StyleSheet.create({
  hero: {
    height: 268,
    alignItems: 'center',
    paddingTop: 52,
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
  heroLabel: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 16,
  },
  heroLabelText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.9)',
  },
  card: {
    backgroundColor: 'rgba(22,17,8,0.55)',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    borderColor: 'rgba(212,175,90,0.28)',
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 28,
    flex: 1,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: palette.textOnDark,
    textAlign: 'center',
    lineHeight: 28,
  },
  cardTitleEm: { color: palette.gold },
  cardSub: {
    fontSize: 13,
    color: palette.textOnDarkMuted,
    textAlign: 'center',
    marginTop: 5,
  },
  plans: { marginTop: 14, gap: 9 },
  plan: {
    borderWidth: 1.5,
    borderColor: 'rgba(212,175,90,0.45)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.94)',
    position: 'relative',
  },
  planSelected: {
    borderColor: palette.gold,
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
  },
  planName: { fontSize: 15, fontWeight: '600', color: palette.textOnCard },
  planDesc: { fontSize: 12, color: 'rgba(44,30,12,0.5)', marginTop: 2 },
  planPrice: { fontSize: 17, fontWeight: '700', color: palette.goldDark },
  planPer: { fontSize: 12, fontWeight: '400', color: 'rgba(44,30,12,0.5)' },
  badge: {
    position: 'absolute',
    top: -10,
    right: 16,
    backgroundColor: palette.gold,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: palette.onGold,
    textTransform: 'uppercase',
  },
  perks: { marginTop: 14, gap: 7 },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  perkDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(212,175,90,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(212,175,90,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  perkText: { fontSize: 13.5, color: 'rgba(245,238,216,0.85)' },
  btnCta: {
    marginTop: 14,
    paddingVertical: 16,
    backgroundColor: palette.gold,
    borderRadius: 22,
    alignItems: 'center',
    shadowColor: palette.gold,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 30,
    elevation: 8,
  },
  btnCtaText: { color: palette.onGold, fontSize: 17, fontWeight: '700' },
  legal: {
    fontSize: 11,
    color: 'rgba(245,238,216,0.4)',
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 10,
  },
});
