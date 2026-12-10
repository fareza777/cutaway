/**
 * Achievements, Explorer Rank & Daily Study Rewards (100% offline).
 */

import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { getLibrary } from '@/content/registry';
import {
  computeExplorerXp,
  evaluateAchievements,
  getExplorerRankKey,
} from '@/state/achievements';
import { useFavourites } from '@/state/favorites';
import { localDateKey, useProgress } from '@/state/progress';
import { useColors, useLocale, useReadableAccent, useT } from '@/state/settings';
import { tactileSuccess } from '@/ui/feedback';
import { Label, PrimaryButton, Text, Touchable } from '@/ui/primitives';
import { alpha, radius, space } from '@/ui/theme';

const ACCENT = '#E8873E';

export default function Achievements() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const accentText = useReadableAccent(ACCENT);
  const locale = useLocale();
  const t = useT();

  const visited = useProgress((state) => state.visited);
  const best = useProgress((state) => state.best);
  const streakDays = useProgress((state) => state.streakDays);
  const dailyClaimedDate = useProgress((state) => state.dailyClaimedDate);
  const bonusXp = useProgress((state) => state.bonusXp);
  const claimDailyReward = useProgress((state) => state.claimDailyReward);
  const saved = useFavourites((state) => state.saved);

  const totalObjects = useMemo(() => getLibrary(locale).length, [locale]);
  const today = localDateKey();
  const claimedToday = dailyClaimedDate === today;
  const dailyXp = 50 + Math.min(streakDays, 7) * 10;

  const items = useMemo(() => {
    const bestValues = Object.values(best);
    return evaluateAchievements({
      visitedCount: Object.keys(visited).length,
      totalObjects,
      quizzedCount: bestValues.length,
      perfectQuizCount: bestValues.filter((r) => r.correct === r.total && r.total > 0).length,
      savedCount: saved.length,
      streakDays,
      visitedIds: visited,
    });
  }, [best, saved.length, streakDays, totalObjects, visited]);

  const unlockedCount = items.filter((item) => item.unlocked).length;
  const achievementXp = items.filter((item) => item.unlocked).reduce((sum, item) => sum + item.def.xp, 0);
  const totalXp = computeExplorerXp(visited, best, bonusXp, achievementXp);
  const rank = t(getExplorerRankKey(totalXp));

  const handleClaim = () => {
    if (claimDailyReward(dailyXp)) tactileSuccess();
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={{ height: insets.top, backgroundColor: colors.bg }} />
      <ScrollView
        contentContainerStyle={{
          paddingTop: space.md,
          paddingBottom: insets.bottom + space.xxl,
          paddingHorizontal: space.xl,
          gap: space.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.head}>
          <Touchable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common.goBack')}
            style={[styles.round, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}
          >
            <Ionicons name="chevron-back" size={19} color={colors.textMuted} />
          </Touchable>
          <View style={{ flex: 1 }}>
            <Text variant="display">{t('achievements.title')}</Text>
            <Text variant="caption" color={colors.textMuted} style={{ marginTop: 2 }}>
              {t('achievements.subtitle', { unlocked: unlockedCount, total: items.length, xp: totalXp })}
            </Text>
          </View>
        </View>

        <View style={[styles.rankCard, { backgroundColor: colors.surface, borderColor: alpha(ACCENT, 0.3) }]}>
          <View style={styles.rankRow}>
            <View style={[styles.badgeIcon, { backgroundColor: alpha(ACCENT, 0.14) }]}>
              <Ionicons name="trophy-outline" size={24} color={accentText} />
            </View>
            <View style={{ flex: 1 }}>
              <Label color={accentText}>{t('achievements.rank', { rank })}</Label>
              <Text variant="title" style={{ marginTop: 2 }}>
                {totalXp} XP
              </Text>
            </View>
            <View style={[styles.streakPill, { backgroundColor: alpha(ACCENT, 0.14), borderColor: alpha(ACCENT, 0.4) }]}>
              <Ionicons name="flame-outline" size={15} color={accentText} />
              <Text variant="caption" color={accentText}>
                {t('achievements.streak', { days: streakDays })}
              </Text>
            </View>
          </View>

          <View style={[styles.dailyBox, { backgroundColor: colors.surfaceHigh, borderColor: colors.hairline }]}>
            <View style={{ flex: 1 }}>
              <Text variant="heading">{t('achievements.dailyReward')}</Text>
              <Text variant="caption" color={colors.textMuted} style={{ marginTop: 2 }}>
                {claimedToday ? t('achievements.dailyDone') : `+${dailyXp} XP`}
              </Text>
            </View>
            <PrimaryButton
              label={claimedToday ? t('achievements.dailyDone') : t('achievements.dailyClaim', { xp: dailyXp })}
              accent={ACCENT}
              disabled={claimedToday}
              onPress={handleClaim}
              style={{ paddingVertical: 10, paddingHorizontal: space.md }}
            />
          </View>
        </View>

        <View style={{ gap: space.sm }}>
          {items.map(({ def, current, target, unlocked }) => {
            const pct = Math.min(100, Math.round((current / Math.max(target, 1)) * 100));
            return (
              <View
                key={def.id}
                style={[
                  styles.achRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: unlocked ? alpha(colors.correct, 0.45) : colors.hairline,
                  },
                ]}
              >
                <View
                  style={[
                    styles.achIcon,
                    { backgroundColor: unlocked ? alpha(colors.correct, 0.14) : colors.surfaceHigh },
                  ]}
                >
                  <Ionicons
                    name={def.icon as React.ComponentProps<typeof Ionicons>['name']}
                    size={20}
                    color={unlocked ? colors.correct : colors.textFaint}
                  />
                </View>

                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.achTitleRow}>
                    <Text variant="heading" style={{ flex: 1 }}>
                      {def.title[locale]}
                    </Text>
                    <Text variant="caption" color={unlocked ? colors.correct : colors.textFaint}>
                      {unlocked ? `+${def.xp} XP` : `${current}/${target}`}
                    </Text>
                  </View>
                  <Text variant="caption" color={colors.textMuted}>
                    {def.description[locale]}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: colors.surfacePressed }]}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${pct}%`, backgroundColor: unlocked ? colors.correct : ACCENT },
                      ]}
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  round: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankCard: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: space.lg,
    gap: space.md,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  badgeIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dailyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  achRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  achIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  barTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 2,
  },
  barFill: {
    height: 4,
    borderRadius: 2,
  },
});
