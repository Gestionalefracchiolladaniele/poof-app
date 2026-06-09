import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Poof } from '@/components/Poof';
import { PoofMini, poofVariantForIntensity, emberForIntensity } from '@/components/PoofMini';
import { DarkBg } from '@/components/DarkBg';
import { CigaretteIcon, CIGARETTE_VARIANTS, CigaretteVariant, resolveCigaretteVariant } from '@/components/CigaretteIcon';
import { useAuthStore } from '@/lib/auth-store';
import { palette } from '@/lib/theme';
import { CRISIS_MESSAGE, useActiveSession, useSessionStore } from '@/lib/session-store';
import type { CravingMode, Intensity } from '@/types';

type Phase = 'cigarette' | 'trigger' | 'intensity' | 'choice' | 'active' | 'end-intensity' | 'reflect' | 'end';

const TRIGGERS: { id: string; icon: string; label: string }[] = [
  { id: 'coffee', icon: '☕', label: 'Coffee' },
  { id: 'after_meal', icon: '🍽️', label: 'After a meal' },
  { id: 'stress', icon: '😤', label: 'Stress' },
  { id: 'boredom', icon: '😶', label: 'Boredom' },
  { id: 'social', icon: '👥', label: 'Social' },
  { id: 'alcohol', icon: '🍺', label: 'Alcohol' },
  { id: 'driving', icon: '🚗', label: 'Driving' },
  { id: 'waking', icon: '😴', label: 'Waking up' },
  { id: 'other', icon: '✨', label: 'Other' },
];

export default function SessionScreen() {
  const [phase, setPhase] = useState<Phase>('cigarette');
  const [cigType, setCigType] = useState<CigaretteVariant>('regular');
  const [trigger, setTrigger] = useState<string>('');
  const [intensityBefore, setIntensityBefore] = useState<Intensity | null>(null);
  const [intensityAfter, setIntensityAfter] = useState<Intensity | null>(null);
  const [mode, setMode] = useState<CravingMode>('chat');
  const [reflection, setReflection] = useState('');
  const [starting, setStarting] = useState(false);
  const [exitConfirm, setExitConfirm] = useState(false);
  const userId = useAuthStore((s) => s.user?.id);
  const { startSession, reset, discardActiveSession } = useSessionStore.getState();

  const cigLabel = CIGARETTE_VARIANTS.find((c) => c.variant === cigType)?.label ?? 'Cigarette';

  const close = () => {
    reset();
    router.replace('/(tabs)/home');
  };

  const requestExitActive = () => setExitConfirm(true);
  const confirmExit = () => {
    setExitConfirm(false);
    discardActiveSession().catch(console.warn);
    router.replace('/(tabs)/home');
  };
  const dismissExit = () => setExitConfirm(false);

  const onStart = async (selectedMode: CravingMode) => {
    if (!userId) {
      Alert.alert('Account error', 'No user account found. Please sign out and sign in again.');
      return;
    }
    if (starting || !intensityBefore) return;
    setStarting(true);
    setMode(selectedMode);
    try {
      await startSession({
        userId,
        cigarette_type: cigLabel,
        trigger,
        mode: selectedMode,
        intensity_before: intensityBefore,
      });
      setPhase('active');
    } catch (e: any) {
      Alert.alert('Could not start session', e?.message ?? String(e));
    } finally {
      setStarting(false);
    }
  };

  if (phase === 'cigarette')
    return <CigarettePicker onBack={close} value={cigType} setValue={setCigType} onNext={() => setPhase('trigger')} />;
  if (phase === 'trigger')
    return (
      <TriggerPicker onBack={() => setPhase('cigarette')} value={trigger} setValue={setTrigger} onNext={() => setPhase('intensity')} />
    );
  if (phase === 'intensity')
    return (
      <IntensityPicker
        title="How strong is the craving?"
        cigType={cigType}
        onBack={() => setPhase('trigger')}
        value={intensityBefore}
        setValue={setIntensityBefore}
        onNext={() => setPhase('choice')}
      />
    );
  if (phase === 'choice')
    return <ChoiceScreen cigType={cigType} onBack={() => setPhase('intensity')} onContinue={(m) => onStart(m)} starting={starting} />;
  if (phase === 'end-intensity')
    return (
      <IntensityPicker
        title="How strong is it now?"
        cigType={cigType}
        onBack={() => setPhase('active')}
        value={intensityAfter}
        setValue={setIntensityAfter}
        onNext={() => setPhase(mode === 'breathe' ? 'reflect' : 'end')}
      />
    );
  if (phase === 'reflect' && intensityAfter)
    return (
      <ReflectScreen
        intensityBefore={intensityBefore}
        intensityAfter={intensityAfter}
        reflection={reflection}
        setReflection={setReflection}
        onBack={() => setPhase('end-intensity')}
        onNext={() => setPhase('end')}
      />
    );
  if (phase === 'end' && intensityAfter)
    return <EndScreen intensityAfter={intensityAfter} mode={mode} reflection={reflection} onClose={close} />;

  const activeScreen =
    mode === 'breathe' ? (
      <BreatheScreen onBack={requestExitActive} onComplete={() => setPhase('end-intensity')} />
    ) : (
      <ChatScreen onEnd={() => setPhase('end-intensity')} onBack={requestExitActive} />
    );

  return (
    <>
      {activeScreen}
      <ExitConfirmModal visible={exitConfirm} mode={mode} onKeep={dismissExit} onExit={confirmExit} />
    </>
  );
}

