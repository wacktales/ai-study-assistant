import { describe, expect, test } from "vitest";
import {
  createAlarmState,
  updateAlarmState,
  formatContributors,
  type DistractionAlarmState,
} from "@/lib/ml/distraction-alarm";

function feedStatus(
  state: DistractionAlarmState,
  status: string,
  count: number,
  intervalMs: number,
  startMs: number,
  sensitivity: "low" | "medium" | "high" = "medium",
  prolongedEyeClosure = false,
): DistractionAlarmState {
  let current = state;
  for (let i = 0; i < count; i++) {
    current = updateAlarmState(
      current,
      status as Parameters<typeof updateAlarmState>[1],
      prolongedEyeClosure,
      startMs + i * intervalMs,
      sensitivity,
      true,
    );
  }
  return current;
}

describe("Distraction Alarm System", () => {
  test("starts at level none", () => {
    const state = createAlarmState();
    expect(state.level).toBe("none");
    expect(state.score).toBe(0);
    expect(state.alarmTriggeredThisTick).toBe(false);
  });

  test("accumulates score for looking_away_possible (weight 1)", () => {
    let state = createAlarmState();
    // Feed 3 looking_away events
    state = feedStatus(state, "looking_away_possible", 3, 150, 1000);
    expect(state.score).toBe(3);
    expect(state.level).toBe("none"); // below warning threshold (5 for medium)
    expect(state.contributors.lookingAway).toBe(3);
  });

  test("reaches warning level at medium sensitivity (threshold 5)", () => {
    let state = createAlarmState();
    // 5 looking_away events = 5 points = warning
    state = feedStatus(state, "looking_away_possible", 5, 150, 1000);
    expect(state.score).toBe(5);
    expect(state.level).toBe("warning");
  });

  test("reaches alarm level at medium sensitivity (threshold 8)", () => {
    let state = createAlarmState();
    // 4 phone events = 8 points = alarm (phone weight = 2)
    state = feedStatus(state, "phone_present_possible", 4, 150, 1000);
    expect(state.score).toBe(8);
    expect(state.level).toBe("alarm");
    expect(state.alarmTriggeredThisTick).toBe(true);
  });

  test("alarm cooldown prevents immediate re-triggering", () => {
    let state = createAlarmState();
    // Trigger alarm
    state = feedStatus(state, "phone_present_possible", 4, 150, 1000);
    expect(state.level).toBe("alarm");
    expect(state.alarmTriggeredThisTick).toBe(true);

    // Send focused to drop below threshold, then re-trigger quickly
    state = updateAlarmState(state, "focused_likely", false, 2000, "medium", true);
    // Re-build to alarm within the eight-second cooldown
    state = feedStatus(state, "phone_present_possible", 4, 150, 3000);
    expect(state.level).toBe("alarm");
    // Should NOT trigger again because cooldown hasn't expired
    expect(state.alarmTriggeredThisTick).toBe(false);
  });

  test("alarm triggers again after cooldown expires", () => {
    let state = createAlarmState();
    // First alarm
    state = feedStatus(state, "phone_present_possible", 4, 150, 1000);
    expect(state.alarmTriggeredThisTick).toBe(true);

    // Wait past cooldown (8s) AND past window (60s) so old events clear
    const afterCooldownAndWindow = 1000 + 61_000;
    // Drop to focused first
    state = updateAlarmState(state, "focused_likely", false, afterCooldownAndWindow, "medium", true);
    expect(state.level).toBe("none");

    // Re-trigger alarm
    state = feedStatus(state, "phone_present_possible", 4, 150, afterCooldownAndWindow + 1000);
    expect(state.level).toBe("alarm");
    expect(state.alarmTriggeredThisTick).toBe(true);
  });

  test("sounds again after cooldown when distraction persists or returns", () => {
    const alarm = feedStatus(createAlarmState(), "phone_present_possible", 4, 150, 1000);
    const afterCooldown = 9450;
    const focused = updateAlarmState(alarm, "focused_likely", false, afterCooldown, "medium", true);
    expect(focused.level).toBe("alarm");
    expect(focused.alarmTriggeredThisTick).toBe(false);

    const distracted = updateAlarmState(focused, "phone_present_possible", false, afterCooldown + 150, "medium", true);
    expect(distracted.alarmTriggeredThisTick).toBe(true);
  });

  test.each(["low", "medium", "high"] as const)(
    "shares an eight-second cooldown across confirmed distractions at %s sensitivity",
    (sensitivity) => {
      const lookingAway = updateAlarmState(
        createAlarmState(), "looking_away_possible", false, 2000, sensitivity, true,
        { lookingAway: true, phone: false },
      );
      expect(lookingAway.alarmTriggeredThisTick).toBe(true);

      const phone = updateAlarmState(
        lookingAway, "phone_present_possible", false, 9999, sensitivity, true,
        { lookingAway: false, phone: true },
      );
      expect(phone.alarmTriggeredThisTick).toBe(false);

      const eyeClosure = updateAlarmState(
        phone, "focused_likely", true, 10_000, sensitivity, true,
      );
      expect(eyeClosure.alarmTriggeredThisTick).toBe(true);

      const sustainedEyeClosure = updateAlarmState(
        eyeClosure, "focused_likely", true, 18_000, sensitivity, true,
      );
      expect(sustainedEyeClosure.alarmTriggeredThisTick).toBe(true);
    },
  );

  test("auto-resets when focused_likely events dominate (events expire from window)", () => {
    let state = createAlarmState();
    // Build up to warning
    state = feedStatus(state, "looking_away_possible", 5, 150, 1000);
    expect(state.level).toBe("warning");

    // Send focused_likely events far past the window (60s for medium)
    const afterWindow = 1000 + 61_000;
    state = feedStatus(state, "focused_likely", 10, 150, afterWindow);
    expect(state.level).toBe("none");
    expect(state.score).toBe(0);
  });

  test("disabled alarm returns none level", () => {
    let state = createAlarmState();
    // Try to trigger alarm while disabled
    for (let i = 0; i < 10; i++) {
      state = updateAlarmState(
        state,
        "phone_present_possible",
        false,
        1000 + i * 150,
        "medium",
        false, // disabled
      );
    }
    expect(state.level).toBe("none");
    expect(state.score).toBe(0);
  });

  test("drowsiness has higher weight (2 points)", () => {
    let state = createAlarmState();
    // 3 drowsiness events = 6 points = warning+
    state = feedStatus(state, "drowsiness_possible", 3, 150, 1000);
    expect(state.score).toBe(6);
    expect(state.level).toBe("warning");
    expect(state.contributors.drowsiness).toBe(3);
  });

  test("prolonged_eye_closure stacks when status is NOT drowsiness_possible", () => {
    let state = createAlarmState();
    // looking_away (1pt) + prolonged eye closure (1pt) per tick = 2pts/tick
    for (let i = 0; i < 4; i++) {
      state = updateAlarmState(
        state,
        "looking_away_possible",
        true,
        1000 + i * 150,
        "medium",
        true,
      );
    }
    // 4 ticks × (1 + 1) = 8 points
    expect(state.score).toBe(8);
    expect(state.level).toBe("alarm");
    expect(state.contributors.lookingAway).toBe(4);
    expect(state.contributors.eyeClosure).toBe(4);
  });

  test("low sensitivity requires more events", () => {
    let state = createAlarmState();
    // 5 looking_away events = 5 points; at low sensitivity warning=7, so still none
    state = feedStatus(state, "looking_away_possible", 5, 150, 1000, "low");
    expect(state.level).toBe("none");

    // 7 events = 7 points = warning at low
    state = feedStatus(state, "looking_away_possible", 2, 150, 2000, "low");
    expect(state.level).toBe("warning");
  });

  test("high sensitivity triggers sooner", () => {
    let state = createAlarmState();
    // 3 looking_away events = 3 points = warning at high (threshold 3)
    state = feedStatus(state, "looking_away_possible", 3, 150, 1000, "high");
    expect(state.level).toBe("warning");
  });

  test("tracks level changes", () => {
    let state = createAlarmState();
    state = feedStatus(state, "looking_away_possible", 5, 150, 1000);
    expect(state.levelChangedThisTick).toBe(true);
    expect(state.previousLevel).toBe("none");

    // Same status, no change
    state = updateAlarmState(state, "looking_away_possible", false, 2000, "medium", true);
    expect(state.levelChangedThisTick).toBe(false);
  });

  test("formatContributors produces readable output", () => {
    const result = formatContributors({
      lookingAway: 3,
      drowsiness: 1,
      phone: 2,
      eyeClosure: 0,
      noFace: 0,
    });
    expect(result).toContain("Looking away (3×)");
    expect(result).toContain("Drowsiness (1×)");
    expect(result).toContain("Phone detected (2×)");
    expect(result).not.toContain("Eye closure");
    expect(result).not.toContain("No face");
  });

  test("formatContributors returns 'No signals' for empty contributors", () => {
    const result = formatContributors({
      lookingAway: 0,
      drowsiness: 0,
      phone: 0,
      eyeClosure: 0,
      noFace: 0,
    });
    expect(result).toBe("No signals");
  });

  test("no_face_detected contributes 0.5 points", () => {
    let state = createAlarmState();
    // 10 no_face events = 5 points = warning
    state = feedStatus(state, "no_face_detected", 10, 150, 1000);
    expect(state.score).toBe(5);
    expect(state.level).toBe("warning");
    expect(state.contributors.noFace).toBe(10);
  });
});
