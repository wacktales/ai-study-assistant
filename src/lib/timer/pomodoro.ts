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

export function getDurationForSessionType(
  sessionType: SessionType,
  prefs: Pick<
    UserPreferences,
    "focusMinutes" | "shortBreakMinutes" | "longBreakMinutes"
  >,
): number {
  switch (sessionType) {
    case "focus":
      return prefs.focusMinutes * 60;
    case "short_break":
      return prefs.shortBreakMinutes * 60;
    case "long_break":
      return prefs.longBreakMinutes * 60;
  }
}

export function createInitialPomodoroState(
  prefs: Pick<
    UserPreferences,
    "focusMinutes" | "shortBreakMinutes" | "longBreakMinutes"
  >,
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
  prefs: Pick<
    UserPreferences,
    "focusMinutes" | "shortBreakMinutes" | "longBreakMinutes"
  >,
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

/** Allowed session lengths in minutes (kept in sync with the Settings page). */
export const SESSION_MINUTE_LIMITS: Record<
  SessionType,
  { min: number; max: number }
> = {
  focus: { min: 1, max: 180 },
  short_break: { min: 1, max: 60 },
  long_break: { min: 1, max: 90 },
};

/** Which preference field stores the length of each session type. */
export const SESSION_PREFERENCE_KEY: Record<
  SessionType,
  "focusMinutes" | "shortBreakMinutes" | "longBreakMinutes"
> = {
  focus: "focusMinutes",
  short_break: "shortBreakMinutes",
  long_break: "longBreakMinutes",
};

/**
 * Parses what a user typed into the timer textbox into whole minutes.
 * Accepts "45", "45m", "45 min", "45:00" and "1:30:00" (h:mm:ss).
 * Seconds are rounded to the nearest minute. Returns null if unreadable or zero.
 */
export function parseDurationInputToMinutes(input: string): number | null {
  const text = input.trim().toLowerCase().replace(/\s*(minutes?|mins?|m)$/, "");
  if (!text) return null;

  let totalSeconds: number;
  if (/^\d{1,3}$/.test(text)) {
    totalSeconds = Number(text) * 60;
  } else {
    const parts = text.split(":");
    if (parts.length < 2 || parts.length > 3) return null;
    if (!parts.every((p) => /^\d{1,3}$/.test(p))) return null;
    const nums = parts.map(Number);
    const [h, m, s] = nums.length === 3 ? nums : [0, nums[0], nums[1]];
    if (s >= 60 || (nums.length === 3 && m >= 60)) return null;
    totalSeconds = h * 3600 + m * 60 + s;
  }

  const minutes = Math.round(totalSeconds / 60);
  return minutes > 0 ? minutes : null;
}

/** Clamps minutes into the allowed range for a session type. */
export function clampSessionMinutes(
  sessionType: SessionType,
  minutes: number,
): number {
  const { min, max } = SESSION_MINUTE_LIMITS[sessionType];
  return Math.min(max, Math.max(min, Math.round(minutes)));
}
