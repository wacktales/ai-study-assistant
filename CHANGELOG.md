# Changelog

## [Fix/Feature] — 2026-12-02 (Theme Toggle, Notification Sounds & Editable Pomodoro)
### Light/Dark Mode Toggle (sidebar, bottom left)
- Fixed the sidebar theme toggle snapping straight back. `next-themes` returns a new `setTheme` on every theme change, which re-ran the `WorkspaceProvider` loader and re-applied the saved preference. The provider now keeps `setTheme` in a ref, and the sidebar toggle persists the choice via `updatePreferences({ theme })`.

### Louder, Catchier Notification Sounds That Play Every Time
- Added `src/lib/audio/sound-engine.ts`: one shared, re-used `AudioContext` (previously a new, never-closed context per sound, so later sounds were often blocked or suspended), auto-resume before playback, unlock on the first click/keypress, plus master gain + compressor for louder output without clipping.
- New sounds: "level complete" jingle when a focus block ends, "back to work" call when a break ends, and a "wee-woo" distraction siren.
- The distraction alarm now repeats every 10 s while the alert is still active (it used to play only once on entering the alarm state).
- Added **Test** buttons next to "Sound Chime" and "Audible Alarm Sound" in Settings.

### Editable Pomodoro Timer
- The Focus Room clock (`src/components/focus/editable-timer-display.tsx`) is now a textbox while the timer is idle. Click the time, type minutes (`45`, `45m`, `45:00`, `1:30:00`), and press Enter to save, or Esc to cancel. The new length is saved as the default for that mode (Focus / Short Break / Long Break) and clamped to the same limits as Settings.
- Added `parseDurationInputToMinutes`, `clampSessionMinutes`, `SESSION_MINUTE_LIMITS`, and `SESSION_PREFERENCE_KEY` to `src/lib/timer/pomodoro.ts`.
- Tests: `src/__tests__/ui-modifications.test.tsx`.

## [Feature] — 2026-12-01 (AI Study Materials Upload, Organization & Integration)
### File Upload & Document Library
- Added **Study Materials** tab inside **My Learning** (`src/components/learning/materials-workspace.tsx`, `material-detail-view.tsx`, `material-generators-panel.tsx`, `src/app/(app)/learning/page.tsx`) plus URL `?tab=` & `?materialId=` deep-linking and Sidebar Quick Link.
- Implemented drag-and-drop multi-file uploader supporting `.pdf`, `.docx`, `.pptx`, `.txt`, and `.md` up to 25 MB, with subject assignment (including quick subject creation), folder tagging, upload progress bar, cancellation (`AbortController`), file type + magic-byte validation (`src/lib/materials/file-validation.ts`), and explicit error explanations for corrupt, empty, legacy binary (`.doc`/`.ppt`), or scanned PDFs.
- Added private file persistence via IndexedDB in Guest Mode (`src/lib/materials/file-blob-storage.ts`) and private Supabase Storage bucket (`study-materials` with user-scoped RLS in `supabase/migrations/0002_study_materials.sql`) in Cloud Mode.

### Local Extraction, Structural Organization & Generators (No API Key Required)
- Added pure on-device extractors (`src/lib/materials/extractors.ts`) using `pdfjs-dist` (local worker `public/workers/pdf.worker.min.mjs`, retaining `Page N`), `mammoth` (`.docx` headings/lists), `jszip` (`.pptx` slides & speaker notes retaining `Slide N`), and TXT/Markdown heading parsers.
- Added deterministic `local-organizer.ts` identifying titles, chapters/sections, definitions/key terms, glossary, formulas/equations, dates, section summaries, and exam-relevant topics (`processingOrigin: "local"`).
- Implemented interactive **"Organize Study Material"** preview/approval workflow + editable generators (`src/lib/materials/local-generators.ts`) for Notes (8 styles), Flashcards, Quizzes (`mcq`, `true_false`, `identification`, `short_answer` with grounded distractors & `quiz-scoring.ts` text grading), Planner study schedules (explicit user approval required), and cited Document Q&A.

