import { useEffect, useMemo, useState } from 'react';
import { Image, Keyboard, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { CATEGORY_GROUPS, matchesCategoryGroup } from '@/content/categories';
import { getLibrary, type LibraryItem } from '@/content/registry';
import { filterLibrary } from '@/content/search';
import { AdFreeOffer } from '@/monetization/AdFreeOffer';
import { LibraryBanner } from '@/monetization/LibraryBanner';
import { getDailyObjectId } from '@/state/achievements';
import { localDateKey, useProgress } from '@/state/progress';
import { Chip, Label, Text, Touchable } from '@/ui/primitives';
import {
  useCategoryLabel,
  useColors,
  useLocale,
  useReadableAccent,
  useSettings,
  useT,
} from '@/state/settings';
import { alpha, radius, space } from '@/ui/theme';

const ALL = 'All';

export default function Library() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const locale = useLocale();
  const t = useT();
  const library = useMemo(() => getLibrary(locale), [locale]);
  const [filter, setFilter] = useState(ALL);
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const visited = useProgress((state) => state.visited);
  const best = useProgress((state) => state.best);
  const lastVisitedId = useProgress((state) => state.lastVisitedId);
  const streakDays = useProgress((state) => state.streakDays);
  const dailyClaimedDate = useProgress((state) => state.dailyClaimedDate);
  const libraryLayout = useSettings((state) => state.libraryLayout);
  const setLibraryLayout = useSettings((state) => state.setLibraryLayout);

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const group of CATEGORY_GROUPS) {
      counts[group.id] = library.filter((item) => matchesCategoryGroup(item.category, group.id)).length;
    }
    return counts;
  }, [library]);

  const items = useMemo(() => {
    const searched = filterLibrary(library, query, null);
    if (filter === ALL) return searched;
    return searched.filter((item) => matchesCategoryGroup(item.category, filter));
  }, [filter, library, query]);

  const visitedCount = Object.keys(visited).length;
  const quizzedCount = Object.keys(best).length;
  const dailyObject = useMemo(() => {
    const dailyId = getDailyObjectId(library.map((item) => item.id));
    return library.find((item) => item.id === dailyId) ?? library[0];
  }, [library]);
  const lastVisited = useMemo(
    () => (lastVisitedId ? library.find((item) => item.id === lastVisitedId) ?? null : null),
    [lastVisitedId, library],
  );
  const today = localDateKey();
  const dailyClaimed = dailyClaimedDate === today;
  const dailyXp = 50 + Math.min(streakDays, 7) * 10;

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const resetSearch = () => {
    setQuery('');
    setFilter(ALL);
  };

  const browsingAll = !query.trim() && filter === ALL;
  const gridMode = libraryLayout === 'grid';

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={{ height: insets.top, backgroundColor: colors.bg }} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingTop: space.md,
          paddingBottom: insets.bottom + space.xxl,
          paddingHorizontal: space.xl,
          gap: space.md,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.masthead}>
          <View style={styles.mastheadRow}>
            <Text variant="display" style={{ flex: 1 }}>
              Cutaway
            </Text>
            <Touchable
              onPress={() => router.push('/achievements')}
              accessibilityRole="button"
              accessibilityLabel={t('library.achievements')}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}
            >
              <Ionicons name="trophy-outline" size={18} color={colors.textMuted} />
              {!dailyClaimed ? <View style={[styles.badgeDot, { backgroundColor: '#E8873E' }]} /> : null}
            </Touchable>
            <Touchable
              onPress={() => router.push('/saved')}
              accessibilityRole="button"
              accessibilityLabel={t('library.saved')}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}
            >
              <Ionicons name="bookmark-outline" size={18} color={colors.textMuted} />
            </Touchable>
            <Touchable
              onPress={() => router.push('/settings')}
              accessibilityRole="button"
              accessibilityLabel={t('library.settings')}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}
            >
              <Ionicons name="settings-outline" size={18} color={colors.textMuted} />
            </Touchable>
          </View>
          <Text variant="caption" color={colors.textMuted} style={{ marginTop: 2 }}>
            {t('app.tagline')}
          </Text>
        </View>

        <View style={styles.searchRow}>
          <View
            style={[
              styles.search,
              {
                backgroundColor: colors.surface,
                borderColor: searchFocused ? colors.textMuted : colors.hairlineStrong,
              },
            ]}
          >
            <Ionicons name="search-outline" size={19} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onFocus={() => {
                setSearchFocused(true);
                setKeyboardVisible(true);
              }}
              onBlur={() => {
                setSearchFocused(false);
                setKeyboardVisible(false);
              }}
              accessibilityLabel={t('library.search')}
              placeholder={t('library.search')}
              placeholderTextColor={colors.textFaint}
              selectionColor={colors.textMuted}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              style={[styles.searchInput, { color: colors.text }]}
            />
            {query ? (
              <Touchable
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel={t('library.clearSearch')}
                style={styles.clearSearch}
              >
                <Ionicons name="close-circle" size={19} color={colors.textMuted} />
              </Touchable>
            ) : null}
          </View>

          <Touchable
            onPress={() => setLibraryLayout(gridMode ? 'list' : 'grid')}
            accessibilityRole="button"
            accessibilityLabel={gridMode ? t('library.listView') : t('library.gridView')}
            style={[styles.layoutBtn, { backgroundColor: colors.surface, borderColor: colors.hairlineStrong }]}
          >
            <Ionicons name={gridMode ? 'list-outline' : 'grid-outline'} size={19} color={colors.textMuted} />
          </Touchable>
        </View>

        {browsingAll && dailyObject ? (
          <View style={styles.dashboardRow}>
            <DailyCard
              item={dailyObject}
              claimed={dailyClaimed}
              streakDays={streakDays}
              dailyXp={dailyXp}
              onPress={() => router.push(`/object/${dailyObject.id}`)}
              t={t}
            />
            {lastVisited && lastVisited.id !== dailyObject.id ? (
              <ContinueBar
                item={lastVisited}
                visitedCount={visitedCount}
                quizzedCount={quizzedCount}
                total={library.length}
                onPress={() => router.push(`/object/${lastVisited.id}`)}
                onProgressPress={() => router.push('/achievements')}
                t={t}
              />
            ) : (
              <ProgressBar
                visitedCount={visitedCount}
                quizzedCount={quizzedCount}
                total={library.length}
                onPress={() => router.push('/achievements')}
                t={t}
              />
            )}
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space.sm, paddingVertical: 2 }}
        >
          <Chip
            label={`${t('library.all')} · ${library.length}`}
            accent={colors.text}
            active={filter === ALL}
            onPress={() => setFilter(ALL)}
          />
          {CATEGORY_GROUPS.map((group) => (
            <Chip
              key={group.id}
              label={`${t(group.labelKey)} · ${groupCounts[group.id] ?? 0}`}
              accent={colors.text}
              active={filter === group.id}
              onPress={() => setFilter(group.id)}
            />
          ))}
        </ScrollView>

        {!query.trim() && filter === ALL ? <AdFreeOffer /> : null}

        {query.trim() || filter !== ALL ? (
          <Text variant="caption" color={colors.textMuted} accessibilityLiveRegion="polite">
            {t('library.results', { count: items.length })}
          </Text>
        ) : null}

        {items.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
            <Ionicons name="search-outline" size={28} color={colors.textMuted} />
            <Text variant="heading">{t('library.noResults')}</Text>
            <Text variant="body" color={colors.textMuted} style={{ textAlign: 'center' }}>
              {t('library.searchHint')}
            </Text>
            <Touchable
              onPress={resetSearch}
              accessibilityRole="button"
              style={[styles.resetSearch, { backgroundColor: colors.surfaceHigh }]}
            >
              <Text variant="heading">{t('library.resetSearch')}</Text>
            </Touchable>
          </View>
        ) : gridMode ? (
          <View style={styles.grid}>
            {items.map((item) => (
              <GridCard
                key={item.id}
                item={item}
                visited={Boolean(visited[item.id])}
                score={best[item.id]}
                onPress={() => router.push(`/object/${item.id}`)}
                t={t}
              />
            ))}
          </View>
        ) : (
          <View style={{ gap: space.md }}>
            {items.map((item) => (
              <ObjectCard
                key={item.id}
                item={item}
                visited={Boolean(visited[item.id])}
                score={best[item.id]}
                onPress={() => router.push(`/object/${item.id}`)}
                t={t}
              />
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <Text variant="caption" color={colors.textFaint}>
            {t('library.footer', { count: library.length })}
          </Text>
        </View>
      </ScrollView>
      <LibraryBanner keyboardVisible={keyboardVisible} />
    </View>
  );
}

function DailyCard({
  item,
  claimed,
  streakDays,
  dailyXp,
  onPress,
  t,
}: {
  item: LibraryItem;
  claimed: boolean;
  streakDays: number;
  dailyXp: number;
  onPress: () => void;
  t: ReturnType<typeof useT>;
}) {
  const colors = useColors();
  const accentText = useReadableAccent(item.accent);
  return (
    <Touchable
      onPress={onPress}
      accessibilityRole="button"
      style={[
        styles.dailyCard,
        { backgroundColor: colors.surface, borderColor: alpha(item.accent, 0.35) },
      ]}
    >
      <View
        style={[
          styles.dailyThumb,
          { backgroundColor: alpha(item.accent, 0.08), borderColor: alpha(item.accent, 0.18) },
        ]}
      >
        <Image source={item.icon} style={styles.objectIcon} resizeMode="contain" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.dailyBadgeRow}>
          <Ionicons name="sparkles-outline" size={12} color={accentText} />
          <Label color={accentText}>{t('library.dailyTitle')}</Label>
        </View>
        <Text variant="heading" numberOfLines={1}>
          {item.title}
        </Text>
        <Text variant="caption" color={claimed ? colors.correct : colors.textMuted} numberOfLines={1}>
          {claimed
            ? t('library.dailyClaimed', { streak: Math.max(1, streakDays) })
            : t('library.dailyAction', { xp: dailyXp })}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={accentText} />
    </Touchable>
  );
}

function ContinueBar({
  item,
  visitedCount,
  quizzedCount,
  total,
  onPress,
  onProgressPress,
  t,
}: {
  item: LibraryItem;
  visitedCount: number;
  quizzedCount: number;
  total: number;
  onPress: () => void;
  onProgressPress: () => void;
  t: ReturnType<typeof useT>;
}) {
  const colors = useColors();
  const accentText = useReadableAccent(item.accent);
  return (
    <View style={styles.compactStrip}>
      <Touchable
        onPress={onPress}
        accessibilityRole="button"
        style={[styles.stripChip, { flex: 1.3, backgroundColor: colors.surface, borderColor: alpha(item.accent, 0.25) }]}
      >
        <Ionicons name="play-circle-outline" size={16} color={accentText} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.textFaint} numberOfLines={1}>
            {t('library.continue')}
          </Text>
          <Text variant="caption" color={colors.text} numberOfLines={1}>
            {item.title}
          </Text>
        </View>
      </Touchable>
      <Touchable
        onPress={onProgressPress}
        accessibilityRole="button"
        style={[styles.stripChip, { flex: 1, backgroundColor: colors.surface, borderColor: colors.hairline }]}
      >
        <View style={{ flex: 1 }}>
          <Text variant="caption" color={colors.text} numberOfLines={1}>
            {t('library.progress', { visited: visitedCount, total })}
          </Text>
          <Text variant="caption" color={colors.textFaint} numberOfLines={1}>
            {t('library.quizzed', { count: quizzedCount })}
          </Text>
        </View>
      </Touchable>
    </View>
  );
}

