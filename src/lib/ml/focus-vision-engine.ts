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
import { loadVisionModels, type VisionModelsBundle } from "./vision-runtime";
import type { MLFeatureFlags, MLTelemetrySnapshot } from "./types";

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
    },
    sessionSummary: createSummaryTracker().summary,
    error: null,
  };
}

export class FocusVisionEngine {
  private bundle: VisionModelsBundle | null = null;
  private timerId: number | null = null;
  private running = false;
  private faceEyeState = createFaceEyeTrackerState();
  private handPhoneState = createHandPhoneTrackerState();
  private summaryState = createSummaryTracker();
  private lastObjectDetectMs = 0;
  private cachedObjects: ObjectDetectionBox[] = [];
  private flags: MLFeatureFlags;
  private onUpdate: (snapshot: MLTelemetrySnapshot) => void;

  constructor(
    flags: MLFeatureFlags,
    onUpdate: (snapshot: MLTelemetrySnapshot) => void,
  ) {
    this.flags = flags;
    this.onUpdate = onUpdate;
  }

  public updateFlags(flags: MLFeatureFlags): void {
    this.flags = flags;
  }

  public getSessionSummary() {
    return this.summaryState.summary;
  }

  public resetSessionSummary(): void {
    this.summaryState = createSummaryTracker();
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

        // 10. Smartphone Detection (throttled ~1.5 FPS to keep CPU/GPU cool)
        if (
          this.flags.phoneDetection &&
          this.bundle.objectDetector &&
          wallMs - this.lastObjectDetectMs >= 650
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
          error: null,
        });
      } catch {
        // Keep loop resilient across transient video seek/frame glitches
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
