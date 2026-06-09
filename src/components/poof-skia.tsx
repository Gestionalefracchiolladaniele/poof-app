import type { SharedValue } from 'react-native-reanimated';
import type { CigaretteVariant } from './CigaretteIcon';
import type { PoofVariant } from '@/types';
import {
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Oval,
  Path,
  RadialGradient,
  rect,
  RoundedRect,
  vec,
} from '@shopify/react-native-skia';
import * as React from 'react';

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Easing,

  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export type BreathePhase = 'inhale' | 'hold' | 'exhale';

export type PoofSkiaProps = {
  state?: PoofVariant;
  size?: number;
  glow?: boolean;
  static?: boolean;
  cigarette?: CigaretteVariant;
  breathePhase?: BreathePhase;
  /** Reanimated 0→1→0 drive for the puff gesture. */
  puff?: SharedValue<number>;
  ember?: number;
};

// ── Palette (verbatim from Poof.tsx) ───────────────────────────────────────
const IRIS = '#D4AF5A';
const PUPIL = '#1C1005';
const HI = 'rgba(255,255,255,0.72)';
const DARK = '#2C1E0C';

// Gradient stop colors, pulled from the SVG <LinearGradient> defs.
const BODY_COLORS = ['#FFFFFF', '#F9F5EF', '#EDE5D8', '#D4C8B4'];
const BODY_POS = [0, 0.1, 0.55, 1];
const GOLD_COLORS = ['#F8E898', '#D4AF5A', '#A88828'];
const GOLD_POS = [0, 0.48, 1];
const FILT_COLORS = ['#E8A865', '#CC8038', '#8C5018'];
const FILT_POS = [0, 0.38, 1];
const EMBER_COLORS = ['#CC1800', '#FF4E0C', '#FFBE50'];
const EMBER_POS = [0, 0.5, 1];

// Internal viewBox the SVG used: "-10 40 200 404" → min-x -10, min-y 40, W 200, H 404.
// Skia has no viewBox: the root Group maps this space onto the canvas.
const VB_MIN_X = -10;
const VB_MIN_Y = 40;
const VB_W = 200;
const VB_H = 404;
const DEG = Math.PI / 180;
// Puff gesture hand travel toward the mouth (shared by forearm + arm path).
const PUFF_DX = -46;
const PUFF_DY = 26;

/**
 * Poof (Skia) — anthropomorphic cigarette mascot, full GPU-canvas render.
 *
 * Step 0: base body + `idle` variant only (float bob + blink). Geometry copied
 * number-for-number from the SVG `Poof.tsx` (the source of truth). Later steps
 * add the other variants, ember/arm/smoke animations, the puff gesture, breathe
 * phase and the aura — all in Skia, ZERO react-native-svg nodes.
 */
