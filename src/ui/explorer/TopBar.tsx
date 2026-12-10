import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';

import type { CameraPreset } from '@/engine/OrbitCamera';
import { Text, Touchable } from '../primitives';
import { useColors, useReadableAccent, useT } from '@/state/settings';
import { alpha, radius, space } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function IconButton({
  icon,
  onPress,
  active,
  accent,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  active?: boolean;
  accent: string;
  label: string;
}) {
  const colors = useColors();
  const accentText = useReadableAccent(accent);
  return (
    <Touchable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[
        styles.iconButton,
        {
          backgroundColor: active ? alpha(accent, 0.2) : colors.floating,
          borderColor: active ? alpha(accent, 0.55) : colors.hairline,
        },
      ]}
    >
      <Ionicons name={icon} size={19} color={active ? accentText : colors.textMuted} />
    </Touchable>
  );
}

const PRESETS: { id: CameraPreset; key: 'explorer.viewIso' | 'explorer.viewFront' | 'explorer.viewSide' | 'explorer.viewTop' }[] = [
  { id: 'iso', key: 'explorer.viewIso' },
  { id: 'front', key: 'explorer.viewFront' },
  { id: 'side', key: 'explorer.viewSide' },
  { id: 'top', key: 'explorer.viewTop' },
];

export function TopBar({
  title,
  subtitle,
  accent,
  top,
  autoRotate,
  pinsVisible,
  onBack,
  onReset,
  onToggleAutoRotate,
  onTogglePins,
  onToggleTheme,
  onCameraPreset,
  onShare,
  themeMode,
}: {
  title: string;
  subtitle: string;
  accent: string;
  top: number;
  autoRotate: boolean;
  pinsVisible: boolean;
  onBack: () => void;
  onReset: () => void;
  onToggleAutoRotate: () => void;
  onTogglePins: () => void;
  onToggleTheme: () => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onShare: () => void;
  themeMode: 'dark' | 'light';
}) {
  const colors = useColors();
  const accentText = useReadableAccent(accent);
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <View style={[styles.wrap, { paddingTop: top + space.sm }]} pointerEvents="box-none">
      <View style={styles.bar} pointerEvents="box-none">
        <IconButton icon="chevron-back" onPress={onBack} accent={accent} label={t('explorer.back')} />

        <View
          style={[styles.titles, { backgroundColor: colors.floating, borderColor: colors.hairline }]}
          pointerEvents="none"
        >
          <Text variant="heading" numberOfLines={1}>
            {title}
          </Text>
          <Text variant="caption" color={colors.textFaint} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>

        <View style={styles.actions}>
          <IconButton
            icon={pinsVisible ? 'radio-button-on-outline' : 'radio-button-off-outline'}
            onPress={onTogglePins}
            active={pinsVisible}
            accent={accent}
            label={pinsVisible ? t('explorer.hidePins') : t('explorer.showPins')}
          />
          <IconButton
            icon={menuOpen ? 'close-outline' : 'options-outline'}
            onPress={() => setMenuOpen((open) => !open)}
            active={menuOpen}
            accent={accent}
            label={t('explorer.moreTools')}
          />
        </View>
      </View>

      {menuOpen ? (
        <Animated.View
          entering={FadeInUp.duration(160)}
          exiting={FadeOutUp.duration(120)}
          style={[styles.popover, { backgroundColor: colors.scrim, borderColor: alpha(accent, 0.25) }]}
        >
          <View style={styles.presetRow}>
            <Text variant="caption" color={colors.textFaint} style={{ marginRight: 4 }}>
              {t('explorer.camera')}
            </Text>
            {PRESETS.map((preset) => (
              <Touchable
                key={preset.id}
                onPress={() => {
                  onCameraPreset(preset.id);
                  setMenuOpen(false);
                }}
                accessibilityRole="button"
                style={[styles.presetChip, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}
              >
                <Text variant="caption" color={colors.text}>
                  {t(preset.key)}
                </Text>
              </Touchable>
            ))}
          </View>

          <View style={styles.quickActions}>
            <Touchable
              onPress={() => {
                onToggleAutoRotate();
              }}
              accessibilityRole="button"
              style={[
                styles.quickBtn,
                {
                  backgroundColor: autoRotate ? alpha(accent, 0.16) : colors.surfaceHigh,
                  borderColor: autoRotate ? alpha(accent, 0.5) : colors.hairline,
                },
              ]}
            >
              <Ionicons name="sync-outline" size={16} color={autoRotate ? accentText : colors.textMuted} />
              <Text variant="caption" color={autoRotate ? accentText : colors.textMuted} numberOfLines={1}>
                {t('explorer.autoRotate')}
              </Text>
            </Touchable>

            <Touchable
              onPress={onToggleTheme}
              accessibilityRole="button"
              style={[styles.quickBtn, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}
            >
              <Ionicons name={themeMode === 'dark' ? 'sunny-outline' : 'moon-outline'} size={16} color={colors.textMuted} />
              <Text variant="caption" color={colors.textMuted}>
                {themeMode === 'dark' ? t('settings.light') : t('settings.dark')}
              </Text>
            </Touchable>
          </View>

          <View style={styles.quickActions}>
            <Touchable
              onPress={() => {
                onReset();
                setMenuOpen(false);
              }}
              accessibilityRole="button"
              style={[styles.quickBtn, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}
            >
              <Ionicons name="refresh-outline" size={16} color={colors.textMuted} />
              <Text variant="caption" color={colors.textMuted}>
                {t('explorer.reset')}
              </Text>
            </Touchable>

            <Touchable
              onPress={() => {
                setMenuOpen(false);
                onShare();
              }}
              accessibilityRole="button"
              style={[styles.quickBtn, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}
            >
              <Ionicons name="share-social-outline" size={16} color={accentText} />
              <Text variant="caption" color={accentText}>
                {t('explorer.share')}
              </Text>
            </Touchable>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: space.lg,
    gap: space.sm,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingBottom: space.xs,
  },
  titles: {
    flex: 1,
    alignItems: 'flex-start',
    paddingHorizontal: space.md,
    paddingVertical: 5,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actions: { flexDirection: 'row', gap: space.sm },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popover: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.md,
    gap: space.sm,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  quickActions: {
    flexDirection: 'row',
    gap: space.sm,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
