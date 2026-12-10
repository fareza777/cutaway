/**
 * The quiz.
 *
 * Two question shapes, deliberately: multiple choice tests recall, while
 * "tap the part that does X" tests spatial mastery on the 3D object.
 * Includes a 3D Hint (first free, extra via optional Rewarded Ad), tactile
 * non-musical feedback, missed-part review deep-link, and score sharing.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Dimensions, Platform, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';

import { getDoc, getModelAsset } from '@/content/registry';
import type { CutawayViewer } from '@/engine/CutawayViewer';
import type { Question } from '@/content/types';
import { useMonetization } from '@/state/monetization';
import { useProgress } from '@/state/progress';
import { tactileError, tactileSuccess } from '@/ui/feedback';
import { GhostButton, Label, PrimaryButton, Text, Touchable } from '@/ui/primitives';
import { Viewport } from '@/ui/Viewport';
import { IconButton } from '@/ui/explorer/TopBar';
import { useColors, useLocale, useReadableAccent, useT } from '@/state/settings';
import { alpha, radius, space } from '@/ui/theme';
import { showRewardedAd, showTransitionInterstitial } from '@/monetization/ads';
import { useRewardedReady } from '@/monetization/useRewardedReady';

type Feedback = { correct: boolean; message: string } | null;

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.cutaway.explorer';

export default function Quiz() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const recordQuiz = useProgress((state) => state.recordQuiz);
  const removeAds = useMonetization((state) => state.removeAds);
  const locale = useLocale();
  const t = useT();

  const doc = useMemo(() => (id ? getDoc(id, locale) : undefined), [id, locale]);
  const modelAsset = useMemo(() => (id ? getModelAsset(id) : undefined), [id]);

  const viewerRef = useRef<CutawayViewer | null>(null);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [freeHintsLeft, setFreeHintsLeft] = useState(1);
  const [hintUsed, setHintUsed] = useState(false);
  const [hintLayer, setHintLayer] = useState<number | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [hiddenChoices, setHiddenChoices] = useState<number[]>([]);
  const [missedParts, setMissedParts] = useState<string[]>([]);
  const rewardedReady = useRewardedReady();
  const leaving = useRef(false);

  const questions = doc?.quiz ?? [];
  const question: Question | undefined = questions[index];
  const accent = doc?.accent ?? colors.text;
  const accentText = useReadableAccent(accent);

  const onReady = useCallback(
    (viewer: CutawayViewer) => {
      viewerRef.current = viewer;
      if (!doc || modelAsset === undefined) return;
      viewer
        .setObject(doc, modelAsset)
        .then(() => {
          viewer.setQuizMode(true);
          viewer.setAutoRotate(false);
          const height = Dimensions.get('window').height;
          viewer.setObscuredBottom((250 + insets.bottom) / Math.max(height, 1));
          setLoading(false);
        })
        .catch((cause: unknown) => {
          setLoading(false);
          setLoadError(cause instanceof Error ? cause.message : 'Could not load this model.');
        });
    },
    [doc, insets.bottom, modelAsset],
  );

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.setHotspotsVisible(question?.type === 'identify');
    viewer.setLayerFocus(null);
    setHintLayer(null);
  }, [question]);

  const advance = useCallback(() => {
    setFeedback(null);
    setHintUsed(false);
    setHiddenChoices([]);
    setHintLayer(null);
    viewerRef.current?.setLayerFocus(null);
    if (index + 1 >= questions.length) {
      setFinished(true);
      return;
    }
    setIndex((current) => current + 1);
  }, [index, questions.length]);

  // Rewarded placement (opt-in): first hint per quiz is free (and always free
  // for Remove-Ads buyers); extra hints are earned by watching a short ad.
  const applyHint = useCallback(() => {
    if (!question) return;
    setHintUsed(true);
    if (question.type === 'identify') {
      const targetPart = doc?.parts.find((p) => p.id === question.partId);
      if (targetPart) {
        setHintLayer(targetPart.layer);
        viewerRef.current?.setLayerFocus(targetPart.layer);
      }
      viewerRef.current?.flash(question.partId, true);
      return;
    }
    const wrong = question.choices.map((_choice, position) => position).filter((position) => position !== question.answer);
    const removable = Math.min(2, Math.max(wrong.length - 1, 0));
    const shuffled = wrong.sort(() => Math.random() - 0.5);
    setHiddenChoices(shuffled.slice(0, removable));
  }, [doc, question]);

  const requestHint = useCallback(async () => {
    if (!question || feedback || hintBusy) return;
    if (hintUsed) {
      // Repeating an identify hint is free: the user already earned it.
      if (question.type === 'identify') viewerRef.current?.flash(question.partId, true);
      return;
    }
    if (freeHintsLeft > 0 || removeAds) {
      if (freeHintsLeft > 0) setFreeHintsLeft((count) => Math.max(0, count - 1));
      applyHint();
      return;
    }
    setHintBusy(true);
    try {
      if (await showRewardedAd()) applyHint();
    } finally {
      setHintBusy(false);
    }
  }, [applyHint, feedback, freeHintsLeft, hintBusy, hintUsed, question, removeAds]);

  const hintAvailable =
    !feedback && (removeAds || freeHintsLeft > 0 || hintUsed || (Platform.OS === 'android' && rewardedReady));

  const answerIdentify = useCallback(
    (partId: string | null) => {
      if (!doc || feedback || !question || question.type !== 'identify') return;
      const correct = partId === question.partId;
      if (correct) {
        setScore((current) => current + 1);
        tactileSuccess();
      } else {
        tactileError();
        setMissedParts((prev) => (prev.includes(question.partId) ? prev : [...prev, question.partId]));
      }
      if (partId) viewerRef.current?.flash(partId, correct);
      if (!correct) viewerRef.current?.flash(question.partId, true);

      const name = doc.parts.find((part) => part.id === question.partId)?.name ?? '';
      setFeedback({
        correct,
        message: correct ? t('quiz.correct') : `${t('quiz.notQuite')} ${name}.`,
      });
    },
    [doc, feedback, question, t],
  );

  const events = useMemo(
    () => ({ onLoading: setLoading, onAnswer: answerIdentify }),
    [answerIdentify],
  );

  const answerChoice = (choice: number) => {
    if (!question || question.type !== 'choice' || feedback) return;
    const correct = choice === question.answer;
    if (correct) {
      setScore((current) => current + 1);
      tactileSuccess();
    } else {
      tactileError();
    }
    setFeedback({ correct, message: question.explain ?? (correct ? t('quiz.correct') : t('quiz.notQuite')) });
  };

  useEffect(() => {
    if (finished && doc) recordQuiz(doc.id, { correct: score, total: questions.length });
  }, [finished, doc, recordQuiz, score, questions.length]);

  // Leaving a finished quiz is a natural transition. It shares the viewer's
  // transition counter and cooldown, so it is only occasionally an ad break.
  const leaveFinished = useCallback(async () => {
    if (leaving.current) return;
    leaving.current = true;
    await showTransitionInterstitial();
    router.back();
  }, [router]);

  const restart = () => {
    setIndex(0);
    setScore(0);
    setFeedback(null);
    setFinished(false);
    setFreeHintsLeft(1);
    setHintUsed(false);
    setHiddenChoices([]);
    setHintLayer(null);
    setMissedParts([]);
    viewerRef.current?.setLayerFocus(null);
    viewerRef.current?.setQuizMode(true);
  };

  const handleShareScore = useCallback(async () => {
    if (!doc) return;
    try {
      await Share.share({
        message: t('quiz.shareMessage', {
          score,
          total: questions.length,
          title: doc.title,
          link: PLAY_STORE_URL,
        }),
      });
    } catch {
      // Cancelled
    }
  }, [doc, questions.length, score, t]);

  if (!doc || !questions.length || loadError) {
    return (
      <View style={[styles.screen, styles.centre, { backgroundColor: colors.bg }]}>
        <Text variant="body" color={colors.textMuted} style={{ textAlign: 'center' }}>
          {loadError ?? t('quiz.none')}
        </Text>
        <GhostButton label={t('common.goBack')} onPress={() => router.back()} style={{ marginTop: space.lg }} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <Viewport events={events} onReady={onReady} interactive={!finished} active={!finished} />

      {loading ? (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator color={accent} />
          <Text variant="caption" color={colors.textFaint} style={{ marginTop: space.md }}>
            {t('explorer.loading', { name: doc.title.toLowerCase() })}
          </Text>
        </View>
      ) : null}

      <View style={[styles.header, { paddingTop: insets.top + space.sm }]} pointerEvents="box-none">
        <IconButton icon="close" onPress={() => router.back()} accent={accent} label={t('quiz.leave')} />
        <View style={styles.progress}>
          {questions.map((_question, position) => (
            <View
              key={position}
              style={[
                styles.pip,
                {
                  backgroundColor: position < index ? accent : position === index ? alpha(accent, 0.55) : colors.surfacePressed,
                },
              ]}
            />
          ))}
        </View>
        <View style={{ width: 38 }} />
      </View>

      {finished ? (
        <Results
          accent={accent}
          score={score}
          total={questions.length}
          missedParts={missedParts}
          onRetry={restart}
          onReviewMissed={() => {
            const first = missedParts[0];
            if (first) router.replace(`/object/${doc.id}?part=${first}`);
            else void leaveFinished();
          }}
          onShare={() => void handleShareScore()}
          onDone={() => void leaveFinished()}
          bottom={insets.bottom}
          t={t}
        />
      ) : (
        <View style={[styles.panel, { paddingBottom: insets.bottom + space.lg, backgroundColor: colors.scrim, borderColor: colors.hairline }]}>
          <View style={styles.questionTop}>
            <Label color={accentText}>
              {t('quiz.question', { index: index + 1, total: questions.length })}
            </Label>
            {hintAvailable ? (
              <Touchable
                onPress={() => void requestHint()}
                disabled={hintBusy || (hintUsed && question?.type === 'choice')}
                accessibilityRole="button"
                style={[
                  styles.hintChip,
                  {
                    backgroundColor: hintUsed ? alpha(accent, 0.16) : colors.surfaceHigh,
                    borderColor: hintUsed ? alpha(accent, 0.5) : colors.hairline,
                  },
                ]}
              >
                <Ionicons
                  name={hintUsed ? 'bulb' : freeHintsLeft > 0 || removeAds ? 'bulb-outline' : 'play-circle-outline'}
                  size={14}
                  color={accentText}
                />
                <Text variant="caption" color={accentText}>
                  {hintUsed
                    ? question?.type === 'identify' && hintLayer !== null
                      ? t('quiz.hintUsed', { n: hintLayer })
                      : t('quiz.hint')
                    : freeHintsLeft > 0 || removeAds
                      ? t('quiz.hint')
                      : t('quiz.hintWatchAd')}
                </Text>
              </Touchable>
            ) : null}
          </View>

          <Text variant="title" style={{ marginTop: space.sm }}>
            {question?.prompt}
          </Text>

          {question?.type === 'choice' ? (
            <View style={{ gap: space.sm, marginTop: space.lg }}>
              {question.choices.map((choice, position) => {
                if (hiddenChoices.includes(position)) return null;
                const isAnswer = position === question.answer;
                const highlight = feedback ? (isAnswer ? colors.correct : colors.hairline) : colors.hairline;
                return (
                  <Touchable
                    key={choice}
                    onPress={() => answerChoice(position)}
                    disabled={Boolean(feedback)}
                    accessibilityRole="button"
                    style={[
                      styles.choice,
                      {
                        borderColor: highlight,
                        backgroundColor: feedback && isAnswer ? alpha(colors.correct, 0.12) : colors.surface,
                      },
                    ]}
                  >
                    <Text variant="body" color={feedback && isAnswer ? colors.correct : colors.text}>
                      {choice}
                    </Text>
                  </Touchable>
                );
              })}
            </View>
          ) : (
            <Text variant="caption" color={colors.textFaint} style={{ marginTop: space.sm }}>
              {t('quiz.tapHint')}
            </Text>
          )}

          {hintUsed && !feedback ? (
            <Text variant="caption" color={colors.textFaint} style={{ marginTop: space.sm }}>
              {question?.type === 'identify' ? t('quiz.hintIdentify') : t('quiz.hintChoice')}
            </Text>
          ) : null}

          {feedback ? (
            <Animated.View
              entering={FadeInDown.duration(200)}
              exiting={FadeOut}
              style={[
                styles.feedback,
                {
                  borderColor: alpha(feedback.correct ? colors.correct : colors.wrong, 0.4),
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <Ionicons
                name={feedback.correct ? 'checkmark-circle' : 'close-circle'}
                size={18}
                color={feedback.correct ? colors.correct : colors.wrong}
              />
              <Text variant="caption" color={colors.textMuted} style={{ flex: 1 }}>
                {feedback.message}
              </Text>
            </Animated.View>
          ) : null}

          {feedback ? (
            <PrimaryButton
              label={index + 1 >= questions.length ? t('quiz.seeResult') : t('quiz.next')}
              accent={accent}
              onPress={advance}
              style={{ marginTop: space.md }}
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

function Results({
  accent,
  score,
  total,
  missedParts,
  onRetry,
  onReviewMissed,
  onShare,
  onDone,
  bottom,
  t,
}: {
  accent: string;
  score: number;
  total: number;
  missedParts: string[];
  onRetry: () => void;
  onReviewMissed: () => void;
  onShare: () => void;
  onDone: () => void;
  bottom: number;
  t: ReturnType<typeof useT>;
}) {
  const colors = useColors();
  const perfect = score === total;
  const accentText = useReadableAccent(accent);
  return (
    <Animated.View
      entering={FadeIn.duration(260)}
      style={[styles.results, { paddingBottom: bottom + space.xl, backgroundColor: colors.scrim }]}
    >
      <ScrollView contentContainerStyle={styles.resultsBody} showsVerticalScrollIndicator={false}>
        <Ionicons
          name={perfect ? 'trophy' : 'ribbon-outline'}
          size={44}
          color={perfect ? colors.correct : accentText}
        />
        <Text variant="display" style={{ marginTop: space.lg }}>
          {score} / {total}
        </Text>
        <Text variant="body" color={colors.textMuted} style={{ textAlign: 'center', marginTop: space.sm }}>
          {perfect ? t('quiz.perfect') : score >= total / 2 ? t('quiz.good') : t('quiz.poor')}
        </Text>

        {missedParts.length > 0 ? (
          <GhostButton
            label={`${t('quiz.reviewMistakes')} (${missedParts.length})`}
            accent={accent}
            onPress={onReviewMissed}
            style={{ marginTop: space.xl, alignSelf: 'stretch' }}
          />
        ) : null}

        <View style={styles.resultsActions}>
          <GhostButton label={t('quiz.tryAgain')} onPress={onRetry} style={{ flex: 1 }} />
          <PrimaryButton label={t('quiz.done')} accent={accent} onPress={onDone} style={{ flex: 1 }} />
        </View>

        <Touchable onPress={onShare} accessibilityRole="button" style={styles.shareLink}>
          <Ionicons name="share-social-outline" size={16} color={accentText} />
          <Text variant="caption" color={accentText}>
            {t('quiz.shareScore')}
          </Text>
        </Touchable>
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center', padding: space.xl },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 220,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  progress: { flex: 1, flexDirection: 'row', gap: 4 },
  pip: { flex: 1, height: 3, borderRadius: 2 },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: space.xl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  questionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  hintChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: space.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  choice: {
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.lg,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  results: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
  },
  resultsBody: { alignItems: 'center', padding: space.xxl, flexGrow: 1, justifyContent: 'center' },
  resultsActions: { flexDirection: 'row', gap: space.md, marginTop: space.lg, alignSelf: 'stretch' },
  shareLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: space.xl,
    padding: space.sm,
  },
});
