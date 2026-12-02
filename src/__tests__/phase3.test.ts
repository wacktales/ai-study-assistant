import { describe, expect, test } from "vitest";
import {
  computeRemainingSeconds,
  createInitialPomodoroState,
  formatSecondsMMSS,
  getNextSessionType,
  pauseTimer,
  resetTimer,
  startOrResumeTimer,
} from "@/lib/timer/pomodoro";
import {
  formatCountdownLabel,
  getDaysUntilDate,
  getTodayFocusMinutes,
  toLocalDateKey,
} from "@/lib/analytics/basic-stats";

const DEFAULT_TIMER_PREFS = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
};

describe("Phase 3 Pomodoro Engine and Productivity Helpers", () => {
  test("computes remaining seconds accurately using wall-clock timestamps (drift-free)", () => {
    const startMs = 1_700_000_000_000;
    const initial = createInitialPomodoroState(DEFAULT_TIMER_PREFS);
    expect(initial.remainingSeconds).toBe(1500);

    const running = startOrResumeTimer(initial, startMs);
    expect(running.status).toBe("running");

    // Simulate 10 minutes passing while browser tab was throttled/backgrounded
    const after10MinMs = startMs + 600_000;
    expect(computeRemainingSeconds(running, after10MinMs)).toBe(900);

    const paused = pauseTimer(running, after10MinMs);
    expect(paused.status).toBe("paused");
    expect(paused.remainingSeconds).toBe(900);

    const reset = resetTimer(paused, DEFAULT_TIMER_PREFS);
    expect(reset.status).toBe("idle");
    expect(reset.remainingSeconds).toBe(1500);
    expect(formatSecondsMMSS(905)).toBe("15:05");
  });

  test("runs and resets exact durations for focus and both break types", () => {
    const prefs = {
      ...DEFAULT_TIMER_PREFS,
      focusDurationSeconds: 90,
      shortBreakDurationSeconds: 30,
      longBreakDurationSeconds: 61,
    };
    const focus = createInitialPomodoroState(prefs);
    const breakTimer = startOrResumeTimer(createInitialPomodoroState(prefs, "short_break"), 1000);

    expect(focus.remainingSeconds).toBe(90);
    expect(computeRemainingSeconds(breakTimer, 30_000)).toBe(1);
    expect(computeRemainingSeconds(breakTimer, 31_000)).toBe(0);
    expect(resetTimer(breakTimer, prefs).remainingSeconds).toBe(30);
    expect(createInitialPomodoroState(prefs, "long_break").remainingSeconds).toBe(61);
  });

  test("cycles short breaks and long breaks based on interval", () => {
    expect(getNextSessionType("focus", 0, 4)).toBe("short_break");
    expect(getNextSessionType("focus", 2, 4)).toBe("short_break");
    expect(getNextSessionType("focus", 3, 4)).toBe("long_break");
    expect(getNextSessionType("short_break", 1, 4)).toBe("focus");
    expect(getNextSessionType("long_break", 4, 4)).toBe("focus");
  });

  test("computes today focus minutes and exam countdown labels accurately", () => {
    const now = new Date(2026, 10, 26, 12, 0, 0);
    const todayKey = toLocalDateKey(now);

    const minutes = getTodayFocusMinutes(
      [
        {
          id: "s1",
          subjectId: null,
          taskId: null,
          sessionType: "focus",
          plannedDurationSeconds: 1500,
          actualDurationSeconds: 1500,
          startedAt: new Date(2026, 10, 26, 9, 0, 0).toISOString(),
          endedAt: new Date(2026, 10, 26, 9, 25, 0).toISOString(),
          completed: true,
          monitoringEnabled: false,
          monitoringSummary: null,
        },
        {
          id: "s2",
          subjectId: null,
          taskId: null,
          sessionType: "short_break",
          plannedDurationSeconds: 300,
          actualDurationSeconds: 300,
          startedAt: new Date(2026, 10, 26, 9, 25, 0).toISOString(),
          endedAt: new Date(2026, 10, 26, 9, 30, 0).toISOString(),
          completed: true,
          monitoringEnabled: false,
          monitoringSummary: null,
        },
      ],
      todayKey,
    );
    expect(minutes).toBe(25);

    expect(getDaysUntilDate("2026-11-26", now)).toBe(0);
    expect(getDaysUntilDate("2026-11-29", now)).toBe(3);
    expect(formatCountdownLabel(0)).toBe("Today");
    expect(formatCountdownLabel(1)).toBe("Tomorrow");
    expect(formatCountdownLabel(3)).toBe("In 3 days");
    expect(formatCountdownLabel(-2)).toBe("2d ago");
  });
});
