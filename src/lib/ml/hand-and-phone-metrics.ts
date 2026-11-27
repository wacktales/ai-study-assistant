import type { HandPhoneAnalysis } from "./types";
import type { Point2D } from "./face-and-eye-metrics";

export interface HandPhoneTrackerState {
  phoneDetectedSinceMs: number | null;
  /** Exponential moving average of phone confidence scores */
  phoneConfidenceEma: number;
  /** Consecutive frames with gaming posture heuristic active */
  gamingPostureStreak: number;
}

export function createHandPhoneTrackerState(): HandPhoneTrackerState {
  return { phoneDetectedSinceMs: null, phoneConfidenceEma: 0, gamingPostureStreak: 0 };
}

export interface ObjectDetectionBox {
  categoryName: string;
  score: number;
  /** Bounding box from MediaPipe detection result (normalized 0–1) */
  boundingBox?: { x: number; y: number; width: number; height: number };
}

/** EMA smoothing factor (0–1). Higher = more weight on recent frames. */
const EMA_ALPHA = 0.35;

/** Minimum corroborated confidence for landscape phone with hand present */
const LANDSCAPE_MIN_CONFIDENCE = 0.25;

/** Standard portrait phone confidence threshold */
const PORTRAIT_MIN_CONFIDENCE = 0.40;

/** Gaming posture can boost acceptance at this lower confidence */
const GAMING_POSTURE_BOOST_CONFIDENCE = 0.18;

/** Synthetic phone confidence injected when gaming posture is detected but
 *  the object detector found nothing. Kept low — temporal persistence (1.5s)
 *  prevents single-frame false positives. */
const GAMING_POSTURE_SYNTHETIC_CONFIDENCE = 0.22;

/**
 * Detects a "gaming posture": both hands close together at chest/belly level,
 * combined with head looking downward — a strong indicator of holding a phone
 * horizontally for gaming even when the object detector misses it.
 */
function detectGamingPosture(
  handsLandmarks: Point2D[][],
  headPose: { yawDeg: number; pitchDeg: number } | null | undefined,
  handDetectionEnabled: boolean,
): boolean {
  if (!handDetectionEnabled || handsLandmarks.length < 2) return false;

  // Need at least two hands detected
  const hand1 = handsLandmarks[0]!;
  const hand2 = handsLandmarks[1]!;
  const wrist1 = hand1[0];
  const wrist2 = hand2[0];
  if (!wrist1 || !wrist2) return false;

  // Both hands should be in the lower-to-mid frame (chest/belly area)
  // y > 0.35 means not right at the face; y < 0.85 means not off-screen
  const hand1InRange = wrist1.y > 0.35 && wrist1.y < 0.85;
  const hand2InRange = wrist2.y > 0.35 && wrist2.y < 0.85;
  if (!hand1InRange || !hand2InRange) return false;

  // Hands should be horizontally spread (gripping sides of a landscape phone)
  // but vertically close (same height)
  const horizontalSpread = Math.abs(wrist1.x - wrist2.x);
  const verticalDiff = Math.abs(wrist1.y - wrist2.y);

  // Expect hands ~15-50% of frame apart horizontally, within ~15% vertically
  const handsGripping =
    horizontalSpread >= 0.12 &&
    horizontalSpread <= 0.55 &&
    verticalDiff <= 0.15;
  if (!handsGripping) return false;

  // Head looking down is a strong corroborating signal (pitch > 10°)
  // but not strictly required — still return true if hands match well
  if (headPose && headPose.pitchDeg > 10) {
    return true;
  }

  // Without head pose data, require a tighter hand spread that more
  // precisely matches phone-holding
  return horizontalSpread >= 0.15 && horizontalSpread <= 0.45;
}

/**
 * Checks whether a bounding box overlaps with any detected hand region.
 * Returns true if the phone bounding box center is near a hand landmark cluster.
 */
