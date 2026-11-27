import type { MonitoringSessionSummary, UserPreferences } from "@/types/study";
import type { AlarmLevel, AlarmContributors } from "./distraction-alarm";

export type MLFeatureFlags = UserPreferences["mlFeatureFlags"];

export type FocusIndicatorStatus =
  | "idle"
  | "initializing"
  | "focused_likely"
  | "looking_away_possible"
  | "drowsiness_possible"
  | "phone_present_possible"
  | "no_face_detected"
  | "low_confidence";

export interface FaceEyeAnalysis {
  faceDetected: boolean;
  landmarkCount: number;
  eyeLandmarksDetected: boolean;
  leftBlinkScore: number;
  rightBlinkScore: number;
  averageEar: number;
  eyesClosed: boolean;
  blinkDetectedThisFrame: boolean;
  totalBlinks: number;
  prolongedEyeClosureMs: number;
  prolongedEyeClosureDetected: boolean;
  headPose: {
    yawDeg: number;
    pitchDeg: number;
    rollDeg: number;
  } | null;
  lookingAwayMs: number;
  lookingAwayPossible: boolean;
  drowsinessPossible: boolean;
  lightingConfidence: "good" | "low";
}

export interface HandPhoneAnalysis {
  handsDetectedCount: number;
  handNearFaceOrUpperFrame: boolean;
  phoneConfidence: number;
  phoneDetectedMs: number;
  phoneDetectedPossible: boolean;
  /** True when both-hands-gripping + head-down gaming posture is sustained */
  gamingPostureDetected: boolean;
}

export interface MLTelemetrySnapshot {
  status: FocusIndicatorStatus;
  headline: string;
  guidance: string;
  delegateUsed: "GPU" | "CPU" | "none";
  fps: number;
  faceEye: FaceEyeAnalysis;
  handPhone: HandPhoneAnalysis;
  sessionSummary: MonitoringSessionSummary;
  alarmLevel: AlarmLevel;
  alarmContributors: AlarmContributors;
  error: string | null;
}

export const ML_CAPABILITY_DOCS = [
  {
    id: "face",
    title: "1. Face & 2–3. Facial / Eye Landmarks",
    model: "MediaPipe FaceLandmarker (478 3D landmarks)",
    limitation: "Low room light, strong backlighting, or severe angles reduce landmark stability.",
  },
  {
    id: "blink",
    title: "4–5. Blink & Prolonged Eye Closure",
    model: "FaceLandmarker eyeBlink blendshapes + Eye Aspect Ratio (EAR)",
    limitation: "Glasses glare or downward reading posture can resemble partial eye closure.",
  },
  {
    id: "pose",
    title: "6–7. Head Pose & Looking-Away Estimation",
    model: "FaceLandmarker 4x4 facialTransformationMatrixes (yaw/pitch/roll)",
    limitation: "Looking at a textbook, notebook, or second monitor triggers looking-away angles.",
  },
  {
    id: "drowsiness",
    title: "8. Possible Drowsiness Indicator",
    model: "Temporal fusion of prolonged eye closure + downward head pitch",
    limitation: "Presented strictly as a gentle wellness/break prompt, never a medical diagnosis.",
  },
  {
    id: "hand_phone",
    title: "9–10. Hand & Smartphone Detection",
    model: "MediaPipe HandLandmarker + EfficientDet-Lite0 ObjectDetector (cell phone)",
    limitation: "A detected phone might be used as a calculator, dictionary, or timer—never assumed off-task.",
  },
] as const;
