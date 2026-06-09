import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet } from 'react-native';

import { gradients } from '@/lib/theme';

/** Full-screen dark-amber background with a top gold aura. Poof's `PurpleBg`. */
export function DarkBg() {
  return (
    <>
      <LinearGradient
        colors={gradients.bg.colors}
        locations={gradients.bg.locations}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />
      <LinearGradient
        colors={gradients.heroAura.colors}
        locations={gradients.heroAura.locations}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.55 }}
        style={[StyleSheet.absoluteFillObject, { height: '40%' }]}
        pointerEvents="none"
      />
    </>
  );
}
