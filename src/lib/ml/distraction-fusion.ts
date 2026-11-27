import type { MonitoringSessionSummary } from "@/types/study";
import type {
  FaceEyeAnalysis,
  FocusIndicatorStatus,
  HandPhoneAnalysis,
} from "./types";

export interface CombinedFocusEvaluation {
  status: FocusIndicatorStatus;
  headline: string;
  guidance: string;
}

/**
 * Combines face, eye, head pose, drowsiness, hand, and phone indicators into
 * calm, tentative, non-judgmental status messaging.
 */
export function combineFocusIndicators(
  faceEye: FaceEyeAnalysis,
  handPhone: HandPhoneAnalysis,
): CombinedFocusEvaluation {
  if (handPhone.phoneDetectedPossible) {
    return {
      status: "phone_present_possible",
      headline: "Phone detected in frame",
      guidance:
        "If you're using it as a calculator or reference, carry on. Otherwise consider placing it aside until your break.",
    };
  }

  if (!faceEye.faceDetected) {
    return {
      status: "no_face_detected",
      headline: "No face currently in view",
      guidance:
        "You may be stepping away, reading offline, or outside camera view. Your timer keeps running normally.",
    };
  }

  if (faceEye.lightingConfidence === "low") {
    return {
      status: "low_confidence",
      headline: "Low detection confidence",
      guidance:
        "Room lighting or camera angle may be limiting accuracy. No distraction events are counted.",
    };
  }

  if (faceEye.drowsinessPossible) {
    return {
      status: "drowsiness_possible",
      headline: "Possible fatigue / eye closure",
      guidance:
        "Prolonged eye closure or head nodding detected. Consider stretching, blinking, or taking a short break.",
    };
  }

  if (faceEye.lookingAwayPossible) {
    return {
      status: "looking_away_possible",
      headline: "Looking away from screen",
      guidance:
        "Head angle suggests looking away (normal if reading physical notes or textbooks).",
    };
  }

  return {
    status: "focused_likely",
    headline: "Attentive posture detected",
    guidance: "Steady face and eye posture observed locally in browser.",
  };
}

export interface SummaryTracker {
  summary: MonitoringSessionSummary;
  lastStatus: FocusIndicatorStatus;
  lastTickMs: number | null;
}

export function createSummaryTracker(): SummaryTracker {
  return {
    summary: {
      activeMonitoringSeconds: 0,
      faceMissingEvents: 0,
      lookingAwayEvents: 0,
      prolongedEyeClosureEvents: 0,
      drowsinessIndicators: 0,
      phoneDetectedEvents: 0,
      combinedDistractionIndicators: 0,
      alertEvents: 0,
    },
    lastStatus: "idle",
    lastTickMs: null,
  };
}

export function updateMonitoringSummary(
  tracker: SummaryTracker,
  status: FocusIndicatorStatus,
  prolongedEyeClosureDetected: boolean,
  nowMs: number,
): SummaryTracker {
  const deltaSeconds =
    tracker.lastTickMs !== null
      ? Math.min(5, Math.max(0, (nowMs - tracker.lastTickMs) / 1000))
      : 0;

  const next: MonitoringSessionSummary = {
    ...tracker.summary,
    activeMonitoringSeconds: Number(
      (tracker.summary.activeMonitoringSeconds + deltaSeconds).toFixed(1),
    ),
  };

  // Increment event counters on transition into a state so sustained events count once
  if (status !== tracker.lastStatus) {
    if (status === "no_face_detected") next.faceMissingEvents += 1;
    if (status === "looking_away_possible") {
      next.lookingAwayEvents += 1;
      next.combinedDistractionIndicators += 1;
    }
    if (status === "drowsiness_possible") {
      next.drowsinessIndicators += 1;
      next.combinedDistractionIndicators += 1;
    }
    if (status === "phone_present_possible") {
      next.phoneDetectedEvents += 1;
      next.combinedDistractionIndicators += 1;
    }
  }

  if (prolongedEyeClosureDetected && tracker.lastStatus !== "drowsiness_possible") {
    next.prolongedEyeClosureEvents += 1;
  }

  return {
    summary: next,
    lastStatus: status,
    lastTickMs: nowMs,
  };
}
