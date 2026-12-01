import { getTodayFocusMinutes, toLocalDateKey } from "./basic-stats";
import type { StudyWorkspaceSnapshot } from "@/lib/repository/types";

export interface DailyStudyPoint {
  dateKey: string;
  label: string;
  minutes: number;
}

export interface SubjectStudyStat {
  subjectId: string | null;
  name: string;
  color: string;
  minutes: number;
  percentage: number;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
}

export interface MaterialQuizStat {
  materialId: string;
  title: string;
  attemptsCount: number;
  averagePercentage: number | null;
}

export interface ProgressMetrics {
  totalFocusMinutes: number;
  todayFocusMinutes: number;
  weeklyFocusMinutes: number;
  dailyGoalMinutes: number;
  todayGoalPercentage: number;
  currentStreakDays: number;
  longestStreakDays: number;
  completedTasksCount: number;
  totalTasksCount: number;
  dailyChart: DailyStudyPoint[];
  subjectBreakdown: SubjectStudyStat[];
  quizAttemptsCount: number;
  quizAveragePercentage: number | null;
  quizBestPercentage: number | null;
  achievements: AchievementItem[];
  materialsCount: number;
  materialsStudiedCount: number;
  topicsStudiedCount: number;
  totalTopicsCount: number;
  materialQuizStats: MaterialQuizStat[];
  topicsNeedingRevision: string[];
}

function addDays(date: Date, deltaDays: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + deltaDays);
  return copy;
}

