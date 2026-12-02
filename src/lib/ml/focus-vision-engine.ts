import {
  analyzeFaceAndEyes,
  createFaceEyeTrackerState,
} from "./face-and-eye-metrics";
import {
  analyzeHandsAndPhone,
  createHandPhoneTrackerState,
  type ObjectDetectionBox,
} from "./hand-and-phone-metrics";
import {
  combineFocusIndicators,
  createSummaryTracker,
  updateMonitoringSummary,
} from "./distraction-fusion";
import {
  createAlarmState,
  updateAlarmState,
  type DistractionAlarmState,
} from "./distraction-alarm";
import { loadVisionModels, type VisionModelsBundle } from "./vision-runtime";
import type { MLFeatureFlags, MLTelemetrySnapshot } from "./types";
import type { DistractionAlarmSensitivity } from "@/types/study";

export function createIdleTelemetrySnapshot(): MLTelemetrySnapshot {
  return {
    status: "idle",
    headline: "Monitoring off",
    guidance: "Enable your webcam in Focus Room to view local focus indicators.",
    delegateUsed: "none",
    fps: 0,
    faceEye: {
      faceDetected: false,
      landmarkCount: 0,
      eyeLandmarksDetected: false,
      leftBlinkScore: 0,
      rightBlinkScore: 0,
      averageEar: 0,
      eyesClosed: false,
      blinkDetectedThisFrame: false,
      totalBlinks: 0,
      prolongedEyeClosureMs: 0,
      prolongedEyeClosureDetected: false,
      headPose: null,
      lookingAwayMs: 0,
      lookingAwayPossible: false,
      drowsinessPossible: false,
      lightingConfidence: "good",
    },
    handPhone: {
      handsDetectedCount: 0,
      handNearFaceOrUpperFrame: false,
      phoneConfidence: 0,
      phoneDetectedMs: 0,
      phoneDetectedPossible: false,
      gamingPostureDetected: false,
    },
    sessionSummary: createSummaryTracker().summary,
    alarmLevel: "none",
    alarmContributors: {
      lookingAway: 0,
      drowsiness: 0,
      phone: 0,
      eyeClosure: 0,
      noFace: 0,
    },
    error: null,
  };
}

export interface AlarmPreferences {
  enabled: boolean;
  soundEnabled: boolean;
  sensitivity: DistractionAlarmSensitivity;
}

export class FocusVisionEngine {
  private bundle: VisionModelsBundle | null = null;
  private timerId: number | null = null;
  private running = false;
  private faceEyeState = createFaceEyeTrackerState();
  private handPhoneState = createHandPhoneTrackerState();
  private summaryState = createSummaryTracker();
  private alarmState: DistractionAlarmState = createAlarmState();
  private lastObjectDetectMs = 0;
  private cachedObjects: ObjectDetectionBox[] = [];
  private flags: MLFeatureFlags;
  private alarmPrefs: AlarmPreferences;
  private onUpdate: (snapshot: MLTelemetrySnapshot, alarm?: { soundEnabled: boolean }) => void;
  /** Consecutive transient tick errors — surfaces error after threshold */
  private consecutiveTickErrors = 0;
  private lastTickErrorMsg = "";

  constructor(
    flags: MLFeatureFlags,
    alarmPrefs: AlarmPreferences,
    onUpdate: (snapshot: MLTelemetrySnapshot, alarm?: { soundEnabled: boolean }) => void,
  ) {
    this.flags = flags;
    this.alarmPrefs = alarmPrefs;
    this.onUpdate = onUpdate;
  }

  public updateFlags(flags: MLFeatureFlags): void {
    this.flags = flags;
  }

  public updateAlarmPrefs(prefs: AlarmPreferences): void {
    this.alarmPrefs = prefs;
  }

  public getSessionSummary() {
    return this.summaryState.summary;
  }

  public getAlarmState(): DistractionAlarmState {
    return this.alarmState;
  }

  public resetSessionSummary(): void {
    this.summaryState = createSummaryTracker();
    this.alarmState = createAlarmState();
  }