### Server-Side Google Gemini Integration (Optional Key)
- Added modular `AIStudyProvider` (`src/lib/ai/provider.ts`), `chunkDocumentSections()` (`src/lib/ai/chunking.ts`), `GeminiStudyProvider` (`src/lib/ai/gemini-provider.ts`), and `/api/materials/ai` Route Handler (`GET` capability check, `POST` server-only inference using `GEMINI_API_KEY` from `.env.local`).
- UI clearly distinguishes `Local Structural Organizer` vs `Gemini AI` outputs and runs seamlessly before any API key is added.

### Deep App Integration & Database
- Updated `NotesWorkspace`, `FlashcardsWorkspace` (plus card edit modal), `QuizzesWorkspace` (plus `identification`/`short_answer` support & source refs), `PlannerPage` (material task links), `DashboardPage` (uploaded materials & unread highlights), and `ProgressPage` / `progress-metrics.ts` (materials studied, topic mastery, quiz scores per document, revision suggestions).
- Extended `src/types/study.ts`, `StudyRepository`, `guest-storage.ts`, `supabase-repo.ts` (including distraction alarm preference persistence), `migrate-guest.ts`, and `WorkspaceProvider`.

### Tests
- Added `src/__tests__/study-materials.test.ts` (8 tests) and `src/__tests__/materials-workspace.test.tsx` (1 test). Total suite: 73 tests across 15 files.

## [Enhancement] — 2026-11-27 (Persistent Monitoring & Floating Monitor)
### Persistent Webcam Monitoring Across Pages
- Created `src/components/providers/monitoring-provider.tsx` — centralized React context that manages the webcam MediaStream, video elements, FocusVisionEngine, alarm notifications, and monitoring state. Placed in the app layout so it persists across page navigation.
- Refactored `WebcamPanel` and `FocusMonitoringPanel` to use the shared `useMonitoring()` context instead of managing their own local streams and ML engines. Eliminates duplicate streams and camera re-requests when navigating.
- A hidden `<video>` element stays mounted in the provider for ML inference; preview elements attach/detach as pages mount/unmount.
- Camera tracks are only stopped when the user explicitly clicks Stop, not on page navigation.

### Floating Mini Camera Monitor
- Created `src/components/focus/floating-monitor.tsx` — compact floating widget showing live webcam preview, monitoring status, distraction indicators, distraction count, and controls (pause/resume, AI toggle, stop, minimize/expand, details panel).
- Appears on `/dashboard`, `/learning`, `/planner`, `/progress` when monitoring is active. Does NOT appear in Focus Room (which has the full-size panel).
- Minimized mode shows a compact pill with status dot and distraction count badge.
- Alarm border styling (red/amber) matches the main monitoring panel.

### Enhanced Gaming Posture Detection
- Added gaming posture heuristic to `hand-and-phone-metrics.ts`: detects both hands gripping at chest/belly height with head looking down — a strong indicator of horizontal phone gaming even when the object detector misses it.
- Gaming posture injects synthetic phone confidence (0.22) and boosts acceptance of low-confidence landscape detections (≥0.18 with posture vs ≥0.25 without).
- Posture requires a 3-frame streak before flagging `gamingPostureDetected` to prevent false positives.
- Head pose data from FaceLandmarker is now passed to the hand-phone analyzer for multi-signal fusion.
- Added `gamingPostureDetected` field to `HandPhoneAnalysis` type.

### Tests
- Added `src/__tests__/monitoring-provider.test.tsx` (4 tests): context values, toggleMirror, toggleAiPause, provider requirement.
- Added `src/__tests__/floating-monitor.test.tsx` (3 tests): hidden when off, hidden on Focus Room, hidden on unsupported pages.
- Added 7 gaming posture tests to `phone-detection.test.ts`: synthetic confidence, streak behavior, hand-spread validation, boost for low-confidence detections.
- Updated `phase1.test.tsx`, `phase6.test.tsx`, `phase8.test.tsx` wrappers for MonitoringProvider.
- Total test count: 64 (up from 50). All pass.
- Verified: TypeScript 0 errors, ESLint 0 errors, production build 16/16 routes.

