import type { HandPhoneAnalysis } from "./types";
import type { Point2D } from "./face-and-eye-metrics";

export interface HandPhoneTrackerState {
  phoneDetectedSinceMs: number | null;
}

export function createHandPhoneTrackerState(): HandPhoneTrackerState {
  return { phoneDetectedSinceMs: null };
}

export interface ObjectDetectionBox {
  categoryName: string;
  score: number;
}

export function analyzeHandsAndPhone(
  handsLandmarks: Point2D[][],
  objectDetections: ObjectDetectionBox[],
  tracker: HandPhoneTrackerState,
  nowMs: number,
  options: {
    handDetection: boolean;
    phoneDetection: boolean;
  },
): { analysis: HandPhoneAnalysis; nextTracker: HandPhoneTrackerState } {
  const handsDetectedCount = options.handDetection ? handsLandmarks.length : 0;

  // Normalized y < 0.65 indicates hand raised into upper torso/face area (e.g., holding phone or resting chin)
  const handNearFaceOrUpperFrame =
    options.handDetection &&
    handsLandmarks.some((hand) => hand.some((pt) => pt.y < 0.65));

  const phoneHits = options.phoneDetection
    ? objectDetections.filter(
        (d) =>
          d.categoryName.toLowerCase() === "cell phone" && d.score >= 0.45,
      )
    : [];

  const phoneConfidence =
    phoneHits.length > 0
      ? Number(Math.max(...phoneHits.map((p) => p.score)).toFixed(2))
      : 0;

  const phoneSeenNow = phoneHits.length > 0;
  const phoneDetectedSinceMs = phoneSeenNow
    ? (tracker.phoneDetectedSinceMs ?? nowMs)
    : null;
  const phoneDetectedMs =
    phoneDetectedSinceMs !== null ? nowMs - phoneDetectedSinceMs : 0;

  // Temporal persistence (>= 1.5s) prevents single-frame misclassifications
  const phoneDetectedPossible = options.phoneDetection && phoneDetectedMs >= 1500;

  return {
    analysis: {
      handsDetectedCount,
      handNearFaceOrUpperFrame,
      phoneConfidence,
      phoneDetectedMs,
      phoneDetectedPossible,
    },
    nextTracker: {
      phoneDetectedSinceMs,
    },
  };
}