  public async start(videoElement: HTMLVideoElement): Promise<void> {
    if (this.running) return;
    this.running = true;

    this.onUpdate({
      ...createIdleTelemetrySnapshot(),
      status: "initializing",
      headline: "Loading on-device vision models...",
      guidance: "Models run locally in your browser via WebAssembly/WebGL.",
    });

    try {
      this.bundle = await loadVisionModels({
        enableHands: this.flags.handDetection,
        enablePhone: this.flags.phoneDetection,
      });
    } catch (err) {
      this.running = false;
      this.onUpdate({
        ...createIdleTelemetrySnapshot(),
        status: "low_confidence",
        headline: "Vision models unavailable",
        guidance:
          "Could not load local ML models (check internet connection for first download). Your Pomodoro timer continues normally.",
        error: err instanceof Error ? err.message : "Failed to initialize ML",
      });
      return;
    }

    if (!this.running) {
      this.bundle.close();
      this.bundle = null;
      return;
    }

    const tick = () => {
      if (!this.running || !this.bundle) return;

      // Skip inference when tab is hidden or video frame not ready
      if (
        document.hidden ||
        videoElement.readyState < 2 ||
        videoElement.videoWidth === 0 ||
        videoElement.paused
      ) {
        this.timerId = window.setTimeout(tick, 250);
        return;
      }

      const nowMs = performance.now();
      const wallMs = Date.now();

      try {
        // 1-8. Face, Landmarks, Eyes, Blinks, Eye Closure, Head Pose, Looking Away, Drowsiness
        let faceInput = null;
        if (this.flags.faceDetection) {
          const faceResult = this.bundle.faceLandmarker.detectForVideo(
            videoElement,
            nowMs,
          );
          const landmarks = faceResult.faceLandmarks?.[0];
          if (landmarks) {
            faceInput = {
              landmarks,
              blendshapes: faceResult.faceBlendshapes?.[0]?.categories,
              transformationMatrix:
                faceResult.facialTransformationMatrixes?.[0]?.data,
            };
          }
        }

        const faceOut = analyzeFaceAndEyes(
          faceInput,
          this.faceEyeState,
          wallMs,
          {
            eyeTracking: this.flags.eyeTracking,
            blinkDetection: this.flags.blinkDetection,
            headPose: this.flags.headPose,
            drowsinessIndicator: this.flags.drowsinessIndicator,
          },
        );
        this.faceEyeState = faceOut.nextTracker;

        // 9. Hand Detection
        let handsLandmarks: Array<Array<{ x: number; y: number }>> = [];
        if (this.flags.handDetection && this.bundle.handLandmarker) {
          const handResult = this.bundle.handLandmarker.detectForVideo(
            videoElement,
            nowMs,
          );
          handsLandmarks = handResult.landmarks ?? [];
        }

        // 10. Smartphone Detection (throttled ~2 FPS to keep CPU/GPU cool)
        if (
          this.flags.phoneDetection &&
          this.bundle.objectDetector &&
          wallMs - this.lastObjectDetectMs >= 500
        ) {
          this.lastObjectDetectMs = wallMs;
          const objResult = this.bundle.objectDetector.detectForVideo(
            videoElement,
            nowMs,
          );
          this.cachedObjects = (objResult.detections ?? []).flatMap((det) =>
            (det.categories ?? []).map((c) => ({
              categoryName: c.categoryName ?? "",
              score: c.score ?? 0,
              boundingBox: det.boundingBox
                ? {
                    x: (det.boundingBox.originX ?? 0) / videoElement.videoWidth,
                    y: (det.boundingBox.originY ?? 0) / videoElement.videoHeight,
                    width: (det.boundingBox.width ?? 0) / videoElement.videoWidth,
                    height: (det.boundingBox.height ?? 0) / videoElement.videoHeight,
                  }
                : undefined,
            })),
          );
        } else if (!this.flags.phoneDetection) {
          this.cachedObjects = [];
        }

        const handPhoneOut = analyzeHandsAndPhone(
          handsLandmarks,
          this.cachedObjects,
          this.handPhoneState,
          wallMs,
          {
            handDetection: this.flags.handDetection,
            phoneDetection: this.flags.phoneDetection,
          },
          faceOut.analysis.headPose,
        );
        this.handPhoneState = handPhoneOut.nextTracker;

        // 11. Combined Possible-Distraction Evaluation
        const combined = combineFocusIndicators(
          faceOut.analysis,
          handPhoneOut.analysis,
        );

        this.summaryState = updateMonitoringSummary(
          this.summaryState,
          combined.status,
          faceOut.analysis.prolongedEyeClosureDetected,
          wallMs,
        );

        // 12. Distraction Alarm System
        this.alarmState = updateAlarmState(
          this.alarmState,
          combined.status,
          faceOut.analysis.prolongedEyeClosureDetected,
          wallMs,
          this.alarmPrefs.sensitivity,
          this.alarmPrefs.enabled,
          {
            lookingAway:
              faceOut.analysis.lookingAwayPossible && faceOut.analysis.lightingConfidence !== "low",
            phone: handPhoneOut.analysis.phoneDetectedPossible,
          },
        );

        // Increment alert event counter in session summary
        if (this.alarmState.alarmTriggeredThisTick) {
          this.summaryState = {
            ...this.summaryState,
            summary: {
              ...this.summaryState.summary,
              alertEvents: this.summaryState.summary.alertEvents + 1,
            },
          };
        }

        const elapsedMs = Math.max(1, performance.now() - nowMs);
        const estimatedFps = Math.min(8, Math.round(1000 / Math.max(140, elapsedMs)));

        this.onUpdate({
          status: combined.status,
          headline: combined.headline,
          guidance: combined.guidance,
          delegateUsed: this.bundle.delegateUsed,
          fps: estimatedFps,
          faceEye: faceOut.analysis,
          handPhone: handPhoneOut.analysis,
          sessionSummary: this.summaryState.summary,
          alarmLevel: this.alarmState.level,
          alarmContributors: this.alarmState.contributors,
          error: null,
        }, this.alarmState.alarmTriggeredThisTick
          ? { soundEnabled: this.alarmPrefs.soundEnabled }
          : undefined);

        // Reset consecutive error counter on successful tick
        this.consecutiveTickErrors = 0;
      } catch (err) {
        // Track consecutive errors to surface persistent failures
        this.consecutiveTickErrors += 1;
        this.lastTickErrorMsg =
          err instanceof Error ? err.message : String(err);

        if (this.consecutiveTickErrors <= 3) {
          // Transient glitch (video seek, frame race) — log and continue
          if (typeof console !== "undefined") {
            console.warn(
              `[FocusVisionEngine] detectForVideo tick error (${this.consecutiveTickErrors}/3):`,
              this.lastTickErrorMsg,
            );
          }
        } else if (this.consecutiveTickErrors === 4) {
          // Persistent failure — surface to UI but keep trying
          if (typeof console !== "undefined") {
            console.error(
              "[FocusVisionEngine] Persistent detectForVideo error:",
              this.lastTickErrorMsg,
            );
          }
          this.onUpdate({
            ...createIdleTelemetrySnapshot(),
            status: "low_confidence",
            headline: "Detection temporarily impaired",
            guidance:
              "The vision model encountered repeated errors. Monitoring continues but results may be incomplete.",
            delegateUsed: this.bundle?.delegateUsed ?? "none",
            error: this.lastTickErrorMsg,
          });
        }
        // Continue the tick loop regardless — transient errors should not
        // kill the entire monitoring session
      }

      // ~6-7 FPS cadence preserves laptop battery and UI responsiveness
      this.timerId = window.setTimeout(tick, 150);
    };

    this.timerId = window.setTimeout(tick, 100);
  }

  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.bundle) {
      this.bundle.close();
      this.bundle = null;
    }
  }
}