## [Enhancement] — 2026-11-27
### Automatic Distraction Alarm System
- Created `src/lib/ml/distraction-alarm.ts` with configurable sliding time window, weighted signal accumulation, escalating alarm levels (none → warning → alarm), cooldown system, and contributing signal tracking.
- Added alarm preferences to `UserPreferences`: `distractionAlarmEnabled`, `distractionAlarmSoundEnabled`, `distractionAlarmSensitivity` ("low" / "medium" / "high").
- Integrated alarm state into `FocusVisionEngine` tick loop alongside existing distraction fusion.
- Updated `FocusMonitoringPanel` with visual warning/alarm banners (amber/red), contributing signal display, inline mute toggle, and toast notifications on alarm level transitions.
- Added Web Audio API two-tone alert sound (`playDistractionAlarm()`) distinct from the timer completion chime.
- Added alarm settings card in Settings page with on/off toggles and sensitivity selector.
- Added `alertEvents` counter to `MonitoringSessionSummary` for session-level tracking.
- Updated guest storage, Supabase repository, and default preferences for new alarm fields.

### Improved Horizontal Smartphone Detection
- Lowered ObjectDetector `scoreThreshold` from `0.45` to `0.25` and increased `maxResults` from `3` to `5` to capture more candidate detections.
- Added bounding box analysis to `analyzeHandsAndPhone()` with orientation-aware thresholds: portrait phones accepted at ≥0.40 confidence, landscape phones accepted at ≥0.25 when corroborated by hand landmark proximity.
- Implemented hand-phone spatial correlation: detections overlapping hand landmark regions receive a confidence boost for partially occluded phones.
- Added exponential moving average (EMA) temporal smoothing (`alpha = 0.35`) to phone confidence scores, replacing binary detection tracking. This smooths out intermittent landscape detections across frames.
- Reduced object detection throttle from 650ms (~1.5 FPS) to 500ms (~2 FPS) for more detection opportunities.
- Normalized bounding box coordinates relative to video dimensions for accurate spatial analysis.

### Tests
- Added `src/__tests__/distraction-alarm.test.ts` (16 tests): threshold accumulation, alarm cooldown, auto-reset, disabled alarm, sensitivity levels, signal stacking, contributor formatting.
- Added `src/__tests__/phone-detection.test.ts` (11 tests): portrait detection, landscape + hand corroboration, partial occlusion, no-phone, false-positive filtering, EMA smoothing, detection without bounding box.
- Updated `src/__tests__/phase9-e2e-workflows.test.ts` for new `alertEvents` field.
- Total test count: 50 (up from 23). All pass.
- Verified: TypeScript 0 errors, ESLint 0 errors, production build 16/16 routes.

