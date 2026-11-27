import { describe, expect, test } from "vitest";
import {
  analyzeHandsAndPhone,
  createHandPhoneTrackerState,
  type ObjectDetectionBox,
} from "@/lib/ml/hand-and-phone-metrics";

function makeHandLandmarks(y = 0.5): Array<{ x: number; y: number }> {
  // Create 21 hand landmarks (MediaPipe standard)
  return Array.from({ length: 21 }, (_, i) => ({
    x: 0.5 + (i % 5) * 0.02,
    y: i === 0 ? y : i === 12 ? y - 0.1 : y - 0.05,
  }));
}

const opts = { handDetection: true, phoneDetection: true };
const noHandOpts = { handDetection: false, phoneDetection: true };
const noPhoneOpts = { handDetection: true, phoneDetection: false };

describe("Phone Detection – Improved", () => {
  test("portrait phone at high confidence (≥0.40) is detected", () => {
    const detections: ObjectDetectionBox[] = [
      {
        categoryName: "cell phone",
        score: 0.55,
        boundingBox: { x: 0.4, y: 0.3, width: 0.08, height: 0.15 }, // portrait
      },
    ];
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone([], detections, tracker, 1000, opts);
    expect(result.analysis.phoneConfidence).toBeGreaterThanOrEqual(0.40);
    // Not yet phoneDetectedPossible (needs 1.5s persistence)
    expect(result.analysis.phoneDetectedPossible).toBe(false);
  });

  test("portrait phone persistence over 1.5s triggers phoneDetectedPossible", () => {
    const detections: ObjectDetectionBox[] = [
      {
        categoryName: "cell phone",
        score: 0.55,
        boundingBox: { x: 0.4, y: 0.3, width: 0.08, height: 0.15 },
      },
    ];
    let tracker = createHandPhoneTrackerState();
    // First detection
    let result = analyzeHandsAndPhone([], detections, tracker, 1000, opts);
    tracker = result.nextTracker;
    // After 2 seconds
    result = analyzeHandsAndPhone([], detections, tracker, 3000, opts);
    expect(result.analysis.phoneDetectedPossible).toBe(true);
  });

  test("landscape phone at low confidence (0.30) + hand = detected", () => {
    const detections: ObjectDetectionBox[] = [
      {
        categoryName: "cell phone",
        score: 0.30,
        boundingBox: { x: 0.35, y: 0.4, width: 0.2, height: 0.08 }, // landscape
      },
    ];
    const hands = [makeHandLandmarks(0.45)]; // hand near the phone
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone(hands, detections, tracker, 1000, opts);
    expect(result.analysis.phoneConfidence).toBeGreaterThan(0);
  });

  test("landscape phone at low confidence without hand = NOT detected", () => {
    const detections: ObjectDetectionBox[] = [
      {
        categoryName: "cell phone",
        score: 0.28, // below landscape threshold
        boundingBox: { x: 0.35, y: 0.4, width: 0.2, height: 0.08 },
      },
    ];
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone([], detections, tracker, 1000, opts);
    // Should have very low or zero confidence
    expect(result.analysis.phoneConfidence).toBeLessThan(0.25);
  });

  test("partial occlusion: phone + hand overlap boosts detection", () => {
    const detections: ObjectDetectionBox[] = [
      {
        categoryName: "cell phone",
        score: 0.32,
        boundingBox: { x: 0.4, y: 0.35, width: 0.1, height: 0.12 },
      },
    ];
    // Hand overlapping the phone region
    const hands = [makeHandLandmarks(0.4)];
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone(hands, detections, tracker, 1000, opts);
    expect(result.analysis.phoneConfidence).toBeGreaterThan(0);
  });

  test("no phone present = zero confidence", () => {
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone(
      [makeHandLandmarks()],
      [],
      tracker,
      1000,
      opts,
    );
    expect(result.analysis.phoneConfidence).toBe(0);
    expect(result.analysis.phoneDetectedPossible).toBe(false);
  });

  test("non-phone objects are filtered by categoryName", () => {
    const detections: ObjectDetectionBox[] = [
      {
        categoryName: "book",
        score: 0.85,
        boundingBox: { x: 0.3, y: 0.3, width: 0.3, height: 0.4 },
      },
      {
        categoryName: "laptop",
        score: 0.9,
        boundingBox: { x: 0.1, y: 0.1, width: 0.6, height: 0.5 },
      },
    ];
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone([], detections, tracker, 1000, opts);
    expect(result.analysis.phoneConfidence).toBe(0);
  });

  test("EMA smoothing: single-frame detection fades out", () => {
    const detection: ObjectDetectionBox[] = [
      {
        categoryName: "cell phone",
        score: 0.50,
        boundingBox: { x: 0.4, y: 0.3, width: 0.08, height: 0.15 },
      },
    ];
    let tracker = createHandPhoneTrackerState();
    // Frame 1: phone seen
    let result = analyzeHandsAndPhone([], detection, tracker, 1000, opts);
    tracker = result.nextTracker;
    const emaAfterSeen = tracker.phoneConfidenceEma;
    expect(emaAfterSeen).toBeGreaterThan(0);

    // Frame 2: no phone
    result = analyzeHandsAndPhone([], [], tracker, 1200, opts);
    tracker = result.nextTracker;
    // EMA should decay
    expect(tracker.phoneConfidenceEma).toBeLessThan(emaAfterSeen);

    // Frame 3: still no phone, should decay further
    result = analyzeHandsAndPhone([], [], tracker, 1400, opts);
    expect(result.nextTracker.phoneConfidenceEma).toBeLessThan(
      tracker.phoneConfidenceEma,
    );
  });

  test("phone detection disabled returns zero", () => {
    const detections: ObjectDetectionBox[] = [
      {
        categoryName: "cell phone",
        score: 0.9,
        boundingBox: { x: 0.4, y: 0.3, width: 0.08, height: 0.15 },
      },
    ];
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone(
      [],
      detections,
      tracker,
      1000,
      noPhoneOpts,
    );
    expect(result.analysis.phoneConfidence).toBe(0);
  });

  test("hand detection disabled still allows phone detection", () => {
    const detections: ObjectDetectionBox[] = [
      {
        categoryName: "cell phone",
        score: 0.55,
        boundingBox: { x: 0.4, y: 0.3, width: 0.08, height: 0.15 },
      },
    ];
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone(
      [],
      detections,
      tracker,
      1000,
      noHandOpts,
    );
    expect(result.analysis.handsDetectedCount).toBe(0);
    expect(result.analysis.phoneConfidence).toBeGreaterThan(0);
  });

  test("detection without boundingBox uses portrait threshold (0.40)", () => {
    // No bounding box info (legacy format)
    const detections: ObjectDetectionBox[] = [
      { categoryName: "cell phone", score: 0.42 },
    ];
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone([], detections, tracker, 1000, opts);
    expect(result.analysis.phoneConfidence).toBeGreaterThan(0);

    // Below threshold
    const detections2: ObjectDetectionBox[] = [
      { categoryName: "cell phone", score: 0.35 },
    ];
    const result2 = analyzeHandsAndPhone([], detections2, tracker, 1000, opts);
    expect(result2.analysis.phoneConfidence).toBeLessThan(0.15);
  });

  // Manual verification items (documented, not automated):
  // - Portrait phone detection accuracy with real camera
  // - Landscape phone detection accuracy with real camera
  // - Phone partially covered by hand with real camera
  // - False positive prevention with books, remotes, hands in view
});

