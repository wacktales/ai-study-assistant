import { describe, expect, test } from "vitest";
import {
  analyzeFaceAndEyes,
  computeEyeAspectRatio,
  createFaceEyeTrackerState,
  extractHeadPoseFromMatrix,
} from "@/lib/ml/face-and-eye-metrics";
import {
  analyzeHandsAndPhone,
  createHandPhoneTrackerState,
} from "@/lib/ml/hand-and-phone-metrics";
import {
  combineFocusIndicators,
  createSummaryTracker,
  updateMonitoringSummary,
} from "@/lib/ml/distraction-fusion";

function makeFullLandmarks(closedEyes = false) {
  const pts = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  // Left eye indices [33, 160, 158, 133, 153, 144]
  const dy = closedEyes ? 0.002 : 0.025;
  pts[33] = { x: 0.3, y: 0.4 };
  pts[133] = { x: 0.4, y: 0.4 };
  pts[160] = { x: 0.33, y: 0.4 - dy };
  pts[144] = { x: 0.33, y: 0.4 + dy };
  pts[158] = { x: 0.37, y: 0.4 - dy };
  pts[153] = { x: 0.37, y: 0.4 + dy };

  // Right eye indices [362, 385, 387, 263, 373, 380]
  pts[362] = { x: 0.6, y: 0.4 };
  pts[263] = { x: 0.7, y: 0.4 };
  pts[385] = { x: 0.63, y: 0.4 - dy };
  pts[380] = { x: 0.63, y: 0.4 + dy };
  pts[387] = { x: 0.67, y: 0.4 - dy };
  pts[373] = { x: 0.67, y: 0.4 + dy };

  return pts;
}

function makeYawMatrix(yawDeg: number): number[] {
  const rad = (yawDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  // Column-major 4x4 Y-rotation matrix
  return [
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    0, 0, 0, 1,
  ];
}

describe("Phase 7 Modular Computer Vision & Focus Indicators", () => {
  test("computes Eye Aspect Ratio and detects blinks and prolonged eye closure", () => {
    const openLandmarks = makeFullLandmarks(false);
    const closedLandmarks = makeFullLandmarks(true);
    expect(
      computeEyeAspectRatio(openLandmarks, [33, 160, 158, 133, 153, 144]),
    ).toBeGreaterThan(0.3);
    expect(
      computeEyeAspectRatio(closedLandmarks, [33, 160, 158, 133, 153, 144]),
    ).toBeLessThan(0.1);

    const opts = {
      eyeTracking: true,
      blinkDetection: true,
      headPose: true,
      drowsinessIndicator: true,
    };

    let tracker = createFaceEyeTrackerState();
    const res1 = analyzeFaceAndEyes(
      { landmarks: closedLandmarks, transformationMatrix: makeYawMatrix(0) },
      tracker,
      1000,
      opts,
    );
    expect(res1.analysis.blinkDetectedThisFrame).toBe(true);
    expect(res1.analysis.totalBlinks).toBe(1);
    expect(res1.analysis.prolongedEyeClosureDetected).toBe(false);
    tracker = res1.nextTracker;

    // Sustained closure for 2000ms triggers prolonged eye closure + drowsiness indicator
    const res2 = analyzeFaceAndEyes(
      { landmarks: closedLandmarks, transformationMatrix: makeYawMatrix(0) },
      tracker,
      3000,
      opts,
    );
    expect(res2.analysis.prolongedEyeClosureDetected).toBe(true);
    expect(res2.analysis.drowsinessPossible).toBe(true);
  });

  test("extracts head pose yaw and detects sustained looking-away posture", () => {
    const pose = extractHeadPoseFromMatrix(makeYawMatrix(35));
    expect(pose?.yawDeg).toBe(35);

    const opts = {
      eyeTracking: true,
      blinkDetection: true,
      headPose: true,
      drowsinessIndicator: true,
    };
    const landmarks = makeFullLandmarks(false);
    const t0 = analyzeFaceAndEyes(
      { landmarks, transformationMatrix: makeYawMatrix(35) },
      createFaceEyeTrackerState(),
      1000,
      opts,
    );
    expect(t0.analysis.lookingAwayPossible).toBe(false);

    const t3s = analyzeFaceAndEyes(
      { landmarks, transformationMatrix: makeYawMatrix(35) },
      t0.nextTracker,
      4000,
      opts,
    );
    expect(t3s.analysis.lookingAwayPossible).toBe(true);
  });

  test("filters transient phone detections and confirms sustained smartphone presence", () => {
    const hands = [[{ x: 0.4, y: 0.5 }]];
    const phoneDetections = [{ categoryName: "cell phone", score: 0.82 }];
    const opts = { handDetection: true, phoneDetection: true };

    const t0 = analyzeHandsAndPhone(
      hands,
      phoneDetections,
      createHandPhoneTrackerState(),
      1000,
      opts,
    );
    expect(t0.analysis.handsDetectedCount).toBe(1);
    expect(t0.analysis.handNearFaceOrUpperFrame).toBe(true);
    expect(t0.analysis.phoneDetectedPossible).toBe(false);

    const t2s = analyzeHandsAndPhone(
      hands,
      phoneDetections,
      t0.nextTracker,
      2700,
      opts,
    );
    expect(t2s.analysis.phoneDetectedPossible).toBe(true);
  });

  test("combines indicators into non-judgmental status and accumulates session summary", () => {
    const faceRes = analyzeFaceAndEyes(
      { landmarks: makeFullLandmarks(false), transformationMatrix: makeYawMatrix(0) },
      createFaceEyeTrackerState(),
      1000,
      {
        eyeTracking: true,
        blinkDetection: true,
        headPose: true,
        drowsinessIndicator: true,
      },
    );
    const phoneRes = analyzeHandsAndPhone(
      [],
      [{ categoryName: "cell phone", score: 0.9 }],
      createHandPhoneTrackerState(),
      1000,
      { handDetection: true, phoneDetection: true },
    );
    const sustainedPhone = analyzeHandsAndPhone(
      [],
      [{ categoryName: "cell phone", score: 0.9 }],
      phoneRes.nextTracker,
      3000,
      { handDetection: true, phoneDetection: true },
    );

    const evalResult = combineFocusIndicators(
      faceRes.analysis,
      sustainedPhone.analysis,
    );
    expect(evalResult.status).toBe("phone_present_possible");
    expect(evalResult.guidance).toMatch(/calculator or reference/i);

    let summaryTracker = createSummaryTracker();
    summaryTracker = updateMonitoringSummary(
      summaryTracker,
      "focused_likely",
      false,
      1000,
    );
    summaryTracker = updateMonitoringSummary(
      summaryTracker,
      "phone_present_possible",
      false,
      3000,
    );
    expect(summaryTracker.summary.phoneDetectedEvents).toBe(1);
    expect(summaryTracker.summary.activeMonitoringSeconds).toBe(2);
  });
});
