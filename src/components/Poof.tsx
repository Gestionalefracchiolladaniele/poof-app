import type { PoofSkiaProps, BreathePhase as SkiaBreathePhase } from './poof-skia';
/**
 * Poof — public entry for the mascot.
 *
 * The mascot is now rendered with Skia (`poof-skia.tsx`). On real Android
 * hardware the previous react-native-svg implementation (~70 nodes + ~13
 * animated Reanimated shared values per frame) crashed the app natively, so the
 * whole mascot was moved onto a single Skia GPU canvas — ZERO react-native-svg
 * nodes. This file stays as the stable import surface: every screen + `PoofMini`
 * imports `{ Poof }` from here, so they all get the Skia version unchanged.
 *
 * The old SVG implementation lives in git history (commit before the Skia
 * migration) if the exact geometry is ever needed as reference.
 */
import { PoofSkia } from './poof-skia';

export type BreathePhase = SkiaBreathePhase;
export type PoofProps = PoofSkiaProps;

export function Poof(props: PoofProps) {
  return <PoofSkia {...props} />;
}
