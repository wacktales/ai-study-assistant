import type { FocusIndicatorStatus } from "./types";
import type { DistractionAlarmSensitivity } from "@/types/study";

/** Alarm level escalation: none → warning → alarm */
export type AlarmLevel = "none" | "warning" | "alarm";

/** Tracks which signals contributed to the current alert */
export interface AlarmContributors {
  lookingAway: number;
  drowsiness: number;
  phone: number;
  eyeClosure: number;
  noFace: number;
}

interface ConfirmedDistractions {
  lookingAway: boolean;
  phone: boolean;
}

const EPISODE_REARM_MS = 1000;

/** Full state of the distraction alarm system */
export interface DistractionAlarmState {
  /** Current alarm escalation level */
  level: AlarmLevel;
  /** Timestamped distraction events within the sliding window */
  events: Array<{ timestampMs: number; weight: number; signal: string }>;
  /** Accumulated score within the current window */
  score: number;
  /** When the last audible alarm was played (for cooldown) */
  lastAlarmPlayedMs: number | null;
  lastConfirmedAt: Record<keyof ConfirmedDistractions, number | null>;
  /** Whether an alarm was triggered this tick (for one-shot actions) */
  alarmTriggeredThisTick: boolean;
  /** Whether level changed this tick */
  levelChangedThisTick: boolean;
  /** Previous alarm level (for detecting transitions) */
  previousLevel: AlarmLevel;
  /** Which signals contributed to the current score */
  contributors: AlarmContributors;
}

/** Thresholds per sensitivity level */
interface SensitivityConfig {
  windowMs: number;
  warningThreshold: number;
  alarmThreshold: number;
  cooldownMs: number;
}

const SENSITIVITY_CONFIGS: Record<DistractionAlarmSensitivity, SensitivityConfig> = {
  low: {
    windowMs: 90_000,       // 90s sliding window
    warningThreshold: 7,
    alarmThreshold: 12,
    cooldownMs: 45_000,     // 45s between alarms
  },
  medium: {
    windowMs: 60_000,       // 60s sliding window
    warningThreshold: 5,
    alarmThreshold: 8,
    cooldownMs: 30_000,     // 30s between alarms
  },
  high: {
    windowMs: 45_000,       // 45s sliding window
    warningThreshold: 3,
    alarmThreshold: 6,
    cooldownMs: 20_000,     // 20s between alarms
  },
};

/** Signal weights — how many distraction points each type contributes per tick */
const SIGNAL_WEIGHTS: Record<string, number> = {
  looking_away_possible: 1,
  drowsiness_possible: 2,
  phone_present_possible: 2,
  prolonged_eye_closure: 1,
  no_face_detected: 0.5,
};

export function createAlarmState(): DistractionAlarmState {
  return {
    level: "none",
    events: [],
    score: 0,
    lastAlarmPlayedMs: null,
    lastConfirmedAt: { lookingAway: null, phone: null },
    alarmTriggeredThisTick: false,
    levelChangedThisTick: false,
    previousLevel: "none",
    contributors: {
      lookingAway: 0,
      drowsiness: 0,
      phone: 0,
      eyeClosure: 0,
      noFace: 0,
    },
  };
}

/**
 * Updates the distraction alarm state each inference tick.
 * Accumulates weighted distraction signals within a sliding time window.
 * Returns a new alarm state (immutable update).
 */