function ProgressBar({
  visitedCount,
  quizzedCount,
  total,
  onPress,
  t,
}: {
  visitedCount: number;
  quizzedCount: number;
  total: number;
  onPress: () => void;
  t: ReturnType<typeof useT>;
}) {
  const colors = useColors();
  const pct = Math.min(100, Math.round((visitedCount / Math.max(total, 1)) * 100));
  return (
    <Touchable
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.progressStrip, { backgroundColor: colors.surface, borderColor: colors.hairline }]}
    >
      <View style={styles.progressLabels}>
        <Text variant="caption" color={colors.text}>
          {t('library.progress', { visited: visitedCount, total })}
        </Text>
        <Text variant="caption" color={colors.textFaint}>
          {t('library.quizzed', { count: quizzedCount })}
        </Text>
      </View>
      <View style={[styles.progressTrack, { backgroundColor: colors.surfacePressed }]}>
        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: '#E8873E' }]} />
      </View>
    </Touchable>
  );
}

function GridCard({
  item,
  visited,
  score,
  onPress,
  t,
}: {
  item: LibraryItem;
  visited: boolean;
  score?: { correct: number; total: number };
  onPress: () => void;
  t: ReturnType<typeof useT>;
}) {
  const colors = useColors();
  const categoryLabel = useCategoryLabel();
  const accentText = useReadableAccent(item.accent);
  return (
    <Touchable
      onPress={onPress}
      style={[styles.gridCard, { borderColor: alpha(item.accent, 0.22), backgroundColor: colors.surface }]}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.subtitle}. ${t('library.parts', { count: item.partCount })}.`}
    >
      <View
        style={[
          styles.gridIconFrame,
          { backgroundColor: alpha(item.accent, 0.07), borderColor: alpha(item.accent, 0.14) },
        ]}
      >
        <Image
          source={item.icon}
          style={styles.objectIcon}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel={t('library.icon', { title: item.title })}
        />
        {visited ? (
          <View style={[styles.visitedDot, { backgroundColor: alpha(item.accent, 0.95) }]} />
        ) : null}
      </View>
      <Label color={accentText} style={{ marginTop: space.sm }}>
        {categoryLabel(item.category)}
      </Label>
      <Text variant="heading" numberOfLines={2} style={{ marginTop: 2 }}>
        {item.title}
      </Text>
      <View style={styles.gridMeta}>
        <Meta icon="layers-outline" text={t('library.parts', { count: item.partCount })} />
        {score ? (
          <Meta
            icon="ribbon-outline"
            text={`${score.correct}/${score.total}`}
            color={score.correct === score.total ? colors.correct : colors.textFaint}
          />
        ) : null}
      </View>
    </Touchable>
  );
}

function ObjectCard({
  item,
  visited,
  score,
  onPress,
  t,
}: {
  item: LibraryItem;
  visited: boolean;
  score?: { correct: number; total: number };
  onPress: () => void;
  t: ReturnType<typeof useT>;
}) {
  const colors = useColors();
  const categoryLabel = useCategoryLabel();
  const accentText = useReadableAccent(item.accent);
  return (
    <Touchable
      onPress={onPress}
      style={[styles.card, { borderColor: alpha(item.accent, 0.2), backgroundColor: colors.surface }]}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.subtitle}. ${t('library.parts', { count: item.partCount })}.`}
    >
      <View style={[styles.iconFrame, { backgroundColor: alpha(item.accent, 0.07), borderColor: alpha(item.accent, 0.16) }]}>
        <Image
          source={item.icon}
          style={styles.objectIcon}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel={t('library.icon', { title: item.title })}
        />
      </View>

      <View style={styles.cardBody}>
        <Label color={accentText}>{categoryLabel(item.category)}</Label>
        <Text variant="title" numberOfLines={2} style={{ marginTop: 4 }}>
          {item.title}
        </Text>
        <Text variant="caption" color={colors.textMuted} numberOfLines={2} style={{ marginTop: 2 }}>
          {item.subtitle}
        </Text>

        <View style={styles.meta}>
          <Meta icon="layers-outline" text={t('library.parts', { count: item.partCount })} />
          {item.scale ? <Meta icon="resize-outline" text={item.scale} /> : null}
          {score ? (
            <Meta
              icon="ribbon-outline"
              text={`${score.correct}/${score.total}`}
              color={score.correct === score.total ? colors.correct : colors.textFaint}
            />
          ) : null}
        </View>
      </View>

      {visited ? <View style={[styles.visitedDot, { backgroundColor: alpha(item.accent, 0.9) }]} /> : null}
    </Touchable>
  );
}

