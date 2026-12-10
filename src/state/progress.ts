/**
 * Persisted offline progress: visited objects, quiz best scores, last opened
 * object, daily study streak, and offline daily rewards.
 *
 * No backend, no account, no sync. Everything stays reliably on device.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type QuizResult = { correct: number; total: number };

export function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isYesterday(previous: string | null, today: string): boolean {
  if (!previous) return false;
  const prevDate = new Date(`${previous}T00:00:00`);
  const currDate = new Date(`${today}T00:00:00`);
  const diffDays = Math.round((currDate.getTime() - prevDate.getTime()) / 86_400_000);
  return diffDays === 1;
}

type ProgressState = {
  visited: Record<string, true>;
  best: Record<string, QuizResult>;
  lastVisitedId: string | null;
  streakDays: number;
  lastStreakDate: string | null;
  dailyClaimedDate: string | null;
  bonusXp: number;
  markVisited: (id: string) => void;
  recordQuiz: (id: string, result: QuizResult) => void;
  claimDailyReward: (xp?: number) => boolean;
  reset: () => void;
};

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      visited: {},
      best: {},
      lastVisitedId: null,
      streakDays: 0,
      lastStreakDate: null,
      dailyClaimedDate: null,
      bonusXp: 0,

      markVisited: (id) => {
        const state = get();
        const today = localDateKey();
        const nextStreak =
          state.lastStreakDate === today
            ? state.streakDays
            : isYesterday(state.lastStreakDate, today)
              ? state.streakDays + 1
              : 1;

        set({
          visited: state.visited[id] ? state.visited : { ...state.visited, [id]: true },
          lastVisitedId: id,
          streakDays: nextStreak,
          lastStreakDate: today,
        });
      },

      recordQuiz: (id, result) => {
        const state = get();
        const previous = state.best[id];
        const today = localDateKey();
        const nextStreak =
          state.lastStreakDate === today
            ? state.streakDays
            : isYesterday(state.lastStreakDate, today)
              ? state.streakDays + 1
              : 1;

        const improved = !previous || result.correct / result.total > previous.correct / previous.total;
        set({
          best: improved ? { ...state.best, [id]: result } : state.best,
          streakDays: nextStreak,
          lastStreakDate: today,
        });
      },

      claimDailyReward: (xp = 50) => {
        const state = get();
        const today = localDateKey();
        if (state.dailyClaimedDate === today) return false;
        const nextStreak =
          state.lastStreakDate === today
            ? Math.max(1, state.streakDays)
            : isYesterday(state.lastStreakDate, today)
              ? state.streakDays + 1
              : 1;
        set({
          dailyClaimedDate: today,
          lastStreakDate: today,
          streakDays: nextStreak,
          bonusXp: state.bonusXp + xp,
        });
        return true;
      },

      reset: () =>
        set({
          visited: {},
          best: {},
          lastVisitedId: null,
          streakDays: 0,
          lastStreakDate: null,
          dailyClaimedDate: null,
          bonusXp: 0,
        }),
    }),
    {
      name: 'cutaway.progress.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        visited: state.visited,
        best: state.best,
        lastVisitedId: state.lastVisitedId,
        streakDays: state.streakDays,
        lastStreakDate: state.lastStreakDate,
        dailyClaimedDate: state.dailyClaimedDate,
        bonusXp: state.bonusXp,
      }),
    },
  ),
);