export function updateAlarmState(
  prev: DistractionAlarmState,
  status: FocusIndicatorStatus,
  prolongedEyeClosure: boolean,
  nowMs: number,
  sensitivity: DistractionAlarmSensitivity,
  enabled: boolean,
  confirmed?: ConfirmedDistractions,
): DistractionAlarmState {
  if (!enabled) {
    return {
      ...createAlarmState(),
      lastAlarmPlayedMs: prev.lastAlarmPlayedMs,
    };
  }

  const config = SENSITIVITY_CONFIGS[sensitivity];

  const newEvents = [...prev.events];
  const lastConfirmedAt = { ...prev.lastConfirmedAt };
  const signals = new Set<string>([status]);
  let newEpisode = false;
  for (const [key, signal] of [
    ["lookingAway", "looking_away_possible"],
    ["phone", "phone_present_possible"],
  ] as const) {
    if (!confirmed?.[key]) continue;
    signals.add(signal);
    const lastSeen = lastConfirmedAt[key];
    if (lastSeen === null || nowMs - lastSeen >= EPISODE_REARM_MS) {
      newEpisode = true;
    }
    lastConfirmedAt[key] = nowMs;
  }

  let hasCurrentSignal = prolongedEyeClosure;
  for (const signal of signals) {
    const weight = SIGNAL_WEIGHTS[signal] ?? 0;
    if (weight <= 0) continue;
    hasCurrentSignal = true;
    newEvents.push({ timestampMs: nowMs, weight, signal });
  }

  // Add prolonged eye closure as a separate signal (can stack with drowsiness)
  if (prolongedEyeClosure && status !== "drowsiness_possible") {
    const closureWeight = SIGNAL_WEIGHTS.prolonged_eye_closure ?? 1;
    newEvents.push({
      timestampMs: nowMs,
      weight: closureWeight,
      signal: "prolonged_eye_closure",
    });
  }

  // Prune events outside the sliding window
  const windowStart = nowMs - config.windowMs;
  const activeEvents = newEvents.filter((e) => e.timestampMs >= windowStart);

  // Calculate score and contributors
  const contributors: AlarmContributors = {
    lookingAway: 0,
    drowsiness: 0,
    phone: 0,
    eyeClosure: 0,
    noFace: 0,
  };

  let score = 0;
  for (const event of activeEvents) {
    score += event.weight;
    switch (event.signal) {
      case "looking_away_possible":
        contributors.lookingAway += 1;
        break;
      case "drowsiness_possible":
        contributors.drowsiness += 1;
        break;
      case "phone_present_possible":
        contributors.phone += 1;
        break;
      case "prolonged_eye_closure":
        contributors.eyeClosure += 1;
        break;
      case "no_face_detected":
        contributors.noFace += 1;
        break;
    }
  }

  // Determine alarm level
  let level: AlarmLevel = "none";
  if (confirmed?.lookingAway || confirmed?.phone || score >= config.alarmThreshold) {
    level = "alarm";
  } else if (score >= config.warningThreshold) {
    level = "warning";
  }

  // Check cooldown for alarm triggering
  const cooldownExpired =
    prev.lastAlarmPlayedMs === null ||
    nowMs - prev.lastAlarmPlayedMs >= config.cooldownMs;

  const alarmTriggeredThisTick =
    level === "alarm" && (newEpisode || (cooldownExpired && hasCurrentSignal));

  const levelChangedThisTick = level !== prev.level;

  return {
    level,
    events: activeEvents,
    score,
    lastAlarmPlayedMs: alarmTriggeredThisTick ? nowMs : prev.lastAlarmPlayedMs,
    lastConfirmedAt,
    alarmTriggeredThisTick,
    levelChangedThisTick,
    previousLevel: prev.level,
    contributors,
  };
}

/** Returns a human-readable summary of which signals caused the alert */
export function formatContributors(contributors: AlarmContributors): string {
  const parts: string[] = [];
  if (contributors.lookingAway > 0) parts.push(`Looking away (${contributors.lookingAway}×)`);
  if (contributors.drowsiness > 0) parts.push(`Drowsiness (${contributors.drowsiness}×)`);
  if (contributors.phone > 0) parts.push(`Phone detected (${contributors.phone}×)`);
  if (contributors.eyeClosure > 0) parts.push(`Eye closure (${contributors.eyeClosure}×)`);
  if (contributors.noFace > 0) parts.push(`No face (${contributors.noFace}×)`);
  return parts.join(" + ") || "No signals";
}
