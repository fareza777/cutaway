/**
 * Tactile non-musical feedback (mechanical clicks, ratchet ticks, quiz feedback).
 * Uses device haptics only — zero musical instruments or BGM.
 */

import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useSettings } from '@/state/settings';

let lastTickAt = 0;

function enabled() {
  return Platform.OS !== 'web' && useSettings.getState().tactileEnabled;
}

export function tactileTap() {
  if (!enabled()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function tactileDetent() {
  if (!enabled()) return;
  const now = Date.now();
  if (now - lastTickAt < 45) return;
  lastTickAt = now;
  void Haptics.selectionAsync();
}

export function tactileSuccess() {
  if (!enabled()) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export function tactileError() {
  if (!enabled()) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}
