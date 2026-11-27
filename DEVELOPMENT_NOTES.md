# Development Notes

## Distraction Alarm System Architecture

### How It Works

The distraction alarm system (`src/lib/ml/distraction-alarm.ts`) monitors the student's focus state and escalates warnings when multiple distraction signals accumulate over a configurable time window.

**Signal Weights:**
| Signal | Weight (points per tick) |
|---|---|
| `looking_away_possible` | 1 |
| `drowsiness_possible` | 2 |
| `phone_present_possible` | 2 |
| `prolonged_eye_closure` | 1 |
| `no_face_detected` | 0.5 |

**Alarm Levels:**
1. **None** — Normal operation, no distraction signals accumulating
2. **Warning** — Visual amber banner appears, gentle toast notification
3. **Alarm** — Visual red banner with pulsing border, attention-getting audio alert (if enabled)

**Sensitivity Configurations:**

| Setting | Window | Warning Threshold | Alarm Threshold | Cooldown |
|---|---|---|---|---|
| Low | 90s | 7 points | 12 points | 45s |
| Medium | 60s | 5 points | 8 points | 30s |
| High | 45s | 3 points | 6 points | 20s |

### Design Decisions

- **Sliding time window**: Events outside the window expire automatically, so the alarm resets naturally when the student refocuses. No manual "dismiss" is needed.
- **Weighted signals**: Phone and drowsiness contribute more points because they indicate stronger distractions. Looking away contributes less because it's commonly triggered by reading physical notes.
- **Cooldown**: Prevents the audible alarm from playing repeatedly in quick succession. The visual banner stays visible as long as the threshold is exceeded.
- **Never triggers from a single uncertain detection**: Multiple signals must accumulate within the window before any alarm fires.
- **Prolonged eye closure only stacks when status is NOT already drowsiness_possible**: This avoids double-counting when drowsiness is already the dominant signal.

## Phone Detection Improvements

### Why Horizontal Phones Were Missed

The EfficientDet-Lite0 model is trained on COCO dataset where "cell phone" annotations are biased toward portrait orientation. When a phone is held horizontally:
- Its aspect ratio resembles a tablet, remote control, or book
- The model's confidence drops below the original 0.45 threshold
- With only ~1.5 detections per second (650ms throttle), the model had few chances to catch intermittent detections

### What Changed

1. **Lower base threshold** (0.45 → 0.25): Allows lower-confidence landscape detections through the initial filter
2. **Orientation-aware acceptance**:
   - Portrait phone (height > width): accepted at ≥0.40 confidence
   - Landscape phone (width > height): accepted at ≥0.25 IF a hand is detected nearby, OR at ≥0.40 without hand
3. **Hand-phone spatial correlation**: If an object detection box overlaps with hand landmark positions, the detection is accepted at ≥0.30 confidence regardless of orientation
4. **EMA temporal smoothing** (alpha = 0.35): Instead of binary phone/no-phone tracking, a rolling average of confidence scores smooths out frame-to-frame noise. Phone is considered "seen" when EMA exceeds 0.15
5. **Faster detection cadence** (650ms → 500ms): More frames per second = more chances to detect

### Trade-offs

- Lower threshold means more candidate detections reach the analysis stage, but the hand-corroboration requirement and EMA smoothing prevent false positives
- EMA smoothing adds a slight delay before detection registers (by design — it filters noise)
- Phone detection is NOT 100% accurate — this is a fundamental limitation of browser-based object detection with a lightweight model

## Manual Verification Checklist

The following items require real camera testing and cannot be fully automated:

- [ ] Portrait phone detection accuracy (hold phone upright in view)
- [ ] Landscape phone detection accuracy (hold phone sideways in view)
- [ ] Phone partially covered by hand
- [ ] Alarm visual warning appearance (amber banner, border glow)
- [ ] Alarm sound playback (two-tone beep pattern)
- [ ] Alarm cooldown timing (sound doesn't repeat within cooldown period)
- [ ] Recovery behavior (alarm clears when student refocuses)
- [ ] Settings toggles work (alarm on/off, sound on/off, sensitivity low/medium/high)
- [ ] False positive check (wave hands, hold book, wear glasses — should not trigger phone)
