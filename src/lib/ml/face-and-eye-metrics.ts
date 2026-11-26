import type { FaceEyeAnalysis } from "./types";

export interface Point2D {
  x: number;
  y: number;
}

export interface BlendshapeCategory {
  categoryName: string;
  score: number;
}

export interface FaceEyeTrackerState {
  wasBlinkActive: boolean;
  totalBlinks: number;
  eyesClosedSinceMs: number | null;
  lookingAwaySinceMs: number | null;
  recentBlinkTimestamps: number[];
}

export function createFaceEyeTrackerState(): FaceEyeTrackerState {
  return {
    wasBlinkActive: false,
    totalBlinks: 0,
    eyesClosedSinceMs: null,
    lookingAwaySinceMs: null,
    recentBlinkTimestamps: [],
  };
}

// Standard MediaPipe 468/478 FaceMesh 6-point indices for Eye Aspect Ratio (EAR)
const LEFT_EYE_INDICES = [33, 160, 158, 133, 153, 144] as const;
const RIGHT_EYE_INDICES = [362, 385, 387, 263, 373, 380] as const;

function distance2D(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Computes Eye Aspect Ratio (EAR) from 6 eye contour landmarks. */
export function computeEyeAspectRatio(
  landmarks: Point2D[],
  indices: readonly [number, number, number, number, number, number],
): number {
  const p1 = landmarks[indices[0]];
  const p2 = landmarks[indices[1]];
  const p3 = landmarks[indices[2]];
  const p4 = landmarks[indices[3]];
  const p5 = landmarks[indices[4]];
  const p6 = landmarks[indices[5]];
  if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0;

  const vertical1 = distance2D(p2, p6);
  const vertical2 = distance2D(p3, p5);
  const horizontal = distance2D(p1, p4);
  if (horizontal <= 1e-6) return 0;
  return (vertical1 + vertical2) / (2 * horizontal);
}

/** Extracts head pose Euler angles (degrees) from MediaPipe's column-major 4x4 transformation matrix. */
export function extractHeadPoseFromMatrix(matrixData: number[]): {
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
} | null {
  if (matrixData.length < 16) return null;

  // MediaPipe facialTransformationMatrixes are column-major 4x4 matrices.
  const r00 = matrixData[0] ?? 1;
  const r10 = matrixData[1] ?? 0;
  const r20 = matrixData[2] ?? 0;
  const r21 = matrixData[6] ?? 0;
  const r22 = matrixData[10] ?? 1;

  const sy = Math.hypot(r00, r10);
  const singular = sy < 1e-6;

  let pitchRad: number;
  let yawRad: number;
  let rollRad: number;

  if (!singular) {
    pitchRad = Math.atan2(r21, r22);
    yawRad = Math.atan2(-r20, sy);
    rollRad = Math.atan2(r10, r00);
  } else {
    pitchRad = Math.atan2(-(matrixData[9] ?? 0), matrixData[5] ?? 1);
    yawRad = Math.atan2(-r20, sy);
    rollRad = 0;
  }

  const toDeg = 180 / Math.PI;
  return {
    yawDeg: Math.round(yawRad * toDeg),
    pitchDeg: Math.round(pitchRad * toDeg),
    rollDeg: Math.round(rollRad * toDeg),
  };
}

export interface FaceLandmarkerInput {
  landmarks: Point2D[];
  blendshapes?: BlendshapeCategory[];
  transformationMatrix?: number[];
}

export function analyzeFaceAndEyes(
  input: FaceLandmarkerInput | null,
  tracker: FaceEyeTrackerState,
  nowMs: number,
  options: {
    eyeTracking: boolean;
    blinkDetection: boolean;
    headPose: boolean;
    drowsinessIndicator: boolean;
  },
): { analysis: FaceEyeAnalysis; nextTracker: FaceEyeTrackerState } {
  if (!input || input.landmarks.length === 0) {
    return {
      analysis: {
        faceDetected: false,
        landmarkCount: 0,
        eyeLandmarksDetected: false,
        leftBlinkScore: 0,
        rightBlinkScore: 0,
        averageEar: 0,
        eyesClosed: false,
        blinkDetectedThisFrame: false,
        totalBlinks: tracker.totalBlinks,
        prolongedEyeClosureMs: 0,
        prolongedEyeClosureDetected: false,
        headPose: null,
        lookingAwayMs: 0,
        lookingAwayPossible: false,
        drowsinessPossible: false,
        lightingConfidence: "low",
      },
      nextTracker: {
        ...tracker,
        wasBlinkActive: false,
        eyesClosedSinceMs: null,
        lookingAwaySinceMs: null,
      },
    };
  }

  const landmarkCount = input.landmarks.length;
  const leftEar = computeEyeAspectRatio(input.landmarks, LEFT_EYE_INDICES);
  const rightEar = computeEyeAspectRatio(input.landmarks, RIGHT_EYE_INDICES);
  const averageEar = Number(((leftEar + rightEar) / 2).toFixed(3));
  const eyeLandmarksDetected = leftEar > 0 && rightEar > 0;

  const leftBlinkScore =
    input.blendshapes?.find((b) => b.categoryName === "eyeBlinkLeft")?.score ??
    0;
  const rightBlinkScore =
    input.blendshapes?.find((b) => b.categoryName === "eyeBlinkRight")?.score ??
    0;

  // Combine blendshape blink signal with EAR geometric fallback
  const blendshapeClosed =
    leftBlinkScore >= 0.55 && rightBlinkScore >= 0.55;
  const earClosed = eyeLandmarksDetected && averageEar < 0.19;
  const eyesClosed =
    options.eyeTracking && (blendshapeClosed || earClosed);

  let totalBlinks = tracker.totalBlinks;
  let blinkDetectedThisFrame = false;
  const recentBlinkTimestamps = tracker.recentBlinkTimestamps.filter(
    (t) => nowMs - t <= 60_000,
  );

  if (options.blinkDetection && eyesClosed && !tracker.wasBlinkActive) {
    totalBlinks += 1;
    blinkDetectedThisFrame = true;
    recentBlinkTimestamps.push(nowMs);
  }

  const eyesClosedSinceMs = eyesClosed
    ? (tracker.eyesClosedSinceMs ?? nowMs)
    : null;
  const prolongedEyeClosureMs =
    eyesClosedSinceMs !== null ? nowMs - eyesClosedSinceMs : 0;
  const prolongedEyeClosureDetected =
    options.eyeTracking && prolongedEyeClosureMs >= 1800;

  const headPose =
    options.headPose && input.transformationMatrix
      ? extractHeadPoseFromMatrix(input.transformationMatrix)
      : null;

  const poseOutOfRange =
    headPose !== null &&
    (Math.abs(headPose.yawDeg) > 25 || Math.abs(headPose.pitchDeg) > 24);

  const lookingAwaySinceMs = poseOutOfRange
    ? (tracker.lookingAwaySinceMs ?? nowMs)
    : null;
  const lookingAwayMs =
    lookingAwaySinceMs !== null ? nowMs - lookingAwaySinceMs : 0;
  const lookingAwayPossible = options.headPose && lookingAwayMs >= 2500;

  const headDrooping = headPose !== null && headPose.pitchDeg > 18;
  const drowsinessPossible =
    options.drowsinessIndicator &&
    (prolongedEyeClosureDetected ||
      (eyesClosedSinceMs !== null &&
        nowMs - eyesClosedSinceMs >= 1100 &&
        headDrooping) ||
      recentBlinkTimestamps.length >= 28);

  return {
    analysis: {
      faceDetected: true,
      landmarkCount,
      eyeLandmarksDetected,
      leftBlinkScore: Number(leftBlinkScore.toFixed(2)),
      rightBlinkScore: Number(rightBlinkScore.toFixed(2)),
      averageEar,
      eyesClosed,
      blinkDetectedThisFrame,
      totalBlinks,
      prolongedEyeClosureMs,
      prolongedEyeClosureDetected,
      headPose,
      lookingAwayMs,
      lookingAwayPossible,
      drowsinessPossible,
      lightingConfidence: landmarkCount >= 468 ? "good" : "low",
    },
    nextTracker: {
      wasBlinkActive: eyesClosed,
      totalBlinks,
      eyesClosedSinceMs,
      lookingAwaySinceMs,
      recentBlinkTimestamps,
    },
  };
}