function ExitConfirmModal({
  visible,
  mode,
  onKeep,
  onExit,
}: {
  visible: boolean;
  mode: CravingMode;
  onKeep: () => void;
  onExit: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onKeep}>
      <Pressable style={exitStyles.backdrop} onPress={onKeep}>
        <Pressable style={exitStyles.card} onPress={(e) => e.stopPropagation()}>
          <View style={exitStyles.iconWrap}>
            <Poof state="curious" size={90} glow={false} />
          </View>
          <Text style={exitStyles.title}>Leave session?</Text>
          <Text style={exitStyles.body}>
            Your current {mode === 'breathe' ? 'breathing' : 'conversation'} won't be saved and will be lost.
          </Text>
          <Pressable style={exitStyles.btnKeep} onPress={onKeep}>
            <Text style={exitStyles.btnKeepText}>Keep going</Text>
          </Pressable>
          <Pressable style={exitStyles.btnExit} onPress={onExit}>
            <Text style={exitStyles.btnExitText}>Exit without saving</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const exitStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,5,3,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderRadius: 26,
    paddingTop: 8,
    paddingBottom: 22,
    paddingHorizontal: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 36,
    elevation: 12,
  },
  iconWrap: { marginTop: -10 },
  title: { fontSize: 22, fontWeight: '700', color: palette.textOnCard, marginTop: 4, textAlign: 'center' },
  body: {
    fontSize: 14,
    color: 'rgba(44,30,12,0.62)',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    paddingHorizontal: 6,
  },
  btnKeep: {
    marginTop: 20,
    width: '100%',
    backgroundColor: palette.gold,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnKeepText: { color: palette.onGold, fontSize: 15, fontWeight: '700' },
  btnExit: { marginTop: 10, width: '100%', paddingVertical: 12, alignItems: 'center' },
  btnExitText: { color: '#B84545', fontSize: 14, fontWeight: '600' },
});

function BackButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable style={styles.backBtnTL} onPress={onPress} disabled={disabled}>
      <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
        <Path d="M10 3L5 8l5 5" stroke="rgba(245,238,216,0.8)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

