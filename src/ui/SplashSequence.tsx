/**
 * Dual sequential splash screen following F7 Developer branding standards:
 *   1. Cutaway app splash (logo + title + tagline)
 *   2. F7 Developer studio splash (official F7 Brand portrait asset)
 */

import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Text } from './primitives';
import { space } from './theme';

const APP_SPLASH_MS = 1050;
const STUDIO_SPLASH_MS = 1150;

export function SplashSequence({ onDone }: { onDone: () => void }) {
  const [stage, setStage] = useState<'app' | 'studio'>('app');

  useEffect(() => {
    if (Platform.OS === 'web') {
      onDone();
      return;
    }
    const toStudio = setTimeout(() => setStage('studio'), APP_SPLASH_MS);
    const finish = setTimeout(() => onDone(), APP_SPLASH_MS + STUDIO_SPLASH_MS);
    return () => {
      clearTimeout(toStudio);
      clearTimeout(finish);
    };
  }, [onDone]);

  if (Platform.OS === 'web') return null;

  return (
    <Pressable
      onPress={() => {
        if (stage === 'app') setStage('studio');
        else onDone();
      }}
      style={styles.overlay}
      accessibilityRole="button"
      accessibilityLabel="Continue"
    >
      {stage === 'app' ? (
        <Animated.View
          key="app"
          entering={FadeIn.duration(260)}
          exiting={FadeOut.duration(260)}
          style={[styles.screen, { backgroundColor: '#F4F5F8' }]}
        >
          <Image
            source={require('../../assets/splash-icon.png')}
            style={styles.appLogo}
            resizeMode="contain"
          />
          <Text variant="display" color="#12161D" style={{ marginTop: space.lg }}>
            Cutaway
          </Text>
          <Text variant="caption" color="#4F5A6B" style={{ marginTop: space.xs }}>
            How Things Work 3D
          </Text>
        </Animated.View>
      ) : (
        <Animated.View
          key="studio"
          entering={FadeIn.duration(300)}
          exiting={FadeOut.duration(300)}
          style={[styles.screen, { backgroundColor: '#07090D' }]}
        >
          <Image
            source={require('../../assets/f7-splash.png')}
            style={styles.studioImage}
            resizeMode="contain"
          />
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
  },
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  appLogo: {
    width: 170,
    height: 170,
  },
  studioImage: {
    width: '100%',
    height: '100%',
  },
});