function phoneOverlapsHand(
  box: { x: number; y: number; width: number; height: number },
  handsLandmarks: Point2D[][],
): boolean {
  if (handsLandmarks.length === 0) return false;

  const boxCenterX = box.x + box.width / 2;
  const boxCenterY = box.y + box.height / 2;

  for (const hand of handsLandmarks) {
    // Use the wrist (index 0) and middle finger tip (index 12) as rough hand region
    const wrist = hand[0];
    const middleTip = hand[12];
    if (!wrist || !middleTip) continue;

    const handCenterX = (wrist.x + middleTip.x) / 2;
    const handCenterY = (wrist.y + middleTip.y) / 2;

    // Check if phone box center is within ~25% of frame size from hand center
    const dx = Math.abs(boxCenterX - handCenterX);
    const dy = Math.abs(boxCenterY - handCenterY);
    if (dx < 0.25 && dy < 0.25) return true;
  }
  return false;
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
  headPose?: { yawDeg: number; pitchDeg: number } | null,
): { analysis: HandPhoneAnalysis; nextTracker: HandPhoneTrackerState } {
  const handsDetectedCount = options.handDetection ? handsLandmarks.length : 0;

  // Normalized y < 0.65 indicates hand raised into upper torso/face area (e.g., holding phone or resting chin)
  const handNearFaceOrUpperFrame =
    options.handDetection &&
    handsLandmarks.some((hand) => hand.some((pt) => pt.y < 0.65));

  // --- Gaming posture heuristic ---
  // Both hands detected + hands close together horizontally + looking down
  // strongly suggests holding a phone in landscape orientation for gaming
  const gamingPosture = detectGamingPosture(handsLandmarks, headPose, options.handDetection);

  // --- Improved phone detection with orientation-aware thresholds ---
  let bestPhoneScore = 0;
  let phoneSeenNow = false;

  if (options.phoneDetection) {
    for (const det of objectDetections) {
      if (det.categoryName.toLowerCase() !== "cell phone") continue;

      let accepted = false;
      const score = det.score;

      if (det.boundingBox) {
        const isLandscape = det.boundingBox.width > det.boundingBox.height;

        if (isLandscape) {
          // Landscape phone: lower threshold, but require hand corroboration
          const handNearPhone = phoneOverlapsHand(det.boundingBox, handsLandmarks);
          if (score >= LANDSCAPE_MIN_CONFIDENCE && handNearPhone) {
            accepted = true;
          } else if (score >= PORTRAIT_MIN_CONFIDENCE) {
            // High-confidence landscape detection accepted even without hand
            accepted = true;
          }
          // Gaming posture boost: if posture detected, accept at even lower threshold
          if (!accepted && gamingPosture && score >= GAMING_POSTURE_BOOST_CONFIDENCE) {
            accepted = true;
          }
        } else {
          // Portrait phone: standard threshold
          accepted = score >= PORTRAIT_MIN_CONFIDENCE;
        }

        // Boost: hand overlap increases reliability
        if (!accepted && score >= 0.30 && phoneOverlapsHand(det.boundingBox, handsLandmarks)) {
          accepted = true;
        }
      } else {
        // No bounding box info (fallback): use standard threshold
        accepted = score >= PORTRAIT_MIN_CONFIDENCE;
      }

      if (accepted && score > bestPhoneScore) {
        bestPhoneScore = score;
        phoneSeenNow = true;
      }
    }

    // Gaming posture can synthesize a phone signal even without an explicit
    // object detection (the model often misses landscape phones). The synthetic
    // confidence is low to avoid false alarms — it only matters after temporal
    // persistence kicks in (1.5s).
    if (!phoneSeenNow && gamingPosture) {
      bestPhoneScore = GAMING_POSTURE_SYNTHETIC_CONFIDENCE;
      phoneSeenNow = true;
    }
  }

  // Track gaming posture streak for temporal reinforcement
  const gamingPostureStreak = gamingPosture
    ? tracker.gamingPostureStreak + 1
    : 0;

  // --- Exponential Moving Average for temporal smoothing ---
  const rawConfidence = phoneSeenNow ? bestPhoneScore : 0;
  const phoneConfidenceEma =
    options.phoneDetection
      ? EMA_ALPHA * rawConfidence + (1 - EMA_ALPHA) * tracker.phoneConfidenceEma
      : 0;

  // Phone is "seen" if EMA is above a reasonable threshold
  const emaSeen = phoneConfidenceEma >= 0.15;

  const phoneDetectedSinceMs = emaSeen
    ? (tracker.phoneDetectedSinceMs ?? nowMs)
    : null;
  const phoneDetectedMs =
    phoneDetectedSinceMs !== null ? nowMs - phoneDetectedSinceMs : 0;

  // Temporal persistence (>= 1.5s) prevents single-frame misclassifications
  const phoneDetectedPossible = options.phoneDetection && phoneDetectedMs >= 1500;

  const phoneConfidence = Number(
    Math.max(phoneSeenNow ? bestPhoneScore : 0, phoneConfidenceEma).toFixed(2),
  );

  return {
    analysis: {
      handsDetectedCount,
      handNearFaceOrUpperFrame,
      phoneConfidence,
      phoneDetectedMs,
      phoneDetectedPossible,
      gamingPostureDetected: gamingPosture && gamingPostureStreak >= 3,
    },
    nextTracker: {
      phoneDetectedSinceMs,
      phoneConfidenceEma,
      gamingPostureStreak,
    },
  };
}