function Meta({ icon, text, color }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string; color?: string }) {
  const colors = useColors();
  const tint = color ?? colors.textFaint;
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={12} color={tint} />
      <Text variant="caption" color={tint} numberOfLines={1} style={styles.metaText}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  masthead: { marginBottom: 2 },
  mastheadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  searchRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  search: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingLeft: space.md,
    paddingRight: space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  searchInput: { flex: 1, minWidth: 0, height: 46, fontSize: 15, paddingVertical: space.sm },
  clearSearch: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  layoutBtn: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashboardRow: { gap: space.sm },
  dailyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dailyThumb: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  compactStrip: { flexDirection: 'row', gap: space.sm },
  stripChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  progressStrip: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2 },
  empty: { padding: space.xl, gap: space.md, alignItems: 'center', borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  resetSearch: { minHeight: 48, paddingHorizontal: space.lg, borderRadius: radius.sm, justifyContent: 'center' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: space.md,
  },
  gridCard: {
    width: '47.8%',
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  gridIconFrame: {
    width: '100%',
    aspectRatio: 1.15,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  gridMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    marginTop: space.sm,
  },
  card: {
    flexDirection: 'row',
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  cardBody: { flex: 1 },
  iconFrame: {
    width: 96,
    height: 96,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  objectIcon: { width: '100%', height: '100%' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.sm },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%', flexShrink: 1 },
  metaText: { flexShrink: 1 },
  visitedDot: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  footer: { alignItems: 'center', paddingTop: space.md },
});