export function computeStreaks(
  studyDateKeys: Set<string>,
  now: Date = new Date(),
): { currentStreakDays: number; longestStreakDays: number } {
  if (studyDateKeys.size === 0) {
    return { currentStreakDays: 0, longestStreakDays: 0 };
  }

  // Current streak counts consecutive days ending today or yesterday
  const todayKey = toLocalDateKey(now);
  const yesterdayKey = toLocalDateKey(addDays(now, -1));

  let currentStreakDays = 0;
  let cursor: Date | null = null;
  if (studyDateKeys.has(todayKey)) {
    cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (studyDateKeys.has(yesterdayKey)) {
    cursor = addDays(now, -1);
  }

  while (cursor && studyDateKeys.has(toLocalDateKey(cursor))) {
    currentStreakDays += 1;
    cursor = addDays(cursor, -1);
  }

  // Longest streak across all recorded days
  const sortedDates = Array.from(studyDateKeys).sort();
  let longestStreakDays = 0;
  let running = 0;
  let prevDate: Date | null = null;

  for (const key of sortedDates) {
    const [y, m, d] = key.split("-").map(Number);
    if (!y || !m || !d) continue;
    const current = new Date(y, m - 1, d);
    if (prevDate) {
      const diffDays = Math.round(
        (current.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24),
      );
      running = diffDays === 1 ? running + 1 : 1;
    } else {
      running = 1;
    }
    if (running > longestStreakDays) longestStreakDays = running;
    prevDate = current;
  }

  return { currentStreakDays, longestStreakDays };
}

export function computeProgressMetrics(
  snapshot: StudyWorkspaceSnapshot,
  now: Date = new Date(),
): ProgressMetrics {
  const focusSessions = snapshot.studySessions.filter(
    (s) => s.sessionType === "focus" && s.actualDurationSeconds > 0,
  );

  const totalFocusSeconds = focusSessions.reduce(
    (sum, s) => sum + s.actualDurationSeconds,
    0,
  );
  const totalFocusMinutes = Math.round(totalFocusSeconds / 60);
  const todayKey = toLocalDateKey(now);
  const todayFocusMinutes = getTodayFocusMinutes(focusSessions, todayKey);

  // Build 7-day daily chart ending today
  const minutesByDay = new Map<string, number>();
  const studyDateKeys = new Set<string>();

  for (const session of focusSessions) {
    const key = toLocalDateKey(new Date(session.startedAt));
    studyDateKeys.add(key);
    minutesByDay.set(
      key,
      (minutesByDay.get(key) ?? 0) + session.actualDurationSeconds / 60,
    );
  }

  const dailyChart: DailyStudyPoint[] = [];
  let weeklyFocusMinutes = 0;
  for (let offset = -6; offset <= 0; offset++) {
    const day = addDays(now, offset);
    const dateKey = toLocalDateKey(day);
    const mins = Math.round(minutesByDay.get(dateKey) ?? 0);
    weeklyFocusMinutes += mins;
    dailyChart.push({
      dateKey,
      label: day.toLocaleDateString("en-US", { weekday: "short" }),
      minutes: mins,
    });
  }

  // Subject breakdown
  const secondsBySubject = new Map<string | null, number>();
  for (const session of focusSessions) {
    const key = session.subjectId ?? null;
    secondsBySubject.set(
      key,
      (secondsBySubject.get(key) ?? 0) + session.actualDurationSeconds,
    );
  }

  const subjectBreakdown: SubjectStudyStat[] = Array.from(
    secondsBySubject.entries(),
  )
    .map(([subjectId, seconds]) => {
      const subj = snapshot.subjects.find((s) => s.id === subjectId);
      const minutes = Math.round(seconds / 60);
      const percentage =
        totalFocusSeconds > 0
          ? Math.round((seconds / totalFocusSeconds) * 100)
          : 0;
      return {
        subjectId,
        name: subj?.name ?? "General Study",
        color: subj?.color ?? "#64748b",
        minutes,
        percentage,
      };
    })
    .sort((a, b) => b.minutes - a.minutes);

  const { currentStreakDays, longestStreakDays } = computeStreaks(
    studyDateKeys,
    now,
  );

  const dailyGoalMinutes = snapshot.preferences.dailyGoalMinutes;
  const todayGoalPercentage =
    dailyGoalMinutes > 0
      ? Math.min(100, Math.round((todayFocusMinutes / dailyGoalMinutes) * 100))
      : 0;

  const completedTasksCount = snapshot.tasks.filter((t) => t.completed).length;
  const totalTasksCount = snapshot.tasks.length;

  const attemptPercentages = snapshot.quizAttempts
    .filter((a) => a.totalQuestions > 0)
    .map((a) => Math.round((a.score / a.totalQuestions) * 100));

  const quizAttemptsCount = attemptPercentages.length;
  const quizAveragePercentage =
    quizAttemptsCount > 0
      ? Math.round(
          attemptPercentages.reduce((sum, pct) => sum + pct, 0) /
            quizAttemptsCount,
        )
      : null;
  const quizBestPercentage =
    quizAttemptsCount > 0 ? Math.max(...attemptPercentages) : null;

  const totalFlashcardReviews = snapshot.flashcards.reduce(
    (sum, f) => sum + f.timesReviewed,
    0,
  );

  const achievements: AchievementItem[] = [
    {
      id: "first-session",
      title: "First Focus Block",
      description: "Complete your first recorded focus session.",
      unlocked: focusSessions.length >= 1,
      progressText: `${Math.min(1, focusSessions.length)} / 1 session`,
    },
    {
      id: "one-hour",
      title: "Deep Work Hour",
      description: "Accumulate 60 minutes of recorded focus study.",
      unlocked: totalFocusMinutes >= 60,
      progressText: `${Math.min(60, totalFocusMinutes)} / 60 min`,
    },
    {
      id: "three-day-streak",
      title: "3-Day Momentum",
      description: "Study on 3 consecutive calendar days.",
      unlocked: longestStreakDays >= 3,
      progressText: `${Math.min(3, longestStreakDays)} / 3 days`,
    },
    {
      id: "task-finisher",
      title: "Task Finisher",
      description: "Complete 5 planned tasks or assignments.",
      unlocked: completedTasksCount >= 5,
      progressText: `${Math.min(5, completedTasksCount)} / 5 tasks`,
    },
    {
      id: "active-recall",
      title: "Active Recall Builder",
      description: "Review flashcards 10 times.",
      unlocked: totalFlashcardReviews >= 10,
      progressText: `${Math.min(10, totalFlashcardReviews)} / 10 reviews`,
    },
    {
      id: "quiz-ace",
      title: "Quiz Ace",
      description: "Score 90% or higher on a self-check quiz.",
      unlocked: (quizBestPercentage ?? 0) >= 90,
      progressText:
        quizBestPercentage !== null
          ? `Best: ${quizBestPercentage}%`
          : "No quiz attempts yet",
    },
  ];

  const materials = snapshot.studyMaterials ?? [];
  const sections = snapshot.studyMaterialSections ?? [];
  const topicsStudiedCount = sections.filter((s) => s.studied).length;
  const totalTopicsCount = sections.length;

  const studiedMaterialIds = new Set<string>(
    sections.filter((s) => s.studied).map((s) => s.materialId),
  );
  for (const mat of materials) {
    if (mat.lastStudiedAt) studiedMaterialIds.add(mat.id);
  }

  const materialQuizStats: MaterialQuizStat[] = materials.map((mat) => {
    const linkedQuizIds = new Set(
      snapshot.quizzes
        .filter((q) => q.sourceMaterialId === mat.id)
        .map((q) => q.id),
    );
    const linkedAttempts = snapshot.quizAttempts.filter(
      (a) => linkedQuizIds.has(a.quizId) && a.totalQuestions > 0,
    );
    const avg =
      linkedAttempts.length > 0
        ? Math.round(
            linkedAttempts.reduce(
              (sum, a) => sum + (a.score / a.totalQuestions) * 100,
              0,
            ) / linkedAttempts.length,
          )
        : null;
    return {
      materialId: mat.id,
      title: mat.title,
      attemptsCount: linkedAttempts.length,
      averagePercentage: avg,
    };
  });

  const lowRecallTopics = snapshot.flashcards
    .filter((f) => f.timesReviewed > 0 && f.correctCount / f.timesReviewed < 0.7)
    .map((f) => f.topic);
  const unstudiedExamTopics = sections
    .filter((s) => s.isExamRelevant && !s.studied)
    .map((s) => `${s.title} (${s.sourceRef})`);
  const topicsNeedingRevision = Array.from(
    new Set([...lowRecallTopics, ...unstudiedExamTopics]),
  ).slice(0, 6);

  return {
    totalFocusMinutes,
    todayFocusMinutes,
    weeklyFocusMinutes,
    dailyGoalMinutes,
    todayGoalPercentage,
    currentStreakDays,
    longestStreakDays,
    completedTasksCount,
    totalTasksCount,
    dailyChart,
    subjectBreakdown,
    quizAttemptsCount,
    quizAveragePercentage,
    quizBestPercentage,
    achievements,
    materialsCount: materials.length,
    materialsStudiedCount: studiedMaterialIds.size,
    topicsStudiedCount,
    totalTopicsCount,
    materialQuizStats,
    topicsNeedingRevision,
  };
}
