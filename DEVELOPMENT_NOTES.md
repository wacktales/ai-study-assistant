# Development Notes

## Persistent Monitoring Architecture

### Problem
When a student activated webcam monitoring in Focus Room and navigated to My Learning, the camera stopped. Returning to Focus Room showed a black preview because `WebcamPanel` created its own `MediaStream` and stopped all tracks on unmount.

### Solution
`MonitoringProvider` (`src/components/providers/monitoring-provider.tsx`) is placed in the app layout and manages:
- **MediaStream lifecycle** — a single stream shared across all pages
- **Hidden video element** — always mounted in the provider for ML inference, never visible
- **Preview video attachment** — pages call `attachVideoElement()` to connect/disconnect their preview `<video>` elements
- **FocusVisionEngine** — a single ML engine instance runs against the hidden video
- **Alarm sound/toast** — centralized alarm notification handler
- **Timer integration** — registers monitoring reporter with TimerProvider

### Component Tree
```
ThemeProvider > ToastProvider > WorkspaceProvider > TimerProvider
  > MonitoringProvider (in app layout, inside Suspense)
    > {page content}
    > FloatingMonitor
    > <video hidden /> (for ML inference)
```

### Key Design Decisions
- **Single stream, single engine**: No duplicate webcam streams or ML loops regardless of which page is active
- **Attach/detach pattern**: Preview elements connect on mount, disconnect on unmount — the stream keeps running
- **Focus Room uses full panel**: WebcamPanel attaches its preview video; FloatingMonitor hides itself on `/focus`
- **Other pages use floating widget**: FloatingMonitor appears on `/dashboard`, `/learning`, `/planner`, `/progress`
- **Explicit stop only**: Camera tracks are stopped only when the user clicks Stop, not on page navigation

## Floating Mini Camera Monitor

### Design
A compact fixed-position widget (`src/components/focus/floating-monitor.tsx`) in the bottom-right corner showing:
- Live webcam preview (attached via `attachVideoElement`)
- Status badge (Focused, Looking Away, Phone Detected, etc.)
- Active distraction indicators (looking away, eye closure, drowsiness, phone, hand activity, gaming posture)
- Distraction count badge
- Controls: pause/resume, AI toggle, stop, minimize/expand, details panel
- Alarm border styling (red = alarm, amber = warning)

### Minimized Mode
A compact pill showing status dot, camera icon, status text, and distraction count badge. Click to expand.

## Gaming Posture Detection (Multi-Signal Fusion)

### Problem
The object detector (EfficientDet-Lite0) frequently misses phones held horizontally in landscape orientation. This is the most common posture for mobile gaming — a key distraction scenario.

### Solution: Heuristic Fusion
Instead of relying solely on the object detector, the system fuses multiple signals:

1. **Both hands detected** — MediaPipe HandLandmarker sees two hands
2. **Hands gripping horizontally** — wrists are 12-55% of frame apart horizontally, within 15% vertically (mimicking landscape phone grip)
3. **Head looking down** — FaceLandmarker head pose pitch > 10° (looking at something in hands)
4. **Object detection boost** — if a low-confidence phone detection exists (≥0.18), gaming posture accepts it

### How It Works
- `detectGamingPosture()` in `hand-and-phone-metrics.ts` checks the three positional signals
- If gaming posture is detected but no phone object is found, a synthetic confidence of 0.22 is injected
- The EMA smoothing (alpha=0.35) and temporal persistence (1.5s) filter single-frame false positives
- A 3-frame streak is required before `gamingPostureDetected` is flagged in the UI
- Head pose is now passed from the FocusVisionEngine to `analyzeHandsAndPhone()` for fusion

### Trade-offs
- Gaming posture heuristic can produce false positives when holding other objects (book, tablet) with both hands while looking down — mitigated by the low synthetic confidence and temporal persistence requirements
- Without the object detector confirming, the signal is treated as a soft indicator, not a definitive detection
- Phone detection remains NOT 100% accurate — this is explicitly communicated to the user

## Study Materials Upload & Local-First AI Architecture

### Two-Tier Processing Model
1. **Local Extraction & Structural Organizer (`src/lib/materials/`):** Works offline with **zero API keys**. Uses `pdfjs-dist` (local static worker `public/workers/pdf.worker.min.mjs`), `mammoth` (`.docx`), `jszip` (`.pptx`), and Markdown/TXT heading parsers to extract text with `Page N` / `Slide N` / `Section N` citations, then builds chapters, glossary definitions, formulas, exam topics, editable notes/flashcards/quizzes, study plans, and keyword-cited Document Q&A.
2. **Optional Server-Side Gemini AI (`src/lib/ai/gemini-provider.ts` + `/api/materials/ai`):** Activated strictly on the server when `GEMINI_API_KEY` is added to `.env.local`. Never exposed to client components. Chunks large materials via `chunkDocumentSections()` and clearly badges responses as `Gemini AI` vs `Local`.

### Legacy Format & OCR Note
- Pure JS parsers support `.pdf` (text-based), `.docx`, `.pptx`, `.txt`, and `.md` up to 25 MB. Legacy binary `.doc`/`.ppt` and image-only/scanned PDFs (where selectable text is near zero) are rejected with clear explanatory guidance rather than generating empty/misleading notes.
- Original files stay private in IndexedDB (Guest Mode) or the private `study-materials` Supabase Storage bucket (`auth.uid()` RLS + signed URLs).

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

- [ ] Floating monitor visibility on Dashboard, Learning, Planner, Progress
- [ ] Floating monitor hidden on Focus Room
- [ ] Floating monitor minimize/expand behavior
- [ ] Camera persists when navigating between pages
- [ ] Camera preview restores when returning to Focus Room
- [ ] Gaming posture detection (hold phone horizontally with both hands, look down)
- [ ] Portrait phone detection accuracy (hold phone upright in view)
- [ ] Landscape phone detection accuracy (hold phone sideways in view)
- [ ] Phone partially covered by hand
- [ ] Alarm visual warning appearance (amber banner, border glow)
- [ ] Alarm sound playback (two-tone beep pattern)
- [ ] Alarm cooldown timing (sound doesn't repeat within cooldown period)
- [ ] Recovery behavior (alarm clears when student refocuses)
- [ ] Settings toggles work (alarm on/off, sound on/off, sensitivity low/medium/high)
- [ ] False positive check (wave hands, hold book, wear glasses — should not trigger phone)

## Maintaining Study Materials

Keep `public/workers/pdf.worker.min.mjs` in sync with the installed legacy PDF.js worker when updating `pdfjs-dist`. The browser uses that worker for PDF extraction. ESLint excludes the vendored file.

Cloud section replacement uses the authenticated `replace_study_material_sections` function in migration 0002. The parent row is locked during replacement and writes follow the caller’s row-level permissions. The local organizer keeps studied marks when the section text is preserved.

For a browser smoke test, upload one document per supported format, reopen it after refresh, and check source references and original-file access. Generate and save each resource type, link a study plan to an exam, complete a quiz, and check Dashboard and Progress. Repeat in separate signed-in accounts to verify file isolation. Run the webcam through a focus session and app navigation with camera permission enabled.