## [Redesign] — 2026-11-26
### Visual Redesign (Dribbble E-Learning Dashboard)
- Redesigned the entire application to match the Dribbble dark-mode e-learning dashboard reference and Google AI Studio prototype.
- **Global Theme:** Updated `globals.css` with new deep navy/indigo dark palette (`#070913` background, `#0D1121` card, `#5B4DF0` primary, `#161B30` borders), Plus Jakarta Sans font, refined scrollbars, and new sidebar-specific CSS custom properties.
- **UI Primitives:** Updated all shared components (`button`, `card`, `badge`, `input`, `select`, `textarea`, `progress`, `tabs`, `skeleton`, `dialog`, `empty-state`) with rounded-2xl cards, rounded-xl buttons, refined dark surface colors, and obsidian-style inputs.
- **Sidebar:** Fully redesigned sidebar with Quick Links section (Notes, Flashcards, Quizzes, Exam Schedule), bottom user profile card with initials avatar and online indicator, pending task badge on Planner nav item, and refined typography.
- **Dashboard:** Complete redesign with Continue Learning subject cards (SVG illustrated artwork, progress badges), interactive calendar widget with event dots, Weekly Activity SVG line chart, Achievements trophy card, Upcoming tasks/exams panel, Daily Goal gradient banner with illustration, Recent Study Sessions, and Quick Actions grid.
- **Focus Room:** Updated heading sizes, refined session item styling with `bg-muted/40` surface treatment.
- **Learning:** Updated heading sizes, all content restyled via updated Tabs and Card primitives.
- **Planner:** Updated heading sizes, all forms restyled via updated Input/Select/Dialog primitives.
- **Progress:** Updated heading sizes, achievement cards with `rounded-2xl`, session history with refined surface colors.
- **Settings:** Updated heading sizes, all cards restyled via updated primitives.
- **Landing Page:** Updated header to use frosted glass `backdrop-blur-md` effect.
- **Tests:** Updated `phase1.test.tsx` assertions to match new dashboard section headings.
- All existing functionality preserved: auth, guest mode, Supabase sync, Pomodoro timer, notes/flashcards/quizzes, planner/tasks/exams, analytics/achievements, webcam/MediaPipe monitoring, theme toggle, responsive layout.
- Verified: TypeScript 0 errors, ESLint 0 errors, 23/23 tests pass, production build succeeds (16/16 routes).

## [Phase 9] — 2026-11-26
### Added & Polished
- Added security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) in `next.config.ts`.
- Added route-level error boundary (`src/app/(app)/error.tsx`) and custom 404 page (`src/app/not-found.tsx`).
- Added full end-to-end workflow test (`src/__tests__/phase9-e2e-workflows.test.ts`).
- Completed final documentation (`README.md`, `ARCHITECTURE.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`) and verified zero exposed secrets.

## [Phase 8] — 2026-11-26
### Added
- Built `FocusMonitoringPanel` (`src/components/focus/focus-monitoring-panel.tsx`) integrating local MediaPipe telemetry with `WebcamPanel` and `TimerProvider`.
- Added non-intrusive cooldown-gated phone/drowsiness reminders, independent Pause AI / Resume AI toggle, live telemetry readout, expandable model limitations panel, and session monitoring summary persistence.
- Updated `/progress` session history to show optional aggregate monitoring summaries.
- Added Phase 8 component tests (`src/__tests__/phase8.test.tsx`).

## [Phase 7] — 2026-11-26
### Added
- Installed `@mediapipe/tasks-vision` and built modular browser-only ML pipeline (`src/lib/ml/types.ts`, `vision-runtime.ts`, `face-and-eye-metrics.ts`, `hand-and-phone-metrics.ts`, `distraction-fusion.ts`, `focus-vision-engine.ts`).
- Implemented all 11 incremental capabilities with temporal smoothing, non-judgmental status messages, GPU->CPU delegate fallback, and background-tab throttling.
- Added per-feature ML toggles in `src/app/(app)/settings/page.tsx`.
- Added Phase 7 unit tests (`src/__tests__/phase7.test.ts`).

## [Phase 6] — 2026-11-26
### Added
- Implemented browser webcam utilities (`src/lib/webcam/camera-utils.ts`) for secure-context checks, device listing, friendly error mapping, and `MediaStreamTrack.stop()` cleanup.
- Built `WebcamPanel` (`src/components/focus/webcam-panel.tsx`) with explicit permission prompt, camera selector, Start/Pause/Stop/Mirror controls, active privacy badge, and unmount hardware cleanup.
- Integrated `WebcamPanel` into Focus Room (`src/app/(app)/focus/page.tsx`) independently of the Pomodoro timer.
- Added Phase 6 unit & component tests (`src/__tests__/phase6.test.tsx`).

