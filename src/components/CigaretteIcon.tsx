import React, { useId } from 'react';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { palette } from '@/lib/theme';

/** The 8 cigarette types the user can pick from. */
export type CigaretteVariant =
  | 'regular'
  | 'light'
  | 'menthol'
  | 'rollie'
  | 'vape'
  | 'iqos'
  | 'cigar'
  | 'pipe';

export interface CigaretteIconProps {
  variant?: CigaretteVariant;
  size?: number;
  /** Show a lit ember + faint smoke on the tip (where the shape has one). */
  lit?: boolean;
}

export const CIGARETTE_VARIANTS: { variant: CigaretteVariant; label: string }[] = [
  { variant: 'regular', label: 'Regular' },
  { variant: 'light', label: 'Light' },
  { variant: 'menthol', label: 'Menthol' },
  { variant: 'rollie', label: 'Rolled' },
  { variant: 'vape', label: 'Vape' },
  { variant: 'iqos', label: 'Heated' },
  { variant: 'cigar', label: 'Cigar' },
  { variant: 'pipe', label: 'Pipe' },
];

/**
 * Resolve a stored cigarette_type string (which is the human label, e.g.
 * "Rolled", or already a variant key) back to a CigaretteVariant. Falls back
 * to 'regular' for anything unrecognised.
 */
export function resolveCigaretteVariant(input?: string | null): CigaretteVariant {
  if (!input) return 'regular';
  const v = input.trim().toLowerCase();
  const byVariant = CIGARETTE_VARIANTS.find((c) => c.variant === v);
  if (byVariant) return byVariant.variant;
  const byLabel = CIGARETTE_VARIANTS.find((c) => c.label.toLowerCase() === v);
  return byLabel?.variant ?? 'regular';
}

/**
 * Inline SVG cigarette-type icon. Drawn horizontally on a 64×64 canvas,
 * gold/cork/white palette matching the Poof mascot. No external PNGs.
 */
interface Ids {
  body: string;
  filt: string;
  ember: string;
  dark: string;
  gold: string;
}

export function CigaretteIcon({ variant = 'regular', size = 56, lit = false }: CigaretteIconProps) {
  // Per-instance ids — react-native-svg registers <Defs> ids globally on web,
  // so literal ids shared across the 8 grid icons can collide and render empty.
  const uid = useId().replace(/:/g, '');
  const ids: Ids = {
    body: `cigBody-${uid}`,
    filt: `cigFilt-${uid}`,
    ember: `cigEmber-${uid}`,
    dark: `cigDark-${uid}`,
    gold: `cigGold-${uid}`,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Defs>
        <LinearGradient id={ids.body} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.5" stopColor="#F2ECE2" />
          <Stop offset="1" stopColor="#D8CCB8" />
        </LinearGradient>
        <LinearGradient id={ids.filt} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={palette.filterLight} />
          <Stop offset="0.5" stopColor={palette.filter} />
          <Stop offset="1" stopColor={palette.filterDark} />
        </LinearGradient>
        <LinearGradient id={ids.ember} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={palette.emberLight} />
          <Stop offset="0.5" stopColor={palette.ember} />
          <Stop offset="1" stopColor={palette.emberDark} />
        </LinearGradient>
        <LinearGradient id={ids.dark} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3A2A18" />
          <Stop offset="1" stopColor="#241608" />
        </LinearGradient>
        <LinearGradient id={ids.gold} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={palette.goldLight} />
          <Stop offset="1" stopColor={palette.goldDark} />
        </LinearGradient>
      </Defs>
      {renderVariant(variant, lit, ids)}
    </Svg>
  );
}

function ember(lit: boolean, cx: number, cy: number) {
  if (!lit) return null;
  return (
    <G>
      <Ellipse cx={cx} cy={cy} rx={6} ry={6} fill="rgba(255,110,20,0.4)" />
      <Ellipse cx={cx} cy={cy} rx={3.2} ry={3.2} fill={palette.ember} />
    </G>
  );
}

/** Faint rising smoke wisp, drawn from a tip point. */
function smoke(lit: boolean, x: number, y: number) {
  if (!lit) return null;
  return (
    <Path
      d={`M${x} ${y} q -4 -6 0 -11 q 4 -5 0 -11`}
      stroke="rgba(230,230,230,0.45)"
      strokeWidth={2}
      fill="none"
      strokeLinecap="round"
    />
  );
}

