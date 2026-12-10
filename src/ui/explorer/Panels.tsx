/**
 * The parts index (full-height searchable sheet) and the interactive
 * "How it works" walkthrough (compact bottom sheet).
 *
 * The walkthrough intentionally occupies only the lower ~38% of the screen so
 * the live 3D model remains visible and rotatable above it while each step
 * highlights and aims the camera at its focused parts.
 */

import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';

import type { ObjectDoc, Part, Step } from '@/content/types';
import { Divider, GhostButton, Label, Text, Touchable } from '../primitives';
import { useColors, useReadableAccent, useT } from '@/state/settings';
import { alpha, radius, space } from '../theme';

/** Approximate height of the compact Story bottom sheet, for lifting the 3D model. */
export const STORY_SHEET_HEIGHT = 300;

function PanelFrame({
  title,
  accent,
  onClose,
  top,
  bottom,
  children,
}: {
  title: string;
  accent: string;
  onClose: () => void;
  top: number;
  bottom: number;
  children: React.ReactNode;
}) {
  const colors = useColors();
  const t = useT();
  return (
    <Animated.View
      entering={SlideInDown.duration(240)}
      exiting={SlideOutDown.duration(180)}
      style={[
        styles.panel,
        { top: top + 56, paddingBottom: bottom, borderColor: alpha(accent, 0.24), backgroundColor: colors.scrim },
      ]}
    >
      <View style={styles.panelHeader}>
        <Text variant="title">{title}</Text>
        <Touchable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close', { name: title })}
          style={[styles.close, { backgroundColor: colors.surfaceHigh }]}
        >
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </Touchable>
      </View>
      <Divider />
      {children}
    </Animated.View>
  );
}

