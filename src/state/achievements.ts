/**
 * Offline achievements, explorer XP/rank, and deterministic Daily Discovery.
 * Pure, deterministic, zero randomness or gambling/gacha mechanics.
 */

import type { Locale, TranslationKey } from '@/i18n/strings';
import type { QuizResult } from './progress';

export type AchievementDef = {
  id: string;
  icon: string;
  xp: number;
  title: Record<Locale, string>;
  description: Record<Locale, string>;
  progress: (ctx: AchievementContext) => { current: number; target: number };
};

export type AchievementContext = {
  visitedCount: number;
  totalObjects: number;
  quizzedCount: number;
  perfectQuizCount: number;
  savedCount: number;
  streakDays: number;
  visitedIds: Record<string, true>;
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_cutaway',
    icon: 'cube-outline',
    xp: 40,
    title: { en: 'First Disassembly', id: 'Pembongkaran Pertama' },
    description: {
      en: 'Open and inspect your first 3D object.',
      id: 'Buka dan pelajari objek 3D pertama Anda.',
    },
    progress: (c) => ({ current: Math.min(c.visitedCount, 1), target: 1 }),
  },
  {
    id: 'explorer_5',
    icon: 'compass-outline',
    xp: 80,
    title: { en: 'Curious Mind', id: 'Penjelajah Tekun' },
    description: {
      en: 'Explore 5 different 3D objects in the library.',
      id: 'Jelajahi 5 objek 3D berbeda di pustaka.',
    },
    progress: (c) => ({ current: Math.min(c.visitedCount, 5), target: 5 }),
  },
  {
    id: 'explorer_15',
    icon: 'layers-outline',
    xp: 150,
    title: { en: 'Workshop Regular', id: 'Ahli Bengkel' },
    description: {
      en: 'Inspect 15 unique objects inside and out.',
      id: 'Pelajari 15 objek unik hingga ke bagian dalamnya.',
    },
    progress: (c) => ({ current: Math.min(c.visitedCount, 15), target: 15 }),
  },
  {
    id: 'catalog_master',
    icon: 'globe-outline',
    xp: 400,
    title: { en: 'Complete Encyclopedia', id: 'Ensiklopedia Lengkap' },
    description: {
      en: 'Inspect every single object in Cutaway.',
      id: 'Jelajahi seluruh objek yang tersedia di Cutaway.',
    },
    progress: (c) => ({ current: Math.min(c.visitedCount, c.totalObjects), target: c.totalObjects }),
  },
  {
    id: 'first_quiz',
    icon: 'school-outline',
    xp: 50,
    title: { en: 'Knowledge Check', id: 'Uji Pemahaman' },
    description: {
      en: 'Finish your first interactive 3D quiz.',
      id: 'Selesaikan kuis 3D interaktif pertama Anda.',
    },
    progress: (c) => ({ current: Math.min(c.quizzedCount, 1), target: 1 }),
  },
  {
    id: 'perfect_quiz',
    icon: 'ribbon-outline',
    xp: 100,
    title: { en: 'Precision Score', id: 'Nilai Sempurna' },
    description: {
      en: 'Achieve 100% accuracy on any object quiz.',
      id: 'Raih akurasi 100% pada kuis objek mana pun.',
    },
    progress: (c) => ({ current: Math.min(c.perfectQuizCount, 1), target: 1 }),
  },
  {
    id: 'quiz_ace',
    icon: 'trophy-outline',
    xp: 250,
    title: { en: 'Master Examiner', id: 'Juara Kuis 3D' },
    description: {
      en: 'Earn a perfect score on 5 different quizzes.',
      id: 'Raih nilai sempurna pada 5 kuis berbeda.',
    },
    progress: (c) => ({ current: Math.min(c.perfectQuizCount, 5), target: 5 }),
  },
  {
    id: 'collector',
    icon: 'bookmark-outline',
    xp: 60,
    title: { en: 'Parts Collector', id: 'Kolektor Komponen' },
    description: {
      en: 'Bookmark 5 interesting parts for later comparison.',
      id: 'Simpan 5 komponen menarik untuk dipelajari kembali.',
    },
    progress: (c) => ({ current: Math.min(c.savedCount, 5), target: 5 }),
  },
  {
    id: 'streak_3',
    icon: 'flame-outline',
    xp: 120,
    title: { en: 'Consistent Learner', id: 'Belajar Konsisten' },
    description: {
      en: 'Maintain a 3-day offline study streak.',
      id: 'Pertahankan kebiasaan belajar 3 hari berturut-turut.',
    },
    progress: (c) => ({ current: Math.min(c.streakDays, 3), target: 3 }),
  },
  {
    id: 'locomotive_chief',
    icon: 'train-outline',
    xp: 100,
    title: { en: 'Steam Engineer', id: 'Insinyur Lokomotif' },
    description: {
      en: 'Inspect the 37-part 4-6-2 Steam Locomotive.',
      id: 'Pelajari Lokomotif Uap 4-6-2 dengan 37 komponennya.',
    },
    progress: (c) => ({ current: c.visitedIds['steam-locomotive'] ? 1 : 0, target: 1 }),
  },
];

export function evaluateAchievements(ctx: AchievementContext) {
  return ACHIEVEMENTS.map((def) => {
    const { current, target } = def.progress(ctx);
    return {
      def,
      current,
      target,
      unlocked: current >= target,
    };
  });
}

export function computeExplorerXp(
  visited: Record<string, true>,
  best: Record<string, QuizResult>,
  bonusXp: number,
  unlockedAchievementXp: number,
): number {
  const visitXp = Object.keys(visited).length * 20;
  const quizXp = Object.values(best).reduce((sum, r) => sum + r.correct * 10, 0);
  return visitXp + quizXp + bonusXp + unlockedAchievementXp;
}

export function getExplorerRankKey(xp: number): TranslationKey {
  if (xp >= 1200) return 'rank.master';
  if (xp >= 600) return 'rank.engineer';
  if (xp >= 200) return 'rank.technician';
  return 'rank.apprentice';
}

/** Deterministic daily featured object based on local calendar day (100% offline). */
export function getDailyObjectId(objectIds: string[], date = new Date()): string {
  if (!objectIds.length) return '';
  const dayNumber = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
  return objectIds[dayNumber % objectIds.length];
}