## [Phase 5] — 2026-11-26
### Added
- Built real analytics engine (`src/lib/analytics/progress-metrics.ts`) for 7-day daily study time, subject breakdown, consecutive streaks, quiz averages, and activity-earned achievements.
- Implemented `/progress` dashboard (`src/app/(app)/progress/page.tsx`) with 7-day bar chart, subject distribution, achievements grid, and session history log.
- Updated `/dashboard` to display real consecutive study streaks.
- Added Phase 5 unit tests (`src/__tests__/phase5.test.ts`).

## [Phase 4] — 2026-11-26
### Added
- Implemented interactive Notes editor with search, tags, pinning, and subject filtering (`src/components/learning/notes-workspace.tsx`).
- Implemented Flashcards deck manager and flip-to-reveal revision mode (`src/components/learning/flashcards-workspace.tsx`).
- Implemented Quizzes builder, MCQ & True/False runner, automatic scoring (`src/lib/learning/quiz-scoring.ts`), wrong-answer review, and attempt history (`src/components/learning/quizzes-workspace.tsx`).
- Added Phase 4 unit tests (`src/__tests__/phase4.test.ts`).

## [Phase 3] — 2026-11-26
### Added
- Built drift-free wall-clock Pomodoro timer engine (`src/lib/timer/pomodoro.ts`), audio chime & browser notification helpers (`src/lib/timer/notifications.ts`), and global `TimerProvider`.
- Connected Focus Room, Dashboard, Academic Planner (Subjects, Tasks/Assignments, Calendar View, Exam Countdowns), and Settings (configurable Pomodoro durations, daily goal, notifications) to live `WorkspaceProvider` persistence.
- Wrapped `(app)` children in `<Suspense>` inside `src/app/(app)/layout.tsx` for Next.js 16 `cacheComponents` compatibility.
- Added Phase 3 unit tests (`src/__tests__/phase3.test.ts`).

## [Phase 2] — 2026-11-26
### Added
- Installed `@supabase/supabase-js` and `@supabase/ssr`.
- Created `supabase/migrations/0001_initial_schema.sql` covering `profiles`, `preferences`, `subjects`, `tasks`, `examinations`, `study_sessions`, `notes`, `flashcards`, `quizzes`, `quiz_questions`, and `quiz_attempts` with strict RLS policies and auto-profile trigger.
- Added Next.js 16 `src/proxy.ts` session refresh & route guard supporting both authenticated users and Guest Mode.
- Implemented `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` (PKCE + Google OAuth), and `/api/account/delete` (server-only service-role route).
- Built `WorkspaceProvider`, `guest-storage.ts`, `supabase-repo.ts`, `migrate-guest.ts` + `GuestMigrationDialog`, JSON export, and Profile editing in Settings.
- Added Phase 2 unit tests (`src/__tests__/phase2.test.ts`).

## [Phase 1] — 2026-11-26
### Added
- Scaffolded Next.js 16.4.6 + React 19.3 + TypeScript + Tailwind CSS v4 project.
- Created `.env.example` and updated `.gitignore` so `.env*` secrets are ignored while `.env.example` stays tracked.
- Added reusable UI primitives (`Button`, `Card`, `Badge`, `Input`, `Textarea`, `Select`, `Dialog`, `ConfirmDialog`, `Tabs`, `Progress`, `EmptyState`, `Skeleton`, `ToastProvider`).
- Built collapsible desktop sidebar, responsive mobile drawer, light/dark/system theme support, landing page, and all 6 core app pages (`/dashboard`, `/focus`, `/learning`, `/planner`, `/progress`, `/settings`) with realistic placeholder data.
- Configured Vitest + Testing Library and added Phase 1 smoke/component tests.
- Added initial documentation (`README.md`, `PROJECT_STATUS.md`, `ARCHITECTURE.md`, `TECH_STACK.md`, `CHANGELOG.md`, `DEVELOPMENT_NOTES.md`).