export function PartsPanel({
  doc,
  selected,
  accent,
  onSelect,
  onClose,
  top,
  bottom,
}: {
  doc: ObjectDoc;
  selected: string | null;
  accent: string;
  onSelect: (partId: string) => void;
  onClose: () => void;
  top: number;
  bottom: number;
}) {
  const colors = useColors();
  const t = useT();
  const [query, setQuery] = useState('');

  const { layers, byLayer, matchCount } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<number, Part[]>();
    let total = 0;
    for (const part of doc.parts) {
      if (part.hidden) continue;
      if (q && !`${part.name} ${part.short}`.toLowerCase().includes(q)) continue;
      const list = map.get(part.layer) ?? [];
      list.push(part);
      map.set(part.layer, list);
      total += 1;
    }
    return { layers: [...map.keys()].sort((a, b) => a - b), byLayer: map, matchCount: total };
  }, [doc.parts, query]);

  const maxLayer = useMemo(
    () => Math.max(0, ...doc.parts.filter((p) => !p.hidden).map((p) => p.layer)),
    [doc.parts],
  );

  return (
    <PanelFrame title={t('panel.parts')} accent={accent} onClose={onClose} top={top} bottom={bottom}>
      <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.hairlineStrong }]}>
        <Ionicons name="search-outline" size={17} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('panel.searchParts')}
          placeholderTextColor={colors.textFaint}
          autoCorrect={false}
          autoCapitalize="none"
          style={[styles.searchInput, { color: colors.text }]}
        />
        {query ? (
          <Touchable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel={t('library.clearSearch')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Touchable>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {matchCount === 0 ? (
          <Text variant="body" color={colors.textMuted} style={{ textAlign: 'center', paddingVertical: space.xl }}>
            {t('panel.noPartsMatch')}
          </Text>
        ) : (
          layers.map((layer) => (
            <View key={layer} style={{ gap: space.sm }}>
              <Label>
                {layer === 0 ? t('tool.outer') : layer === maxLayer ? t('tool.core') : t('tool.layer', { n: layer })}
              </Label>
              {byLayer.get(layer)!.map((part) => (
                <Touchable
                  key={part.id}
                  onPress={() => onSelect(part.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selected === part.id }}
                  style={[
                    styles.row,
                    {
                      backgroundColor: selected === part.id ? alpha(accent, 0.14) : colors.surface,
                      borderColor: selected === part.id ? alpha(accent, 0.5) : colors.hairline,
                    },
                  ]}
                >
                  <View style={[styles.bullet, { backgroundColor: alpha(accent, selected === part.id ? 1 : 0.45) }]} />
                  <View style={{ flex: 1 }}>
                    <Text variant="heading">{part.name}</Text>
                    <Text variant="caption" color={colors.textMuted} numberOfLines={2} style={{ marginTop: 2 }}>
                      {part.short}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={15} color={colors.textFaint} />
                </Touchable>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </PanelFrame>
  );
}

/** Compact floating bottom walkthrough sheet keeping the 3D model live above it. */
export function StoryPanel({
  doc,
  step,
  accent,
  onStep,
  onClose,
  bottom,
}: {
  doc: ObjectDoc;
  step: number;
  accent: string;
  onStep: (index: number) => void;
  onClose: () => void;
  top?: number;
  bottom: number;
}) {
  const colors = useColors();
  const t = useT();
  const accentText = useReadableAccent(accent);
  const steps: Step[] = doc.steps;
  const current = steps[step];
  const last = step >= steps.length - 1;

  return (
    <Animated.View
      entering={SlideInDown.duration(220)}
      exiting={SlideOutDown.duration(160)}
      style={[
        styles.storySheet,
        { paddingBottom: bottom, borderColor: alpha(accent, 0.3), backgroundColor: colors.scrim },
      ]}
    >
      <View style={styles.storyTop}>
        <View style={{ flex: 1 }}>
          <Label color={accentText}>
            {t('panel.story')} · {t('panel.step', { index: step + 1, total: steps.length })}
          </Label>
        </View>
        <Touchable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close', { name: t('panel.story') })}
          style={[styles.close, { backgroundColor: colors.surfaceHigh }]}
        >
          <Ionicons name="close" size={17} color={colors.textMuted} />
        </Touchable>
      </View>

      <View style={styles.progress}>
        {steps.map((item, index) => (
          <Touchable
            key={item.title}
            haptic={false}
            onPress={() => onStep(index)}
            accessibilityRole="button"
            accessibilityLabel={`Step ${index + 1}: ${item.title}`}
            style={[
              styles.pip,
              {
                backgroundColor: index <= step ? accent : colors.surfacePressed,
                flex: index === step ? 2.2 : 1,
              },
            ]}
          />
        ))}
      </View>

      {current ? (
        <ScrollView style={styles.storyBodyScroll} showsVerticalScrollIndicator={false} nestedScrollEnabled>
          <Text variant="title" style={{ marginTop: 2 }}>
            {current.title}
          </Text>
          <Text variant="body" color={colors.textMuted} style={[styles.justified, { marginTop: space.xs }]}>
            {current.body}
          </Text>
        </ScrollView>
      ) : null}

      <View style={styles.stepNav}>
        <GhostButton
          label={t('panel.back')}
          onPress={() => onStep(Math.max(0, step - 1))}
          style={{ flex: 1, opacity: step === 0 ? 0.4 : 1, paddingVertical: 11 }}
        />
        <GhostButton
          label={last ? t('panel.startOver') : t('panel.next')}
          accent={accent}
          onPress={() => onStep(last ? 0 : step + 1)}
          style={{ flex: 1.4, paddingVertical: 11 }}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  searchBox: {
    marginHorizontal: space.xl,
    marginTop: space.md,
    paddingHorizontal: space.md,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 42,
    fontSize: 14,
  },
  close: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: space.xl, gap: space.lg },
  justified: { textAlign: 'justify', lineHeight: 23 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bullet: { width: 8, height: 8, borderRadius: 4 },
  storySheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    gap: space.sm,
  },
  storyTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  storyBodyScroll: { maxHeight: 146 },
  progress: { flexDirection: 'row', gap: 5 },
  pip: { height: 4, borderRadius: 2 },
  stepNav: { flexDirection: 'row', gap: space.md, marginTop: space.xs },
});
