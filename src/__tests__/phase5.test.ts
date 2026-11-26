import { describe, expect, test } from "vitest";
import { createEmptyGuestWorkspace } from "@/lib/repository/guest-storage";
import {
  computeProgressMetrics,
  computeStreaks,
} from "@/lib/analytics/progress-metrics";

describe("Phase 5 Analytics and Achievements", () => {
  test("computes current and longest streaks accurately with gap handling", () => {
    const now = new Date(2026, 10, 26, 12, 0, 0);
    const dates = new Set([
      "2026-11-20",
      "2026-11-21",
      "2026-11-22",
      // gap on Nov 23
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
    ]);
    const streaks = computeStreaks(dates, now);
    expect(streaks.currentStreakDays).toBe(3);
    expect(streaks.longestStreakDays).toBe(3);

    const brokenCurrent = computeStreaks(new Set(["2026-11-20", "2026-11-21"]), now);
    expect(brokenCurrent.currentStreakDays).toBe(0);
    expect(brokenCurrent.longestStreakDays).toBe(2);
  });

  test("aggregates study time, subject breakdown, quiz average, and achievements from real data", () => {
    const now = new Date(2026, 10, 26, 12, 0, 0);
    const snapshot = createEmptyGuestWorkspace();
    snapshot.subjects = [
      { id: "bio", name: "Biology", code: "B1", color: "#10b981", createdAt: now.toISOString() },
      { id: "math", name: "Math", code: "M1", color: "#6366f1", createdAt: now.toISOString() },
    ];
    snapshot.studySessions = [
      {
        id: "s1",
        subjectId: "bio",
        taskId: null,
        sessionType: "focus",
        plannedDurationSeconds: 2400,
        actualDurationSeconds: 2400, // 40m
        startedAt: new Date(2026, 10, 26, 9, 0, 0).toISOString(),
        endedAt: new Date(2026, 10, 26, 9, 40, 0).toISOString(),
        completed: true,
        monitoringEnabled: false,
        monitoringSummary: null,
      },
      {
        id: "s2",
        subjectId: "math",
        taskId: null,
        sessionType: "focus",
        plannedDurationSeconds: 1200,
        actualDurationSeconds: 1200, // 20m
        startedAt: new Date(2026, 10, 25, 14, 0, 0).toISOString(),
        endedAt: new Date(2026, 10, 25, 14, 20, 0).toISOString(),
        completed: true,
        monitoringEnabled: false,
        monitoringSummary: null,
      },
    ];
    snapshot.quizAttempts = [
      {
        id: "a1",
        quizId: "q1",
        score: 9,
        totalQuestions: 10,
        answers: [],
        completedAt: now.toISOString(),
      },
    ];

    const metrics = computeProgressMetrics(snapshot, now);
    expect(metrics.totalFocusMinutes).toBe(60);
    expect(metrics.todayFocusMinutes).toBe(40);
    expect(metrics.weeklyFocusMinutes).toBe(60);
    expect(metrics.currentStreakDays).toBe(2);
    expect(metrics.subjectBreakdown[0]?.name).toBe("Biology");
    expect(metrics.subjectBreakdown[0]?.percentage).toBe(67);
    expect(metrics.quizAveragePercentage).toBe(90);

    const firstBlock = metrics.achievements.find((a) => a.id === "first-session");
    const oneHour = metrics.achievements.find((a) => a.id === "one-hour");
    const quizAce = metrics.achievements.find((a) => a.id === "quiz-ace");
    const streak3 = metrics.achievements.find((a) => a.id === "three-day-streak");

    expect(firstBlock?.unlocked).toBe(true);
    expect(oneHour?.unlocked).toBe(true);
    expect(quizAce?.unlocked).toBe(true);
    expect(streak3?.unlocked).toBe(false);
  });
});