describe("Phone Detection – Gaming Posture Heuristic", () => {
  function makeTwoHandsGripping(y = 0.55): Array<Array<{ x: number; y: number }>> {
    // Left hand: wrist at x=0.3, right hand: wrist at x=0.7
    const leftHand = Array.from({ length: 21 }, (_, i) => ({
      x: 0.3 + (i % 5) * 0.02,
      y: i === 0 ? y : i === 12 ? y - 0.1 : y - 0.05,
    }));
    const rightHand = Array.from({ length: 21 }, (_, i) => ({
      x: 0.65 + (i % 5) * 0.02,
      y: i === 0 ? y : i === 12 ? y - 0.1 : y - 0.05,
    }));
    return [leftHand, rightHand];
  }

  test("gaming posture: both hands gripping + head down triggers synthetic confidence", () => {
    const hands = makeTwoHandsGripping(0.55);
    const headPose = { yawDeg: 0, pitchDeg: 15 }; // looking down
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone(hands, [], tracker, 1000, opts, headPose);
    // Should have synthetic phone confidence from gaming posture
    expect(result.analysis.phoneConfidence).toBeGreaterThan(0);
  });

  test("gaming posture without head pose still works with tight hand spread", () => {
    const hands = makeTwoHandsGripping(0.55);
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone(hands, [], tracker, 1000, opts, null);
    expect(result.analysis.phoneConfidence).toBeGreaterThan(0);
  });

  test("gaming posture streak must reach 3 to flag gamingPostureDetected", () => {
    const hands = makeTwoHandsGripping(0.55);
    const headPose = { yawDeg: 0, pitchDeg: 15 };
    let tracker = createHandPhoneTrackerState();

    // Frame 1: streak = 1
    let result = analyzeHandsAndPhone(hands, [], tracker, 1000, opts, headPose);
    tracker = result.nextTracker;
    expect(result.analysis.gamingPostureDetected).toBe(false);

    // Frame 2: streak = 2
    result = analyzeHandsAndPhone(hands, [], tracker, 1200, opts, headPose);
    tracker = result.nextTracker;
    expect(result.analysis.gamingPostureDetected).toBe(false);

    // Frame 3: streak = 3
    result = analyzeHandsAndPhone(hands, [], tracker, 1400, opts, headPose);
    expect(result.analysis.gamingPostureDetected).toBe(true);
  });

  test("gaming posture streak resets when hands separate", () => {
    const hands = makeTwoHandsGripping(0.55);
    const headPose = { yawDeg: 0, pitchDeg: 15 };
    let tracker = createHandPhoneTrackerState();

    // Build up streak
    let result = analyzeHandsAndPhone(hands, [], tracker, 1000, opts, headPose);
    tracker = result.nextTracker;
    result = analyzeHandsAndPhone(hands, [], tracker, 1200, opts, headPose);
    tracker = result.nextTracker;

    // Break posture (single hand only)
    result = analyzeHandsAndPhone([hands[0]!], [], tracker, 1400, opts, headPose);
    tracker = result.nextTracker;
    expect(tracker.gamingPostureStreak).toBe(0);
  });

  test("gaming posture boosts low-confidence landscape phone detection", () => {
    const hands = makeTwoHandsGripping(0.55);
    const headPose = { yawDeg: 0, pitchDeg: 15 };
    const detections: ObjectDetectionBox[] = [
      {
        categoryName: "cell phone",
        score: 0.20, // below normal landscape threshold
        boundingBox: { x: 0.3, y: 0.45, width: 0.3, height: 0.08 },
      },
    ];
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone(hands, detections, tracker, 1000, opts, headPose);
    // Gaming posture should have boosted acceptance
    expect(result.analysis.phoneConfidence).toBeGreaterThanOrEqual(0.20);
  });

  test("single hand does not trigger gaming posture", () => {
    const singleHand = [makeHandLandmarks(0.55)];
    const headPose = { yawDeg: 0, pitchDeg: 15 };
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone(singleHand, [], tracker, 1000, opts, headPose);
    // No synthetic confidence from gaming posture
    expect(result.analysis.phoneConfidence).toBe(0);
  });

  test("hands too far apart vertically does not trigger gaming posture", () => {
    // One hand high, one hand low
    const hand1 = Array.from({ length: 21 }, (_, i) => ({
      x: 0.3 + (i % 5) * 0.02,
      y: i === 0 ? 0.3 : i === 12 ? 0.2 : 0.25,
    }));
    const hand2 = Array.from({ length: 21 }, (_, i) => ({
      x: 0.65 + (i % 5) * 0.02,
      y: i === 0 ? 0.75 : i === 12 ? 0.65 : 0.7,
    }));
    const headPose = { yawDeg: 0, pitchDeg: 15 };
    const tracker = createHandPhoneTrackerState();
    const result = analyzeHandsAndPhone([hand1, hand2], [], tracker, 1000, opts, headPose);
    expect(result.analysis.phoneConfidence).toBe(0);
  });
});
