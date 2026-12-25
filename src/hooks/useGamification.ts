/** XP, stars, badges and quiz scores, all saved on the device. */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ACHIEVEMENT_BADGES, QUIZ_XP_REWARD, QuizScoreRecord } from '../data/GamificationData';
import { audioSynth } from '../engine/AudioSynth';
import { monetizationService } from '../utils/MonetizationService';
import { NativeBridge } from '../utils/NativeBridge';
import { KEYS, readJson, readText, writeJson, writeText } from '../workspace/storage';
import { t } from '../i18n';

const readStringList = (key: string): string[] => {
  const raw = readJson(key);
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
};

function readStars(): Record<string, number> {
  // Challenges finished before stars existed count as three stars.
  const stars: Record<string, number> = Object.fromEntries(readStringList(KEYS.challenges).map((id) => [id, 3]));
  const raw = readJson(KEYS.stars);
  if (raw && typeof raw === 'object') {
    for (const [id, value] of Object.entries(raw)) stars[id] = Math.max(1, Math.min(3, Math.round(Number(value) || 0)));
  }
  return stars;
}

function readQuizzes(): Record<string, QuizScoreRecord> {
  const raw = readJson(KEYS.quizzes);
  return raw && typeof raw === 'object' ? (raw as Record<string, QuizScoreRecord>) : {};
}

export function useGamification() {
  const [completedChallenges, setCompletedChallenges] = useState(() => new Set(readStringList(KEYS.challenges)));
  const [projectStars, setProjectStars] = useState(readStars);
  const [xpTotal, setXpTotal] = useState(() => {
    const raw = readText(KEYS.xp);
    return raw ? Math.max(0, Number(raw) || 0) : 50;
  });
  const [xpToast, setXpToast] = useState<{ id: number; text: string } | null>(null);
  const [unlockedBadges, setUnlockedBadges] = useState(() => readStringList(KEYS.badges));
  const [badgeToast, setBadgeToast] = useState<{ id: number; title: string; xpReward: number } | null>(null);
  const [completedQuizzes, setCompletedQuizzes] = useState(readQuizzes);

  const unlockedBadgesRef = useRef(unlockedBadges);
  const quizzesRef = useRef(completedQuizzes);
  const wireCountRef = useRef(Math.max(0, Number(readText(KEYS.customWires)) || 0));

  const awardXp = useCallback((amount: number, label: string) => {
    if (amount > 0) {
      setXpTotal((prev) => {
        writeText(KEYS.xp, String(prev + amount));
        return prev + amount;
      });
    }
    const id = Date.now();
    setXpToast({ id, text: amount > 0 ? `+${amount} XP · ${label}` : label });
    window.setTimeout(() => setXpToast((cur) => (cur?.id === id ? null : cur)), 2200);
  }, []);

  const unlockBadge = useCallback(
    (badgeId: string) => {
      const badge = ACHIEVEMENT_BADGES.find((b) => b.id === badgeId);
      if (!badge || unlockedBadgesRef.current.includes(badgeId)) return;
      const next = [...unlockedBadgesRef.current, badgeId];
      unlockedBadgesRef.current = next;
      setUnlockedBadges(next);
      writeJson(KEYS.badges, next);

      audioSynth.playGhostMatchChime();
      NativeBridge.hapticMedium();
      awardXp(badge.xpReward, t(badge.title));
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setBadgeToast({ id, title: badge.title, xpReward: badge.xpReward });
      window.setTimeout(() => setBadgeToast((cur) => (cur?.id === id ? null : cur)), 3600);
    },
    [awardXp]
  );

  const completeQuiz = useCallback(
    (projectId: string, score: number, total: number) => {
      const existing = quizzesRef.current[projectId];
      const shouldAwardXp = !existing?.xpAwarded && score > 0;
      const record: QuizScoreRecord = {
        bestScore: Math.max(existing?.bestScore ?? 0, score),
        total,
        xpAwarded: Boolean(existing?.xpAwarded || shouldAwardXp),
      };
      const next = { ...quizzesRef.current, [projectId]: record };
      quizzesRef.current = next;
      setCompletedQuizzes(next);
      writeJson(KEYS.quizzes, next);
      if (shouldAwardXp) awardXp(QUIZ_XP_REWARD, t('QUIZ COMPLETE!'));
      if (score >= total && total > 0) unlockBadge('quiz-whiz');
      monetizationService.showInterstitialIfReady().catch(() => {});
    },
    [awardXp, unlockBadge]
  );

  const completeChallenge = useCallback(
    (projectId: string, stars: number) => {
      awardXp(50, t('CHALLENGE COMPLETE!'));
      setCompletedChallenges((prev) => {
        const next = new Set(prev).add(projectId);
        writeJson(KEYS.challenges, [...next]);
        return next;
      });
      setProjectStars((prev) => {
        const next = { ...prev, [projectId]: Math.max(prev[projectId] ?? 0, stars) };
        writeJson(KEYS.stars, next);
        return next;
      });
    },
    [awardXp]
  );

  const recordHandMadeWire = useCallback(() => {
    wireCountRef.current += 1;
    writeText(KEYS.customWires, String(wireCountRef.current));
    if (wireCountRef.current >= 5) unlockBadge('wire-smith');
  }, [unlockBadge]);

  useEffect(() => {
    if (completedChallenges.size >= 5) unlockBadge('master-maker');
  }, [completedChallenges.size, unlockBadge]);

  return {
    completedChallenges, projectStars, xpTotal, xpToast, unlockedBadges, badgeToast, completedQuizzes,
    awardXp, unlockBadge, completeQuiz, completeChallenge, recordHandMadeWire,
  };
}