export function PoofSkia({
  state = 'idle',
  size = 180,
  glow = true,
  static: isStatic = false,
  cigarette = 'regular',
  breathePhase,
  puff,
  ember = 0.85,
}: PoofSkiaProps) {
  const w = size;
  const h = size * (VB_H / VB_W);
  const scale = w / VB_W;
  const puffing = state === 'puffing';

  // Shared values — same names/timings as the SVG Poof.
  const floatY = useSharedValue(0);
  const blink = useSharedValue(1);
  const tip = useSharedValue(0.82); // ember pulse
  const armL = useSharedValue(0); // left-arm wave (listening/thinking)
  const cheek = useSharedValue(1); // cheek puff loop
  const s1 = useSharedValue(0);
  const s2 = useSharedValue(0);
  const s3 = useSharedValue(0);
  const breathMouth = useSharedValue(0);
  const puffInternal = useSharedValue(0);
  const puffSv = puff ?? puffInternal;
  const puffSmokeLife = useSharedValue(0);

  // State-dependent loops (re-run on state change).
  useEffect(() => {
    if (isStatic)
      return;
    if (puffing) {
      cheek.value = withRepeat(
        withSequence(
          withTiming(1.18, { duration: 600, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        true,
      );
    }
    else {
      cheek.value = withTiming(1, { duration: 250 });
    }
    if (state === 'listening' || state === 'thinking') {
      armL.value = withRepeat(
        withSequence(
          withTiming(-7, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      );
    }
    else {
      armL.value = withTiming(0, { duration: 300 });
    }
  }, [state]);

  // Mount-only loops.
  useEffect(() => {
    if (isStatic)
      return;
    floatY.value = withRepeat(
      withSequence(
        withTiming(-14, { duration: 2100, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 2100, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    blink.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4675 }),
        withTiming(0.08, { duration: 140 }),
        withTiming(1, { duration: 685 }),
      ),
      -1,
      false,
    );
    tip.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.82, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    const smoke = () =>
      withRepeat(
        withSequence(
          withTiming(1, { duration: 700, easing: Easing.out(Easing.ease) }),
          withTiming(0, { duration: 2500, easing: Easing.out(Easing.ease) }),
        ),
        -1,
        false,
      );
    s1.value = smoke();
    s2.value = withDelay(1050, smoke());
    s3.value = withDelay(2100, smoke());
  }, []);

  // Fire the exhaled smoke cloud on the puff's downward transition (the exhale).
  useAnimatedReaction(
    () => puffSv.value,
    (cur, prev) => {
      if (prev !== null && prev >= 0.9 && cur < 0.9) {
        puffSmokeLife.value = 0;
        puffSmokeLife.value = withSequence(
          withTiming(1, { duration: 500, easing: Easing.out(Easing.ease) }),
          withTiming(0, { duration: 1600, easing: Easing.in(Easing.ease) }),
        );
      }
    },
  );

  // Breathing: open the mouth on inhale/exhale, close it (closed eyes) on hold.
  useEffect(() => {
    if (isStatic || !breathePhase) {
      breathMouth.value = withTiming(0, { duration: 200 });
      return;
    }
    if (breathePhase === 'inhale') {
      breathMouth.value = withTiming(1, { duration: 3800, easing: Easing.inOut(Easing.ease) });
    }
    else if (breathePhase === 'exhale') {
      breathMouth.value = withTiming(0.85, { duration: 5800, easing: Easing.inOut(Easing.ease) });
    }
    else {
      breathMouth.value = withTiming(0, { duration: 500, easing: Easing.inOut(Easing.ease) });
    }
  }, [breathePhase]);

  // Root transform: map viewBox space onto the canvas, plus the float bob.
  const rootTransform = useDerivedValue(() => [
    { translateX: -VB_MIN_X * scale },
    { translateY: (-VB_MIN_Y + floatY.value) * scale },
    { scale },
  ]);

  // Blink: vertical scale around eye centre y=193. translate/scale/translate
  // WITHOUT origin (the Skia transform rule learned on Noit's blink).
  const eyeTransform = useDerivedValue(() => [
    { translateY: 193 },
    { scaleY: blink.value },
    { translateY: -193 },
  ]);

  // Ember tip pulse + glow, scaled by the ember (intensity) level.
  const emberOpacity = useDerivedValue(() => 0.35 + tip.value * 0.65 * ember);
  const emberGlowOpacity = useDerivedValue(() => {
    const g = 0.15 + ember * 0.85;
    return (0.18 + tip.value * 0.35) * g;
  });
  const emberGlowTransform = useDerivedValue(() => {
    const g = 0.15 + ember * 0.85;
    return [{ scale: 0.55 + g * 0.6 }];
  });

  // Left-arm wave (rotate around shoulder 56,248).
  const armLTransform = useDerivedValue(() => [{ rotateZ: armL.value * DEG }]);

  // Cheeks: puff loop scale around (90,224), drawing in slightly at puff peak.
  const cheekTransform = useDerivedValue(() => {
    const draw = 1 - puffSv.value * 0.12;
    const sc = cheek.value * draw;
    return [{ translateX: 90 }, { translateY: 224 }, { scale: sc }, { translateX: -90 }, { translateY: -224 }];
  });

  // Puff gesture: forearm+hand+cig translate to the lips and tilt up, then back.
  const forearmTransform = useDerivedValue(() => {
    const p = puffSv.value;
    return [
      { translateX: PUFF_DX * p },
      { translateY: PUFF_DY * p },
      // rotate around (160,222): translate/rotate/translate
      { translateX: 160 },
      { translateY: 222 },
      { rotateZ: 30 * p * DEG },
      { translateX: -160 },
      { translateY: -222 },
    ];
  });
  // Right-arm path: shoulder fixed (124,248), hand end follows the puff.
  const armPath = useDerivedValue(() => {
    const p = puffSv.value;
    const hx = 160 + PUFF_DX * p;
    const hy = 222 + PUFF_DY * p;
    const cx = 150 - 8 * p;
    const cy = 240 + 18 * p;
    return `M 124 248 Q ${cx} ${cy} ${hx} ${hy}`;
  });

  // Breathing mouth: an ellipse that opens (height grows) with breathMouth.
  const breathMouthRect = useDerivedValue(() => {
    const open = breathMouth.value;
    const rx = 7 + open * 1.5;
    const ry = 2 + open * 9;
    return rect(90 - rx, 251 - ry, rx * 2, ry * 2);
  });
  const breathMouthOpacity = useDerivedValue(() => (breathePhase ? 0.4 + breathMouth.value * 0.6 : 0));

  // Puff mouth: the lower lip drops away from the resting smile as the cig draws.
  const puffMouthPath = useDerivedValue(() => {
    const drop = puffSv.value * 13;
    return `M 78 250 Q 90 258 102 250 Q 90 ${258 + drop} 78 250 Z`;
  });
  const puffMouthOpacity = useDerivedValue(() => puffSv.value);

  // Exhaled mouth smoke: the puff cloud lifecycle + a soft stream while exhaling.
  const puffSmokeOpacity = useDerivedValue(() => {
    const breatheOut = breathePhase === 'exhale' ? breathMouth.value * 0.6 : 0;
    const v = Math.max(puffSmokeLife.value, breatheOut);
    return v * 0.55;
  });
  const puffSmokeTransform = useDerivedValue(() => {
    const breatheOut = breathePhase === 'exhale' ? breathMouth.value * 0.6 : 0;
    const v = Math.max(puffSmokeLife.value, breatheOut);
    return [{ translateX: 6 * v }, { translateY: -22 * v }, { scale: 0.5 + v * 0.9 }];
  });

  // Tip wisps fade in with ember level — faint craving barely smokes.
  const wispOpacity = (sv: SharedValue<number>) =>
    useDerivedValue(() => {
      const base = sv.value < 0.22 ? sv.value * 3.0 : (1 - sv.value) * 1.2;
      return base * ember;
    });
  const wispTransform = (sv: SharedValue<number>, tx: number) =>
    useDerivedValue(() => [
      { translateX: tx * sv.value },
      { translateY: -115 * sv.value },
      { scale: 0.4 + sv.value * 2.2 },
    ]);
  const s1Opacity = wispOpacity(s1);
  const s2Opacity = wispOpacity(s2);
  const s3Opacity = wispOpacity(s3);
  const s1Transform = wispTransform(s1, 10);
  const s2Transform = wispTransform(s2, -9);
  const s3Transform = wispTransform(s3, 4);

  // Puffing also emits a 4th drifting puff from the mouth area.
  const mouthSmokeOpacity = useDerivedValue(() =>
    puffing ? (s1.value < 0.3 ? s1.value * 2.4 : (1 - s1.value) * 1.1) : 0,
  );
  const mouthSmokeTransform = useDerivedValue(() => [
    { translateX: 18 * s1.value },
    { translateY: -70 * s1.value },
    { scale: 0.5 + s1.value * 1.8 },
  ]);

  // Aura glow opacity (gentle breathing pulse tied to floatY).
  const auraOpacity = useDerivedValue(() => (glow && !isStatic ? 0.5 + (floatY.value / -14) * 0.12 : glow ? 0.5 : 0));

  return (
    <View style={[styles.container, { width: w, height: h }]}>
      <Canvas style={{ width: w, height: h }}>
        {/* Warm radial aura behind the mascot (canvas space; not float-bobbed) */}
        {glow && (
          <Group opacity={auraOpacity}>
            <Circle cx={w / 2} cy={h * 0.42} r={w * 0.62}>
              <RadialGradient
                c={vec(w / 2, h * 0.42)}
                r={w * 0.62}
                colors={['rgba(212,175,90,0.22)', 'rgba(212,175,90,0)']}
                positions={[0, 1]}
              />
            </Circle>
          </Group>
        )}

        <Group transform={rootTransform}>
          {/* Ground shadow */}
          <Oval rect={rect(90 - 46, 436 - 7, 92, 14)} color="rgba(212,175,90,0.12)" />

          {/* Smoke wisps from the ember tip (fade in with ember level) */}
          {!isStatic && (
            <>
              <Group transform={s1Transform} opacity={s1Opacity}>
                <Oval rect={rect(90 - 10, 44 - 10, 20, 20)} color="rgba(215,215,215,0.45)" />
              </Group>
              <Group transform={s2Transform} opacity={s2Opacity}>
                <Oval rect={rect(84 - 7, 38 - 7, 14, 14)} color="rgba(195,195,195,0.32)" />
              </Group>
              <Group transform={s3Transform} opacity={s3Opacity}>
                <Oval rect={rect(97 - 8, 50 - 8, 16, 16)} color="rgba(230,230,230,0.25)" />
              </Group>
            </>
          )}

          {/* Ember glow + tip — brightness/scale follow the ember (intensity) level */}
          <Group origin={vec(90, 74)} transform={emberGlowTransform} opacity={emberGlowOpacity}>
            <Oval rect={rect(90 - 30, 74 - 22, 60, 44)} color="rgba(255,110,20,0.55)" />
          </Group>
          <Group opacity={emberOpacity}>
            <RoundedRect {...rrectOf(72, 59, 36, 24, 10)}>
              <LinearGradient start={vec(90, 83)} end={vec(90, 59)} colors={EMBER_COLORS} positions={EMBER_POS} />
            </RoundedRect>
          </Group>
          <Oval rect={rect(90 - 18, 59 - 6, 36, 12)} color="rgba(255,210,90,0.5)" opacity={0.4 + ember * 0.6} />

          {/* Body */}
          <RoundedRect {...rrectOf(54, 81, 72, 274, 13)}>
            <LinearGradient start={vec(54, 81)} end={vec(126, 81)} colors={BODY_COLORS} positions={BODY_POS} />
          </RoundedRect>
          <RoundedRect {...rrectOf(57, 83, 7, 270, 3.5)} color="rgba(255,255,255,0.75)" />
          {[118, 155, 266, 303, 340].map(y => (
            <Path
              key={y}
              path={`M 54 ${y} L 126 ${y}`}
              style="stroke"
              color="rgba(175,160,135,0.28)"
              strokeWidth={0.8}
            />
          ))}

          {/* Left arm — wave (rotate around shoulder 56,248) on listening/thinking */}
          <Group origin={vec(56, 248)} transform={armLTransform}>
            <Path path="M 56 248 Q 34 260 32 286" style="stroke" color="#C9A36B" strokeWidth={9} strokeCap="round" />
            <Circle cx={32} cy={289} r={9} color="#D8CCB8" />
            <Circle cx={30} cy={287} r={3.5} color="rgba(255,255,255,0.5)" />
          </Group>

          {/* Right arm — single curved path, hand end follows the puff motion */}
          <Path path={armPath} style="stroke" color="#C9A36B" strokeWidth={9} strokeCap="round" />
          {/* Hand + held mini-cig — translates/tilts to bring the cig to the lips */}
          <Group transform={forearmTransform}>
            <Group origin={vec(160, 220)} transform={[{ rotateZ: 38 * DEG }]}>
              {renderMiniCig(cigarette)}
            </Group>
            <Circle cx={160} cy={222} r={9.5} color="#D8CCB8" />
            <Circle cx={157.5} cy={219.5} r={3.5} color="rgba(255,255,255,0.5)" />
          </Group>

          {/* Cheeks — puff-animated; flushed/strained on puffing, soft blush otherwise */}
          <Group transform={cheekTransform}>
            {state === 'puffing'
              ? (
                  <>
                    <Oval rect={rect(64 - 10, 228 - 7, 20, 14)} color="rgba(224,110,90,0.4)" />
                    <Oval rect={rect(116 - 10, 228 - 7, 20, 14)} color="rgba(224,110,90,0.4)" />
                  </>
                )
              : (
                  <>
                    <Oval rect={rect(62 - 10, 212 - 6, 20, 12)} color="rgba(220,120,60,0.2)" />
                    <Oval rect={rect(118 - 10, 212 - 6, 20, 12)} color="rgba(220,120,60,0.2)" />
                  </>
                )}
          </Group>

          {/* Eyebrows + (puffing) sweat drop, shaped per state */}
          {renderBrows(state)}

          {/* Eyes — blink wrapper. During breathing, hold = closed eyes. */}
          <Group transform={eyeTransform}>
            {breathePhase === 'hold' ? renderEyes('eyes_closed') : renderEyes(state)}
          </Group>

          {/* Mouth — breathing mouth, else puff-open mouth over the static mouth */}
          {breathePhase
            ? (
                <Group opacity={breathMouthOpacity}>
                  <Oval rect={breathMouthRect} color="#3A2410" />
                </Group>
              )
            : isStatic
              ? (
                  renderMouth(state)
                )
              : (
                  <>
                    {renderMouth(state)}
                    <Group opacity={puffMouthOpacity}>
                      <Path path={puffMouthPath} color="#3A2410" />
                    </Group>
                  </>
                )}

          {/* Mouth smoke on puffing state */}
          {!isStatic && (
            <Group transform={mouthSmokeTransform} opacity={mouthSmokeOpacity}>
              <Oval rect={rect(118 - 7, 240 - 7, 14, 14)} color="rgba(220,220,220,0.4)" />
            </Group>
          )}

          {/* Smoke released on the puff gesture — a small puff just outside the mouth */}
          {!isStatic && (
            <Group transform={puffSmokeTransform} opacity={puffSmokeOpacity}>
              <Oval rect={rect(106 - 6, 246 - 5.5, 12, 11)} color="rgba(228,228,228,0.5)" />
              <Oval rect={rect(112 - 4.5, 242 - 4, 9, 8)} color="rgba(216,216,216,0.4)" />
              <Oval rect={rect(109 - 3, 238 - 3, 6, 6)} color="rgba(232,232,232,0.3)" />
            </Group>
          )}

          {/* Gold band */}
          <RoundedRect {...rrectOf(54, 349, 72, 15, 4)}>
            <LinearGradient start={vec(54, 349)} end={vec(54, 364)} colors={GOLD_COLORS} positions={GOLD_POS} />
          </RoundedRect>
          <RoundedRect {...rrectOf(54, 349, 72, 4.5, 2)} color="rgba(255,255,255,0.3)" />

          {/* Filter */}
          <RoundedRect {...rrectOf(54, 362, 72, 66, 13)}>
            <LinearGradient start={vec(54, 362)} end={vec(126, 362)} colors={FILT_COLORS} positions={FILT_POS} />
          </RoundedRect>
          <RoundedRect {...rrectOf(57, 365, 6, 60, 3)} color="rgba(255,255,255,0.22)" />
          {[376, 390, 404, 418].map(y => (
            <Path key={y} path={`M 55 ${y} L 125 ${y}`} style="stroke" color="rgba(100,50,0,0.18)" strokeWidth={1} />
          ))}
          <RoundedRect {...rrectOf(54, 362, 72, 3.5, 1.5)} color="rgba(255,255,255,0.4)" />
          <RoundedRect {...rrectOf(57, 420, 66, 8, 10)} color="rgba(60,25,0,0.15)" />
        </Group>
      </Canvas>
    </View>
  );
}

// ── helpers ─────────────────────────────────────────────────────────────────

/** Rounded-rect rect def (x, y, w, h, corner radius). */
function rrectOf(x: number, y: number, w: number, h: number, r: number) {
  return { x, y, width: w, height: h, r };
}

/** Single eye: iris oval + pupil oval + highlight. */
function eye(cx: number, hiDx = -3, hiDy = -3, pupilCy = 194) {
  return (
    <React.Fragment>
      <Oval rect={rect(cx - 13, 193 - 10, 26, 20)} color={IRIS} />
      <Oval rect={rect(cx - 8, pupilCy - 6.5, 16, 13)} color={PUPIL} />
      <Oval rect={rect(cx + hiDx - 3, 193 + hiDy - 3, 6, 6)} color={HI} />
    </React.Fragment>
  );
}

function renderEyes(state: PoofVariant) {
  switch (state) {
    case 'happy':
      return (
        <React.Fragment>
          <Path path="M 59 195 Q 72 183 85 195" style="stroke" color={PUPIL} strokeWidth={4.5} strokeCap="round" />
          <Path path="M 95 195 Q 108 183 121 195" style="stroke" color={PUPIL} strokeWidth={4.5} strokeCap="round" />
        </React.Fragment>
      );
    case 'excited':
      return (
        <React.Fragment>
          <Oval rect={rect(72 - 15, 193 - 12, 30, 24)} color={IRIS} />
          <Oval rect={rect(72 - 9, 194 - 8, 18, 16)} color={PUPIL} />
          <Oval rect={rect(68 - 3.4, 189 - 3.4, 6.8, 6.8)} color={HI} />
          <Oval rect={rect(108 - 15, 193 - 12, 30, 24)} color={IRIS} />
          <Oval rect={rect(108 - 9, 194 - 8, 18, 16)} color={PUPIL} />
          <Oval rect={rect(104 - 3.4, 189 - 3.4, 6.8, 6.8)} color={HI} />
        </React.Fragment>
      );
    case 'wink':
      return (
        <React.Fragment>
          {eye(72)}
          <Path path="M 95 195 Q 108 188 121 195" style="stroke" color={PUPIL} strokeWidth={4.5} strokeCap="round" />
        </React.Fragment>
      );
    case 'curious':
      return (
        <React.Fragment>
          {eye(72, -3, -3, 190)}
          {eye(108, -3, -3, 190)}
        </React.Fragment>
      );
    case 'eyes_closed':
      return (
        <React.Fragment>
          <Path path="M 60 193 Q 72 200 84 193" style="stroke" color={PUPIL} strokeWidth={3.4} strokeCap="round" />
          <Path path="M 96 193 Q 108 200 120 193" style="stroke" color={PUPIL} strokeWidth={3.4} strokeCap="round" />
        </React.Fragment>
      );
    case 'puffing':
      return (
        <React.Fragment>
          <Oval rect={rect(72 - 10, 193 - 9, 20, 18)} color={IRIS} />
          <Oval rect={rect(72 - 6, 190 - 6, 12, 12)} color={PUPIL} />
          <Oval rect={rect(69 - 2.4, 187 - 2.4, 4.8, 4.8)} color={HI} />
          <Oval rect={rect(108 - 10, 193 - 9, 20, 18)} color={IRIS} />
          <Oval rect={rect(108 - 6, 190 - 6, 12, 12)} color={PUPIL} />
          <Oval rect={rect(105 - 2.4, 187 - 2.4, 4.8, 4.8)} color={HI} />
        </React.Fragment>
      );
    case 'listening':
      return (
        <React.Fragment>
          {eye(72)}
          {eye(108, -3, -3, 196)}
        </React.Fragment>
      );
    case 'thinking':
      return (
        <React.Fragment>
          {eye(72, 2, -3)}
          {eye(108, 2, -3)}
        </React.Fragment>
      );
    default: // idle
      return (
        <React.Fragment>
          {eye(72)}
          {eye(108)}
        </React.Fragment>
      );
  }
}

function renderMouth(state: PoofVariant) {
  switch (state) {
    case 'happy':
    case 'excited':
      return (
        <React.Fragment>
          <Path path="M 76 248 Q 90 262 104 248" style="stroke" color={DARK} strokeWidth={3} strokeCap="round" />
          <Path path="M 80 252 Q 90 258 100 252" color="#E89A6A" opacity={0.5} />
        </React.Fragment>
      );
    case 'puffing':
      return (
        <React.Fragment>
          <Oval rect={rect(90 - 6, 252 - 5, 12, 10)} color="#3A2410" />
          <Path path="M 84 250 Q 90 248 96 250" style="stroke" color="rgba(255,255,255,0.45)" strokeWidth={1.4} strokeCap="round" />
        </React.Fragment>
      );
    case 'wink':
      return <Path path="M 78 250 Q 92 260 106 249" style="stroke" color={DARK} strokeWidth={2.8} strokeCap="round" />;
    case 'curious':
      return <Oval rect={rect(90 - 5, 251 - 4.5, 10, 9)} style="stroke" color={DARK} strokeWidth={2.4} />;
    case 'thinking':
      return <Path path="M 79 253 Q 90 249 101 253" style="stroke" color={DARK} strokeWidth={2.6} strokeCap="round" />;
    case 'eyes_closed':
      return <Path path="M 80 250 Q 90 254 100 250" style="stroke" color={DARK} strokeWidth={2.4} strokeCap="round" />;
    default: // idle, listening — smirk
      return <Path path="M 77 250 Q 90 260 105 250" style="stroke" color={DARK} strokeWidth={2.8} strokeCap="round" />;
  }
}

/**
 * Per-state eyebrows (and the puffing sweat drop). Geometry verbatim from the
 * SVG. happy/excited = soft raised arcs; curious = high alert arcs; thinking =
 * inner-down worried slant; puffing = distressed brows + temple sweat drop.
 */
function renderBrows(state: PoofVariant) {
  switch (state) {
    case 'happy':
    case 'excited':
      return (
        <React.Fragment>
          <Path path="M 60 174 Q 72 167 84 174" style="stroke" color={DARK} strokeWidth={2.6} strokeCap="round" opacity={0.6} />
          <Path path="M 96 174 Q 108 167 120 174" style="stroke" color={DARK} strokeWidth={2.6} strokeCap="round" opacity={0.6} />
        </React.Fragment>
      );
    case 'curious':
      return (
        <React.Fragment>
          <Path path="M 59 172 Q 72 165 85 171" style="stroke" color={DARK} strokeWidth={2.6} strokeCap="round" opacity={0.65} />
          <Path path="M 95 171 Q 108 165 121 172" style="stroke" color={DARK} strokeWidth={2.6} strokeCap="round" opacity={0.65} />
        </React.Fragment>
      );
    case 'thinking':
      return (
        <React.Fragment>
          <Path path="M 59 170 Q 72 175 84 179" style="stroke" color={DARK} strokeWidth={2.8} strokeCap="round" opacity={0.7} />
          <Path path="M 96 179 Q 108 175 121 170" style="stroke" color={DARK} strokeWidth={2.8} strokeCap="round" opacity={0.7} />
        </React.Fragment>
      );
    case 'puffing':
      return (
        <React.Fragment>
          <Path path="M 59 177 Q 72 169 84 173" style="stroke" color={DARK} strokeWidth={2.8} strokeCap="round" opacity={0.7} />
          <Path path="M 96 173 Q 108 169 121 177" style="stroke" color={DARK} strokeWidth={2.8} strokeCap="round" opacity={0.7} />
          {/* sweat drop on the right temple */}
          <Path path="M 130 196 Q 124 206 130 210 Q 136 206 130 196 Z" color="#8FC8E8" opacity={0.85} />
          <Oval rect={rect(128.5 - 1.6, 205 - 2.2, 3.2, 4.4)} color="rgba(255,255,255,0.7)" />
        </React.Fragment>
      );
    default:
      return null;
  }
}

/**
 * The mini "thing" held in Poof's right hand, drawn to match the chosen
 * cigarette type. Same tight footprint as the SVG (already rotated 38° by the
 * caller), now in Skia for all 8 types with inline gradients.
 */
function renderMiniCig(v: CigaretteVariant) {
  switch (v) {
    case 'light':
      // slim white stick
      return (
        <React.Fragment>
          <RoundedRect {...rrectOf(151, 194, 5, 28, 2.5)}>
            <MiniBody />
          </RoundedRect>
          <RoundedRect {...rrectOf(151, 216, 5, 8, 2)}>
            <MiniFilt />
          </RoundedRect>
          <MiniLitTip cx={153.5} cy={195} />
        </React.Fragment>
      );
    case 'menthol':
      // white stick with a green band
      return (
        <React.Fragment>
          <RoundedRect {...rrectOf(150, 194, 7, 28, 3)}>
            <MiniBody />
          </RoundedRect>
          <RoundedRect {...rrectOf(150, 213, 7, 4, 0)} color="#3FA776" />
          <RoundedRect {...rrectOf(150, 217, 7, 8, 2.5)}>
            <MiniFilt />
          </RoundedRect>
          <MiniLitTip cx={153.5} cy={194} />
        </React.Fragment>
      );
    case 'rollie':
      // tapered hand-rolled, kraft paper, twisted tip
      return (
        <React.Fragment>
          <Path path="M 150.5 222 L 156.5 222 L 155 196 L 152 196 Z" color="#E7D2A8" />
          <Path path="M 152 196 Q 153.5 190 155 196" color="#D8BE8A" />
          <MiniLitTip cx={153.5} cy={195} />
        </React.Fragment>
      );
    case 'vape':
      // dark mod box + tank + blue mouthpiece
      return (
        <React.Fragment>
          <RoundedRect {...rrectOf(149, 206, 9, 18, 3)} color="#2C2C32" />
          <RoundedRect {...rrectOf(151, 200, 5, 8, 1.5)} color="#54606E" />
          <RoundedRect {...rrectOf(151.5, 193, 4, 8, 2)} color="#3E78C8" />
          <Oval rect={rect(153.5 - 2.5, 216 - 2.5, 5, 5)} color="#7FE0FF" opacity={0.8} />
        </React.Fragment>
      );
    case 'iqos':
      // stubby holder + white stick poking out
      return (
        <React.Fragment>
          <RoundedRect {...rrectOf(149, 204, 9, 20, 4)} color="#EDEDED" />
          <RoundedRect {...rrectOf(150.5, 196, 6, 10, 2)}>
            <MiniBody />
          </RoundedRect>
          <RoundedRect {...rrectOf(150.5, 196, 6, 3, 1.5)} color="#D8C8A8" />
        </React.Fragment>
      );
    case 'cigar':
      // thick brown tapered body + gold band
      return (
        <React.Fragment>
          <Path path="M 149 222 Q 153.5 226 158 222 L 156.5 196 Q 153.5 192 150.5 196 Z" color="#6E4422" />
          <Path path="M 150.5 196 Q 153.5 192 156.5 196 L 156 198 Q 153.5 195 151 198 Z" color="#8A5A30" />
          <RoundedRect {...rrectOf(149.5, 214, 8, 4, 0)}>
            <LinearGradient start={vec(149.5, 214)} end={vec(149.5, 218)} colors={GOLD_COLORS} positions={GOLD_POS} />
          </RoundedRect>
          <MiniLitTip cx={153.5} cy={195} />
        </React.Fragment>
      );
    case 'pipe':
      // round bowl + curved stem
      return (
        <React.Fragment>
          <Path path="M 158 222 Q 150 224 148 214" style="stroke" color="#6E4422" strokeWidth={4} strokeCap="round" />
          <Oval rect={rect(147 - 7, 208 - 8, 14, 16)} color="#5A3A1E" />
          <Oval rect={rect(147 - 5, 205 - 3, 10, 6)} color="#2C1B0E" />
          <MiniLitTip cx={147} cy={200} />
        </React.Fragment>
      );
    default: // regular — classic white stick
      return (
        <React.Fragment>
          <RoundedRect {...rrectOf(150, 196, 7, 26, 3)}>
            <MiniBody />
          </RoundedRect>
          <RoundedRect {...rrectOf(150.5, 197, 2, 24, 1)} color="rgba(255,255,255,0.8)" />
          <RoundedRect {...rrectOf(150, 216, 7, 9, 2.5)}>
            <MiniFilt />
          </RoundedRect>
          <MiniLitTip cx={153.5} cy={195} />
        </React.Fragment>
      );
  }
}

/** Inline body gradient sized to the mini-cig footprint (horizontal sheen). */
function MiniBody() {
  return <LinearGradient start={vec(150, 200)} end={vec(157, 200)} colors={BODY_COLORS} positions={BODY_POS} />;
}

/** Inline filter/cork gradient for the mini-cig. */
function MiniFilt() {
  return <LinearGradient start={vec(150, 220)} end={vec(157, 220)} colors={FILT_COLORS} positions={FILT_POS} />;
}

/** Lit tip glow + ember nub for the mini-cig. */
function MiniLitTip({ cx, cy }: { cx: number; cy: number }) {
  return (
    <React.Fragment>
      <Oval rect={rect(cx - 6, cy - 5, 12, 10)} color="rgba(255,110,20,0.4)" />
      <RoundedRect {...rrectOf(cx - 3, cy - 4, 6, 6, 2.5)}>
        <LinearGradient start={vec(cx, cy + 2)} end={vec(cx, cy - 4)} colors={EMBER_COLORS} positions={EMBER_POS} />
      </RoundedRect>
    </React.Fragment>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
});
