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
