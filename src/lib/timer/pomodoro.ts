import type { SessionType, UserPreferences } from "@/types/study";

export interface PomodoroState {
  sessionType: SessionType;
  status: "idle" | "running" | "paused";
  plannedDurationSeconds: number;
  remainingSeconds: number;
  startedAtMs: number | null;
  targetEndAtMs: number | null;
  completedFocusCount: number;
  subjectId: string | null;
  taskId: string | null;
}

type TimerDurations = Pick<
  UserPreferences,
  | "focusMinutes"
  | "shortBreakMinutes"
  | "longBreakMinutes"
  | "focusDurationSeconds"
  | "shortBreakDurationSeconds"
  | "longBreakDurationSeconds"
>;

export function getDurationForSessionType(
  sessionType: SessionType,
  prefs: TimerDurations,
): number {
  switch (sessionType) {
    case "focus":
      return prefs.focusDurationSeconds ?? prefs.focusMinutes * 60;
    case "short_break":
      return prefs.shortBreakDurationSeconds ?? prefs.shortBreakMinutes * 60;
    case "long_break":
      return prefs.longBreakDurationSeconds ?? prefs.longBreakMinutes * 60;
  }
}

export function createInitialPomodoroState(
  prefs: TimerDurations,
  sessionType: SessionType = "focus",
): PomodoroState {
  const duration = getDurationForSessionType(sessionType, prefs);
  return {
    sessionType,
    status: "idle",
    plannedDurationSeconds: duration,
    remainingSeconds: duration,
    startedAtMs: null,
    targetEndAtMs: null,
    completedFocusCount: 0,
    subjectId: null,
    taskId: null,
  };
}

/**
 * Computes remaining seconds from wall-clock timestamps so browser background-tab
 * throttling never causes Pomodoro timer drift.
 */
export function computeRemainingSeconds(
  state: PomodoroState,
  nowMs: number = Date.now(),
): number {
  if (state.status !== "running" || state.targetEndAtMs === null) {
    return state.remainingSeconds;
  }
  const diffSeconds = Math.ceil((state.targetEndAtMs - nowMs) / 1000);
  return Math.max(0, diffSeconds);
}

export function startOrResumeTimer(
  state: PomodoroState,
  nowMs: number = Date.now(),
): PomodoroState {
  if (state.status === "running") return state;
  const remaining = Math.max(1, state.remainingSeconds);
  return {
    ...state,
    status: "running",
    startedAtMs: state.startedAtMs ?? nowMs,
    targetEndAtMs: nowMs + remaining * 1000,
  };
}

export function pauseTimer(
  state: PomodoroState,
  nowMs: number = Date.now(),
): PomodoroState {
  if (state.status !== "running") return state;
  return {
    ...state,
    status: "paused",
    remainingSeconds: computeRemainingSeconds(state, nowMs),
    targetEndAtMs: null,
  };
}

export function resetTimer(
  state: PomodoroState,
  prefs: TimerDurations,
): PomodoroState {
  const duration = getDurationForSessionType(state.sessionType, prefs);
  return {
    ...state,
    status: "idle",
    plannedDurationSeconds: duration,
    remainingSeconds: duration,
    startedAtMs: null,
    targetEndAtMs: null,
  };
}

export function getNextSessionType(
  currentType: SessionType,
  completedFocusCount: number,
  longBreakInterval: number,
): SessionType {
  if (currentType === "focus") {
    const nextCount = completedFocusCount + 1;
    return nextCount % Math.max(2, longBreakInterval) === 0
      ? "long_break"
      : "short_break";
  }
  return "focus";
}

export function formatSecondsMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
