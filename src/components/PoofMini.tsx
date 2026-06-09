import React from 'react';

import type { Intensity, PoofVariant } from '@/types';
import { Poof } from './Poof';

export interface PoofMiniProps {
  state?: PoofVariant;
  size?: number;
  /** Ember (craving) level 0→1. Passed through to Poof. */
  ember?: number;
}

/**
 * PoofMini — lightweight wrapper around Poof with animations + aura disabled.
 * Safe for lists, chips, small inline renders (no Reanimated overhead).
 */
export function PoofMini({ state = 'idle', size = 40, ember }: PoofMiniProps) {
  return <Poof state={state} size={size} glow={false} ember={ember} static />;
}

/**
 * Maps craving intensity (1 faint → 5 overwhelming) to a visually DISTINCT
 * Poof variant. The face goes from serene → alert → tense → drawing hard,
 * and (paired via emberForIntensity) the head ember goes faint → incandescent.
 */
export function poofVariantForIntensity(intensity: Intensity): PoofVariant {
  switch (intensity) {
    case 1:
      return 'happy'; // faint — serene, beaming
    case 2:
      return 'idle'; // mild — calm, easy smirk
    case 3:
      return 'curious'; // medium — alert, paying attention
    case 4:
      return 'thinking'; // strong — worried, preoccupied
    case 5:
    default:
      return 'puffing'; // intense — drawing hard on the cig
  }
}

/** Ember brightness paired with each intensity: faint glow → incandescent. */
export function emberForIntensity(intensity: Intensity): number {
  switch (intensity) {
    case 1:
      return 0.18;
    case 2:
      return 0.4;
    case 3:
      return 0.62;
    case 4:
      return 0.82;
    case 5:
    default:
      return 1;
  }
}