/* ═════ CIGARETTE PICKER ═════ */
function CigarettePicker({
  onBack,
  value,
  setValue,
  onNext,
}: {
  onBack: () => void;
  value: CigaretteVariant;
  setValue: (v: CigaretteVariant) => void;
  onNext: () => void;
}) {
  return (
    <View style={styles.screen}>
      <DarkBg />
      <BackButton onPress={onBack} />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={{ marginTop: 20 }}>
          <Poof state="curious" size={96} cigarette={value} />
        </View>
        <Text style={styles.title}>What are you{'\n'}reaching for?</Text>
        <Text style={styles.sub}>Pick what the craving is for.</Text>

        <View style={styles.cigGrid}>
          {CIGARETTE_VARIANTS.map((c) => {
            const sel = value === c.variant;
            return (
              <Pressable
                key={c.variant}
                onPress={() => setValue(c.variant)}
                style={[styles.cigCell, sel && styles.cigCellSel]}
              >
                <CigaretteIcon variant={c.variant} size={48} lit />
                <Text style={[styles.cigLabel, sel && styles.cigLabelSel]}>{c.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          <Pressable style={styles.btnMain} onPress={onNext}>
            <Text style={styles.btnMainText}>Continue</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

/* ═════ TRIGGER PICKER ═════ */
function TriggerPicker({
  onBack,
  value,
  setValue,
  onNext,
}: {
  onBack: () => void;
  value: string;
  setValue: (v: string) => void;
  onNext: () => void;
}) {
  return (
    <View style={styles.screen}>
      <DarkBg />
      <BackButton onPress={onBack} />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={{ marginTop: 20 }}>
          <Poof state="wink" size={110} />
        </View>
        <Text style={styles.title}>What set it{'\n'}off?</Text>
        <Text style={styles.sub}>No wrong answer — just a quick note.</Text>

        <View style={styles.chipsWrap}>
          {TRIGGERS.map((t) => {
            const sel = value === t.label;
            return (
              <Pressable
                key={t.id}
                onPress={() => setValue(sel ? '' : t.label)}
                style={[styles.trigChip, sel && styles.trigChipSel]}
              >
                <Text style={styles.trigIcon}>{t.icon}</Text>
                <Text style={[styles.trigText, sel && styles.trigTextSel]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          <Pressable style={styles.btnMain} onPress={onNext}>
            <Text style={styles.btnMainText}>Continue</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

/* ═════ INTENSITY PICKER ═════ */
const INTENSITY_OPTS: { i: Intensity; label: string }[] = [
  { i: 1, label: 'Faint' },
  { i: 2, label: 'Mild' },
  { i: 3, label: 'Medium' },
  { i: 4, label: 'Strong' },
  { i: 5, label: 'Intense' },
];

function IntensityPicker({
  title,
  cigType,
  onBack,
  value,
  setValue,
  onNext,
}: {
  title: string;
  cigType: CigaretteVariant;
  onBack: () => void;
  value: Intensity | null;
  setValue: (m: Intensity) => void;
  onNext: () => void;
}) {
  // The header mascot previews the currently-selected intensity (face + ember).
  const headerState = value ? poofVariantForIntensity(value) : 'idle';
  const headerEmber = value ? emberForIntensity(value) : 0.55;
  return (
    <View style={styles.screen}>
      <DarkBg />
      <BackButton onPress={onBack} />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={{ marginTop: 30 }}>
          <Poof state={headerState} size={130} cigarette={cigType} ember={headerEmber} />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>One tap. No words needed.</Text>

        <View style={styles.moodRow}>
          {INTENSITY_OPTS.map((o) => {
            const sel = value === o.i;
            return (
              <Pressable key={o.i} onPress={() => setValue(o.i)} style={[styles.moodBtn, sel && styles.moodBtnSel]}>
                <PoofMini state={poofVariantForIntensity(o.i)} ember={emberForIntensity(o.i)} size={48} />
                <Text style={[styles.moodLbl, sel && { color: palette.goldDark, fontWeight: '700' }]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          <Pressable style={[styles.btnMain, !value && { opacity: 0.5 }]} disabled={!value} onPress={onNext}>
            <Text style={styles.btnMainText}>Continue</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

/* ═════ CHOICE ═════ */
function ChoiceScreen({
  cigType,
  onBack,
  onContinue,
  starting,
}: {
  cigType: CigaretteVariant;
  onBack: () => void;
  onContinue: (mode: CravingMode) => void;
  starting?: boolean;
}) {
  const [selected, setSelected] = useState<CravingMode | null>(null);
  return (
    <View style={styles.screen}>
      <DarkBg />
      <BackButton onPress={onBack} disabled={starting} />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={{ marginTop: 30 }}>
          <Poof state="happy" size={130} cigarette={cigType} />
        </View>
        <Text style={styles.title}>How do you{'\n'}want to ride it out?</Text>
        <Text style={styles.sub}>Both work. You choose.</Text>

        <Pressable
          style={[styles.choiceCard, selected === 'chat' && styles.choiceCardSel, starting && { opacity: 0.6 }]}
          onPress={() => setSelected('chat')}
          disabled={starting}
        >
          <View style={styles.choiceIcon}>
            <Text style={{ fontSize: 28 }}>💬</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.choiceCardTitle}>Talk to Poof</Text>
            <Text style={styles.choiceCardDesc}>A conversation while it passes</Text>
          </View>
        </Pressable>

        <Pressable
          style={[styles.choiceCard, selected === 'breathe' && styles.choiceCardSel, starting && { opacity: 0.6 }]}
          onPress={() => setSelected('breathe')}
          disabled={starting}
        >
          <View style={styles.choiceIcon}>
            <Text style={{ fontSize: 28 }}>🌬️</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.choiceCardTitle}>Breathe</Text>
            <Text style={styles.choiceCardDesc}>5 min guided breathing</Text>
          </View>
        </Pressable>

        <View style={styles.actions}>
          <Pressable
            style={[styles.btnMain, (!selected || starting) && { opacity: 0.5 }]}
            disabled={!selected || starting}
            onPress={() => selected && onContinue(selected)}
          >
            <Text style={styles.btnMainText}>{starting ? 'Starting…' : 'Continue'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

/* ═════ CHAT (Talk to Poof) ═════ */
function ChatScreen({ onEnd, onBack }: { onEnd: () => void; onBack: () => void }) {
  const { session, messages, poofState, isStreaming, isCrisis, sendMessage } = useActiveSession();
  const [input, setInput] = useState('');
  const [timer, setTimer] = useState(0);
  const [puffing, setPuffing] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const puff = useSharedValue(0);
  const cigType = resolveCigaretteVariant(session?.cigarette_type);

  useEffect(() => {
    const i = setInterval(() => setTimer((t) => t + 1), 1000);
    return () => clearInterval(i);
  }, []);

  // One "take a puff" gesture: raise cig to mouth, draw, release smoke, return.
  const triggerPuff = () => {
    if (puffing) return;
    setPuffing(true);
    puff.value = withSequence(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      withTiming(1, { duration: 500 }), // hold at the lips
      withTiming(0, { duration: 800, easing: Easing.inOut(Easing.ease) }, () => {
        runOnJS(setPuffing)(false);
      }),
    );
  };

  const send = () => {
    const t = input.trim();
    if (!t) return;
    sendMessage(t);
    setInput('');
  };

  const mins = Math.floor(timer / 60);
  const secs = timer % 60;

  const statusLabel =
    poofState === 'thinking'
      ? 'Thinking…'
      : poofState === 'puffing'
      ? 'Mmm…'
      : poofState === 'happy'
      ? 'There you go.'
      : isStreaming
      ? 'Replying…'
      : 'Listening';

  return (
    <View style={styles.screen}>
      <DarkBg />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.topBar}>
          <Pressable style={styles.backBtn} onPress={onBack}>
            <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
              <Path d="M10 3L5 8l5 5" stroke="rgba(245,238,216,0.75)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
          <View style={styles.nameRow}>
            <View style={styles.av}>
              <Poof state="idle" size={36} glow={false} />
            </View>
            <View>
              <Text style={styles.nameText}>Poof</Text>
              <Text style={styles.status}>{statusLabel}</Text>
            </View>
          </View>
          <View style={styles.timer}>
            <Text style={styles.timerText}>
              {mins}:{secs.toString().padStart(2, '0')}
            </Text>
          </View>
        </View>

        <View style={styles.progWrap}>
          <View style={styles.progTrack}>
            <View style={[styles.progFill, { width: `${Math.min((timer / 600) * 100, 100)}%` }]} />
          </View>
        </View>

        <View style={styles.poofStage}>
          <Poof state={poofState} size={112} cigarette={cigType} puff={puff} />
          {/* Puff button — pinned right; Poof raises the cig to its mouth & exhales */}
          <Pressable
            style={[styles.puffBtn, puffing && styles.puffBtnActive]}
            onPress={triggerPuff}
            disabled={puffing}
            hitSlop={8}
          >
            <CigaretteIcon variant={cigType} size={30} lit />
            <Text style={styles.puffBtnText}>{puffing ? 'mmm…' : 'Puff'}</Text>
          </Pressable>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <View style={[styles.statusDot, { opacity: 0.6 }]} />
            <View style={[styles.statusDot, { opacity: 0.3 }]} />
            <Text style={styles.statusPillText}>{statusLabel}</Text>
          </View>
        </View>

        {isCrisis && (
          <View style={styles.crisisBanner}>
            <Text style={styles.crisisText}>{CRISIS_MESSAGE}</Text>
            <Pressable onPress={onEnd} style={styles.crisisBtn}>
              <Text style={styles.crisisBtnText}>End session safely</Text>
            </Pressable>
          </View>
        )}

        {!isCrisis && (
          <ScrollView
            ref={scrollRef}
            style={styles.chatArea}
            contentContainerStyle={{ paddingBottom: 8 }}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          >
            {messages.map((m) => (
              <View key={m.id} style={[styles.bubble, m.role === 'poof' ? styles.bn : styles.bu]}>
                <Text style={m.role === 'poof' ? styles.bnText : styles.buText}>{m.text}</Text>
              </View>
            ))}
          </ScrollView>
        )}

        {!isCrisis && (
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.chatInput}
              placeholder="Type something…"
              placeholderTextColor="rgba(245,238,216,0.38)"
              value={input}
              onChangeText={setInput}
              onSubmitEditing={send}
              returnKeyType="send"
              editable={!isStreaming}
            />
            <Pressable style={styles.sendBtn} onPress={send} disabled={isStreaming}>
              <Svg width={18} height={18} viewBox="0 0 18 18" fill="none">
                <Path d="M2 9l14-7-7 14V9H2z" fill={palette.onGold} />
              </Svg>
            </Pressable>
          </View>
        )}

        {!isCrisis && (
          <Pressable onPress={onEnd} style={styles.endLink}>
            <Text style={styles.endLinkText}>End session</Text>
          </Pressable>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

/* ═════ BREATHE ═════ */
type BreathePhase = 'inhale' | 'hold' | 'exhale';

const PHASE_DURATIONS: Record<BreathePhase, number> = { inhale: 4000, hold: 4000, exhale: 6000 };
const PHASE_LABEL: Record<BreathePhase, string> = { inhale: 'Breathe in…', hold: 'Hold…', exhale: 'Breathe out…' };
const NEXT_PHASE: Record<BreathePhase, BreathePhase> = { inhale: 'hold', hold: 'exhale', exhale: 'inhale' };

function BreatheScreen({ onBack, onComplete }: { onBack: () => void; onComplete: () => void }) {
  const [count, setCount] = useState(300);
  const [phase, setPhase] = useState<BreathePhase>('inhale');
  const scale = useSharedValue(1);
  const innerScale = useSharedValue(1);
  const poofBodyScale = useSharedValue(1);
  const breathCloudScale = useSharedValue(0);
  const breathCloudOpacity = useSharedValue(0);
  const breathCloudTy = useSharedValue(0);
  const phaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (count <= 0) {
      onComplete();
      return;
    }
    const i = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(i);
  }, [count]);

  useEffect(() => {
    cancelAnimation(scale);
    cancelAnimation(innerScale);
    cancelAnimation(poofBodyScale);
    if (phase === 'inhale') {
      scale.value = withTiming(1.35, { duration: PHASE_DURATIONS.inhale, easing: Easing.inOut(Easing.ease) });
      innerScale.value = withTiming(1.22, { duration: PHASE_DURATIONS.inhale, easing: Easing.inOut(Easing.ease) });
      poofBodyScale.value = withTiming(1.08, { duration: PHASE_DURATIONS.inhale, easing: Easing.inOut(Easing.ease) });
      breathCloudScale.value = 0.3;
      breathCloudTy.value = -110;
      breathCloudOpacity.value = 0;
      breathCloudScale.value = withTiming(0.55, { duration: PHASE_DURATIONS.inhale, easing: Easing.in(Easing.ease) });
      breathCloudTy.value = withTiming(-40, { duration: PHASE_DURATIONS.inhale, easing: Easing.in(Easing.ease) });
      breathCloudOpacity.value = withSequence(
        withTiming(0.22, { duration: PHASE_DURATIONS.inhale * 0.35, easing: Easing.out(Easing.ease) }),
        withTiming(0, { duration: PHASE_DURATIONS.inhale * 0.65, easing: Easing.in(Easing.ease) }),
      );
    } else if (phase === 'exhale') {
      scale.value = withTiming(1, { duration: PHASE_DURATIONS.exhale, easing: Easing.inOut(Easing.ease) });
      innerScale.value = withTiming(1, { duration: PHASE_DURATIONS.exhale, easing: Easing.inOut(Easing.ease) });
      poofBodyScale.value = withTiming(0.95, { duration: PHASE_DURATIONS.exhale, easing: Easing.inOut(Easing.ease) });
      breathCloudScale.value = 0.35;
      breathCloudTy.value = -40;
      breathCloudOpacity.value = 0;
      breathCloudScale.value = withTiming(1.1, { duration: PHASE_DURATIONS.exhale, easing: Easing.out(Easing.cubic) });
      breathCloudTy.value = withTiming(-130, { duration: PHASE_DURATIONS.exhale, easing: Easing.out(Easing.cubic) });
      breathCloudOpacity.value = withSequence(
        withTiming(0.3, { duration: PHASE_DURATIONS.exhale * 0.25, easing: Easing.out(Easing.ease) }),
        withTiming(0, { duration: PHASE_DURATIONS.exhale * 0.75, easing: Easing.in(Easing.ease) }),
      );
    } else {
      innerScale.value = withRepeat(
        withSequence(
          withTiming(1.24, { duration: 800, easing: Easing.inOut(Easing.ease) }),
          withTiming(1.2, { duration: 800, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        true,
      );
      breathCloudOpacity.value = withTiming(0, { duration: 400 });
    }

    phaseTimerRef.current = setTimeout(() => {
      setPhase((p) => NEXT_PHASE[p]);
    }, PHASE_DURATIONS[phase]);

    return () => {
      if (phaseTimerRef.current) clearTimeout(phaseTimerRef.current);
    };
  }, [phase]);

  const outerAuraStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: 0.18 }));
  const innerAuraStyle = useAnimatedStyle(() => ({ transform: [{ scale: innerScale.value }] }));
  const poofBodyStyle = useAnimatedStyle(() => ({ transform: [{ scale: poofBodyScale.value }] }));
  const breathCloudStyle = useAnimatedStyle(() => ({
    opacity: breathCloudOpacity.value,
    transform: [{ translateY: breathCloudTy.value }, { scale: breathCloudScale.value }],
  }));

  const mins = Math.floor(count / 60);
  const secs = count % 60;
  const PHASES: BreathePhase[] = ['inhale', 'hold', 'exhale'];

  return (
    <View style={styles.screen}>
      <DarkBg />
      <BackButton onPress={onBack} />

      <View style={styles.breathePage}>
        <View style={styles.breatheHeader}>
          <Text style={styles.breatheLabel}>Breathe with me</Text>
          <Text style={styles.breatheTimer}>
            {mins}:{secs.toString().padStart(2, '0')}
          </Text>
        </View>

        <View style={styles.breatheNoitWrap}>
          <Animated.View style={[styles.breatheAuraOuter, outerAuraStyle]} pointerEvents="none" />
          <Animated.View style={[styles.breatheAuraInner, innerAuraStyle]} pointerEvents="none" />
          <Animated.View style={poofBodyStyle}>
            <Poof state="idle" breathePhase={phase} size={108} glow={false} />
          </Animated.View>
          <Animated.View style={[styles.breathCloud, breathCloudStyle]} pointerEvents="none" />
        </View>

        <Text style={styles.breathePhase}>{PHASE_LABEL[phase]}</Text>

        <View style={styles.phaseDots}>
          {PHASES.map((p) => (
            <View key={p} style={[styles.phaseDot, phase === p && styles.phaseDotActive]} />
          ))}
        </View>

        <View style={{ height: 18 }} />

        <Pressable onPress={onComplete} style={styles.breatheSkip} hitSlop={10}>
          <Text style={styles.breatheSkipText}>Finish</Text>
        </Pressable>
      </View>
    </View>
  );
}

/* ═════ REFLECT (Breathe) ═════ */
function ReflectScreen({
  intensityBefore,
  intensityAfter,
  reflection,
  setReflection,
  onBack,
  onNext,
}: {
  intensityBefore: Intensity | null;
  intensityAfter: Intensity;
  reflection: string;
  setReflection: (v: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <View style={styles.screen}>
      <DarkBg />
      <BackButton onPress={onBack} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={{ marginTop: 30 }}>
            <Poof state="curious" size={120} />
          </View>
          <Text style={styles.title}>What just{'\n'}happened?</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10, marginBottom: 4 }}>
            <Text style={[styles.sub, { marginTop: 0 }]}>Craving came in</Text>
            {intensityBefore ? <PoofMini state={poofVariantForIntensity(intensityBefore)} ember={emberForIntensity(intensityBefore)} size={28} /> : <Text style={styles.sub}>—</Text>}
            <Text style={[styles.sub, { marginTop: 0 }]}>· now</Text>
            <PoofMini state={poofVariantForIntensity(intensityAfter)} ember={emberForIntensity(intensityAfter)} size={32} />
          </View>
          <Text style={styles.sub}>What shifted? (Or didn't.)</Text>

          <TextInput
            style={styles.reflectInput}
            placeholder="Type whatever comes up… one word or a paragraph."
            placeholderTextColor="rgba(44,30,12,0.3)"
            value={reflection}
            onChangeText={setReflection}
            multiline
            textAlignVertical="top"
          />

          <View style={styles.actions}>
            <Pressable style={styles.btnMain} onPress={onNext}>
              <Text style={styles.btnMainText}>Save reflection</Text>
            </Pressable>
            <Pressable style={{ alignItems: 'center', paddingVertical: 12, marginTop: 6 }} onPress={onNext}>
              <Text style={{ color: 'rgba(245,238,216,0.55)', fontSize: 13, fontWeight: '600' }}>Skip</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ═════ END ═════ */
function EndScreen({
  intensityAfter,
  mode,
  reflection,
  onClose,
}: {
  intensityAfter: Intensity;
  mode: CravingMode;
  reflection: string;
  onClose: () => void;
}) {
  const { endSession, endBreatheSession } = useSessionStore.getState();
  const { session } = useActiveSession();
  const [saving, setSaving] = useState(true);
  const [recap, setRecap] = useState('');

  useEffect(() => {
    const run = mode === 'breathe' ? endBreatheSession(intensityAfter, reflection) : endSession(intensityAfter);
    run
      .then(() => {
        const st = useSessionStore.getState();
        setRecap(st.activeSession?.recap_text ?? 'Session saved.');
      })
      .catch((e: any) => {
        Alert.alert('Save error', e?.message ?? String(e));
        setRecap('Session ended (save failed).');
      })
      .finally(() => setSaving(false));
  }, []);

  const duration = session
    ? Math.max(Math.round(((Date.now() - new Date(session.created_at).getTime()) / 1000) / 60), 1)
    : 0;

  return (
    <View style={styles.screen}>
      <DarkBg />
      <View style={styles.endStage}>
        <Poof state="happy" size={150} />
        <Text style={styles.endLabel}>Session complete</Text>
        <Text style={styles.endDur}>
          {duration} {duration === 1 ? 'minute' : 'minutes'} ✦
        </Text>
      </View>
      <View style={styles.endCard}>
        <View style={[styles.endChip, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
          <PoofMini state={poofVariantForIntensity(intensityAfter)} ember={emberForIntensity(intensityAfter)} size={24} />
          <Text style={styles.endChipText}>
            {intensityAfter <= 2 ? 'The craving eased' : intensityAfter === 3 ? 'Steady' : 'You showed up'}
          </Text>
        </View>
        <Text style={styles.endTitle}>You rode it out.</Text>
        <Text style={styles.endInsight}>{saving ? 'Poof is writing your recap…' : `"${recap}"`}</Text>
        <Pressable style={[styles.endBtn, saving && { opacity: 0.5 }]} disabled={saving} onPress={onClose}>
          <Text style={styles.endBtnText}>{saving ? 'Saving…' : 'Save to journal'}</Text>
        </Pressable>
        <Pressable style={styles.endGhost} onPress={onClose}>
          <Text style={styles.endGhostText}>Back to home</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.bgPrimary, overflow: 'hidden' },

  backBtnTL: {
    position: 'absolute',
    top: 50,
    left: 16,
    zIndex: 10,
    width: 36,
    height: 36,
    backgroundColor: 'rgba(245,238,216,0.13)',
    borderWidth: 1,
    borderColor: 'rgba(245,238,216,0.2)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  page: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 26, paddingTop: 60, paddingBottom: 36 },
  title: { fontSize: 28, fontWeight: '700', color: 'white', textAlign: 'center', marginTop: 18, lineHeight: 34 },
  sub: { fontSize: 14.5, color: 'rgba(245,238,216,0.6)', textAlign: 'center', marginTop: 8, maxWidth: 280 },
  actions: { width: '100%', marginTop: 'auto', paddingTop: 24 },
  btnMain: {
    width: '100%',
    paddingVertical: 18,
    backgroundColor: palette.gold,
    borderRadius: 22,
    alignItems: 'center',
  },
  btnMainText: { color: palette.onGold, fontSize: 17, fontWeight: '700' },

  reflectInput: {
    width: '100%',
    minHeight: 140,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 20,
    padding: 18,
    fontSize: 15,
    lineHeight: 22,
    color: palette.textOnCard,
    marginTop: 22,
  },

  /* Cigarette picker grid */
  cigGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 26,
    justifyContent: 'center',
  },
  cigCell: {
    alignItems: 'center',
    gap: 6,
    width: 92,
    paddingVertical: 14,
    paddingHorizontal: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  cigCellSel: { borderColor: palette.gold, borderWidth: 2, backgroundColor: 'white' },
  cigLabel: { fontSize: 11, fontWeight: '600', color: 'rgba(44,30,12,0.62)', textAlign: 'center' },
  cigLabelSel: { color: palette.textOnCard, fontWeight: '700' },

  /* Trigger chips */
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 26, justifyContent: 'center' },
  trigChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1.5,
    borderColor: 'rgba(245,238,216,0.2)',
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 15,
  },
  trigChipSel: { backgroundColor: 'rgba(255,255,255,0.92)', borderColor: palette.gold },
  trigIcon: { fontSize: 16 },
  trigText: { fontSize: 13.5, fontWeight: '600', color: 'rgba(245,238,216,0.85)' },
  trigTextSel: { color: palette.textOnCard },

  /* Intensity picker */
  moodRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 28, gap: 6 },
  moodBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    gap: 6,
  },
  moodBtnSel: { backgroundColor: 'white', borderColor: palette.gold, borderWidth: 2 },
  moodLbl: { fontSize: 11, color: 'rgba(44,30,12,0.62)', fontWeight: '600' },

  /* Choice */
  choiceCard: {
    width: '100%',
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  choiceCardSel: { backgroundColor: 'white', borderColor: palette.gold, borderWidth: 2 },
  choiceIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(168,136,40,0.1)', alignItems: 'center', justifyContent: 'center' },
  choiceCardTitle: { fontSize: 16, fontWeight: '700', color: palette.textOnCard },
  choiceCardDesc: { fontSize: 13, color: 'rgba(44,30,12,0.55)', marginTop: 3 },

  /* Top bar (chat) */
  topBar: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(245,238,216,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245,238,216,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  av: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(245,238,216,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245,238,216,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  nameText: { fontSize: 16, fontWeight: '700', color: 'white' },
  status: { fontSize: 12, color: 'rgba(245,238,216,0.52)' },
  timer: {
    backgroundColor: 'rgba(245,238,216,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245,238,216,0.22)',
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 13,
  },
  timerText: { fontSize: 14, fontWeight: '700', color: 'white' },
  progWrap: { paddingHorizontal: 20 },
  progTrack: { height: 3, backgroundColor: 'rgba(245,238,216,0.15)', borderRadius: 2, overflow: 'hidden' },
  progFill: { height: '100%', backgroundColor: palette.gold },
  poofStage: { alignItems: 'center', justifyContent: 'center', paddingTop: 10, paddingBottom: 16, position: 'relative' },
  puffBtn: {
    position: 'absolute',
    right: 20,
    top: '38%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  puffBtnActive: { backgroundColor: '#F3ECDC' },
  puffBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: palette.goldDark,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  statusPill: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(245,238,216,0.14)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(245,238,216,0.22)',
  },
  statusDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(245,238,216,0.85)' },
  statusPillText: { fontSize: 12, fontWeight: '600', color: 'rgba(245,238,216,0.9)', marginLeft: 4 },

  /* Chat bubbles */
  chatArea: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(245,238,216,0.1)',
  },
  bubble: { maxWidth: '80%', paddingVertical: 11, paddingHorizontal: 15, borderRadius: 18, marginBottom: 8 },
  bn: {
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderWidth: 1,
    borderColor: 'rgba(245,238,216,0.14)',
    borderBottomLeftRadius: 5,
    alignSelf: 'flex-start',
  },
  bu: { backgroundColor: 'rgba(255,255,255,0.95)', borderBottomRightRadius: 5, alignSelf: 'flex-end' },
  bnText: { fontSize: 14.5, lineHeight: 22, color: 'white' },
  buText: { fontSize: 14.5, lineHeight: 22, color: palette.textOnCard },

  inputWrap: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  chatInput: {
    flex: 1,
    backgroundColor: 'rgba(245,238,216,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245,238,216,0.2)',
    borderRadius: 22,
    paddingVertical: 12,
    paddingHorizontal: 18,
    fontSize: 15,
    color: 'white',
  },
  sendBtn: { width: 44, height: 44, backgroundColor: palette.gold, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  endLink: { alignItems: 'center', paddingBottom: 18, paddingTop: 4 },
  endLinkText: { fontSize: 12, color: 'rgba(245,238,216,0.45)', fontWeight: '600', letterSpacing: 1 },

  /* Crisis */
  crisisBanner: {
    margin: 18,
    padding: 20,
    backgroundColor: 'rgba(224, 92, 92, 0.18)',
    borderWidth: 1,
    borderColor: '#E05C5C',
    borderRadius: 18,
  },
  crisisText: { color: 'white', fontSize: 14, lineHeight: 21 },
  crisisBtn: { marginTop: 14, backgroundColor: 'white', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  crisisBtnText: { color: '#8A1840', fontSize: 14, fontWeight: '700' },

  /* Breathe */
  breathePage: { flex: 1, alignItems: 'center', paddingHorizontal: 26, paddingTop: 110, paddingBottom: 40 },
  breatheHeader: { alignItems: 'center', gap: 10 },
  breatheLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(245,238,216,0.55)',
    letterSpacing: 2.4,
    textTransform: 'uppercase',
  },
  breatheTimer: { fontSize: 44, fontWeight: '300', color: 'white', letterSpacing: 2, fontVariant: ['tabular-nums'] },
  breatheNoitWrap: { marginTop: 28, width: 340, height: 340, alignItems: 'center', justifyContent: 'center' },
  breatheAuraOuter: { position: 'absolute', width: 320, height: 320, borderRadius: 160, backgroundColor: 'rgba(212,175,90,0.12)' },
  breathCloud: {
    position: 'absolute',
    width: 70,
    height: 40,
    borderRadius: 40,
    backgroundColor: 'rgba(230,230,230,0.8)',
    top: '50%',
    left: '50%',
    marginLeft: -35,
    marginTop: -20,
  },
  breatheAuraInner: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(212,175,90,0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(212,175,90,0.28)',
  },
  breathePhase: { fontSize: 24, fontWeight: '500', color: 'white', marginTop: 18, letterSpacing: 0.5 },
  phaseDots: { flexDirection: 'row', gap: 8, marginTop: 14 },
  phaseDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(245,238,216,0.25)' },
  phaseDotActive: { backgroundColor: 'white', width: 22 },
  breatheSkip: { marginTop: 'auto', paddingVertical: 12, paddingHorizontal: 28 },
  breatheSkipText: {
    color: 'rgba(245,238,216,0.5)',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },

  /* End */
  endStage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
  endLabel: { fontSize: 13, fontWeight: '600', color: 'rgba(245,238,216,0.6)', letterSpacing: 1, textTransform: 'uppercase', marginTop: 12 },
  endDur: { fontSize: 22, fontWeight: '700', color: 'white', marginTop: 4 },
  endCard: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    paddingVertical: 24,
    paddingHorizontal: 24,
    paddingBottom: 36,
  },
  endChip: { backgroundColor: 'rgba(26,107,68,0.1)', borderRadius: 12, paddingVertical: 5, paddingHorizontal: 12, alignSelf: 'flex-start', marginBottom: 12 },
  endChipText: { fontSize: 13, fontWeight: '600', color: '#1A6B44' },
  endTitle: { fontSize: 20, fontWeight: '700', color: palette.textOnCard },
  endInsight: {
    fontSize: 14,
    color: 'rgba(44,30,12,0.62)',
    lineHeight: 22,
    marginTop: 8,
    fontStyle: 'italic',
    borderLeftWidth: 3,
    borderLeftColor: 'rgba(168,136,40,0.3)',
    paddingLeft: 12,
  },
  endBtn: { marginTop: 20, paddingVertical: 18, backgroundColor: palette.gold, borderRadius: 20, alignItems: 'center' },
  endBtnText: { color: palette.onGold, fontSize: 16, fontWeight: '700' },
  endGhost: { paddingVertical: 14, alignItems: 'center' },
  endGhostText: { fontSize: 15, fontWeight: '500', color: 'rgba(44,30,12,0.55)' },
});
