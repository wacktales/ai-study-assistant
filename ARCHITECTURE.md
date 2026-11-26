# Architecture Overview

## System Architecture

StudyFlow is a Next.js 16 App Router application with dual-mode persistence (**Guest Mode** in browser `localStorage` and **Authenticated Cloud Mode** in Supabase PostgreSQL with Row Level Security) plus a **100% client-side MediaPipe vision pipeline**.

### 1. Routing & Security Boundary
- `src/proxy.ts` + `src/lib/supabase/proxy.ts`: Next.js 16 Proxy refreshes Supabase SSR cookies and guards `/dashboard`, `/focus`, `/learning`, `/planner`, `/progress`, and `/settings` while allowing explicit Guest Mode (`studyflow_guest=true`).
- `next.config.ts`: Sets `cacheComponents: true`, `partialPrefetching: true`, and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy: camera=(self), microphone=()`).
- `src/app/api/account/delete/route.ts`: Server-only Route Handler validating the authenticated user before invoking `SUPABASE_SERVICE_ROLE_KEY`.

### 2. Unified Data Access Layer (`src/lib/repository/`)
- `types.ts`: Defines `StudyRepository` and `StudyWorkspaceSnapshot`.
- `guest-storage.ts`: UUID-based `localStorage` repository (`studyflow_guest_data_v1`).
- `supabase-repo.ts`: Supabase client repository scoped to `auth.uid()` across 11 RLS-protected PostgreSQL tables.
- `migrate-guest.ts`: Foreign-key-ordered idempotent upsert migration from Guest Mode to Supabase.

### 3. Domain & UI Layers
- `WorkspaceProvider` (`src/components/providers/workspace-provider.tsx`): Single source of truth for app state and mutations.
- `TimerProvider` (`src/components/providers/timer-provider.tsx`) + `src/lib/timer/pomodoro.ts`: Wall-clock timestamp Pomodoro state machine resilient to background tab throttling.
- `src/lib/learning/quiz-scoring.ts` & `src/lib/analytics/progress-metrics.ts`: Pure scoring, streak, breakdown, and achievement calculations.

### 4. Local Webcam & Computer Vision (`src/lib/webcam/`, `src/lib/ml/`)
- `WebcamPanel` (`src/components/focus/webcam-panel.tsx`): Manages `navigator.mediaDevices.getUserMedia`, camera selection, and guaranteed `MediaStreamTrack.stop()` cleanup.
- `FocusVisionEngine` (`src/lib/ml/focus-vision-engine.ts`): Coordinates throttled `@mediapipe/tasks-vision` inference (`FaceLandmarker`, `HandLandmarker`, `ObjectDetector`) with GPU-to-CPU fallback and emits non-judgmental status + aggregate `MonitoringSessionSummary` counts to `FocusMonitoringPanel`.
