# Changelog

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