function renderVariant(v: CigaretteVariant, lit: boolean, ids: Ids) {
  switch (v) {
    // Full-length classic stick, thick body + clear cork filter.
    case 'regular':
      return (
        <G transform="rotate(-30 32 32)">
          {smoke(lit, 8, 24)}
          <Rect x="8" y="27" width="38" height="10" rx="3" fill={`url(#${ids.body})`} />
          <Rect x="44" y="27" width="14" height="10" rx="3" fill={`url(#${ids.filt})`} />
          <Rect x="42" y="27" width="3" height="10" fill={`url(#${ids.gold})`} />
          {lit && <Rect x="4" y="27" width="5" height="10" rx="2.5" fill={`url(#${ids.ember})`} />}
          {ember(lit, 6, 32)}
        </G>
      );
    // Slim / thin body — visibly skinnier than regular.
    case 'light':
      return (
        <G transform="rotate(-30 32 32)">
          {smoke(lit, 8, 26)}
          <Rect x="8" y="30" width="40" height="5" rx="2.5" fill={`url(#${ids.body})`} />
          <Rect x="48" y="30" width="9" height="5" rx="2.5" fill={`url(#${ids.filt})`} />
          <Rect x="46" y="30" width="2" height="5" fill={`url(#${ids.gold})`} />
          {lit && <Rect x="4.5" y="30" width="4" height="5" rx="2" fill={`url(#${ids.ember})`} />}
          {ember(lit, 6, 32.5)}
        </G>
      );
    // Green menthol band + green capsule dot on the filter.
    case 'menthol':
      return (
        <G transform="rotate(-30 32 32)">
          {smoke(lit, 8, 24)}
          <Rect x="8" y="27" width="36" height="10" rx="3" fill={`url(#${ids.body})`} />
          <Rect x="44" y="27" width="14" height="10" rx="3" fill="#3FA877" />
          <Rect x="42" y="27" width="3" height="10" fill="#2F8F66" />
          <Ellipse cx="51" cy="32" rx="2.6" ry="2.6" fill="#9BE8C4" />
          {lit && <Rect x="4" y="27" width="5" height="10" rx="2.5" fill={`url(#${ids.ember})`} />}
          {ember(lit, 6, 32)}
        </G>
      );
    // Hand-rolled: tapered, lumpy, twisted paper tip, tan kraft paper.
    case 'rollie':
      return (
        <G transform="rotate(-30 32 32)">
          {smoke(lit, 10, 26)}
          <Path d="M12 30 Q14 28 18 28 L46 26 L46 38 L18 36 Q14 36 12 34 Z" fill="#E9DCC0" />
          <Path d="M12 30 Q9 31 10 32 Q9 33 12 34 Z" fill="#D8C49E" />
          <Rect x="44" y="26" width="8" height="12" rx="2" fill="#C9A36B" />
          {lit && <Ellipse cx="9" cy="32" rx="3.4" ry="3.4" fill={`url(#${ids.ember})`} />}
        </G>
      );
    // Vape pen: dark mod box + tank + blue mouthpiece + vapor (not ember).
    case 'vape':
      return (
        <G transform="rotate(-22 32 32)">
          <Path d="M10 26 q -5 6 0 12" stroke="rgba(180,220,255,0.6)" strokeWidth={2} fill="none" strokeLinecap="round" />
          <Rect x="12" y="22" width="16" height="20" rx="5" fill={`url(#${ids.dark})`} />
          <Rect x="16" y="26" width="8" height="3" rx="1.5" fill="#6FA8D8" />
          <Rect x="28" y="27" width="20" height="10" rx="3" fill="#3E6E9C" />
          <Rect x="48" y="29" width="8" height="6" rx="3" fill="#14304A" />
        </G>
      );
    // Heated-tobacco device: chunky holder + short white stick poking out.
    case 'iqos':
      return (
        <G transform="rotate(-18 32 32)">
          <Rect x="14" y="20" width="18" height="24" rx="6" fill={`url(#${ids.dark})`} />
          <Rect x="18" y="24" width="10" height="3" rx="1.5" fill="#5BC0B0" />
          <Ellipse cx="23" cy="40" rx="3" ry="1.6" fill="#2A8C7E" />
          <Rect x="32" y="29" width="18" height="6" rx="3" fill={`url(#${ids.body})`} />
          <Rect x="48" y="29" width="6" height="6" rx="2" fill={`url(#${ids.gold})`} />
        </G>
      );
    // Fat cigar: brown tapered body + gold band ring.
    case 'cigar':
      return (
        <G transform="rotate(-26 32 32)">
          {smoke(lit, 8, 22)}
          <Path d="M12 32 Q12 25 22 24 L48 28 Q54 30 54 32 Q54 34 48 36 L22 40 Q12 39 12 32 Z" fill="#6E4423" />
          <Path d="M12 32 Q12 28 18 27 L18 37 Q12 36 12 32 Z" fill="#4A2C14" />
          <Rect x="40" y="27" width="6" height="10" rx="1" fill={`url(#${ids.gold})`} />
          {lit && <Ellipse cx="12" cy="32" rx="4.5" ry="4.5" fill={`url(#${ids.ember})`} />}
          {ember(lit, 12, 32)}
        </G>
      );
    // Tobacco pipe: round bowl + long curved stem.
    case 'pipe':
      return (
        <G>
          {smoke(lit, 22, 18)}
          <Path d="M14 28 Q14 46 26 46 Q38 46 38 28 L38 24 L14 24 Z" fill="#5A3418" />
          <Path d="M14 28 Q14 40 21 44 Q16 40 17 28 Z" fill="#42250F" />
          <Ellipse cx="26" cy="25" rx="13" ry="4.5" fill="#1A0E04" />
          <Path d="M38 30 Q54 30 57 42" stroke="#3A2210" strokeWidth={6} fill="none" strokeLinecap="round" />
          <Ellipse cx="57" cy="42" rx="3.5" ry="3" fill="#241608" />
          {lit && <Ellipse cx="26" cy="24" rx="7" ry="2.6" fill="rgba(255,110,20,0.55)" />}
        </G>
      );
  }
}
