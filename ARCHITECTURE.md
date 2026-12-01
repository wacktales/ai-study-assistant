# Architecture Overview

## System Architecture

StudyFlow is a Next.js 16 App Router application with dual-mode persistence (**Guest Mode** in browser `localStorage` and **Authenticated Cloud Mode** in Supabase PostgreSQL with Row Level Security) plus a **100% client-side MediaPipe vision pipeline**.

### 1. Routing & Security Boundary
- `src/proxy.ts` + `src/lib/supabase/proxy.ts`: Next.js 16 Proxy refreshes Supabase SSR cookies and guards `/dashboard`, `/focus`, `/learning`, `/planner`, `/progress`, and `/settings` while allowing explicit Guest Mode (`studyflow_guest=true`).
- `next.config.ts`: Sets `cacheComponents: true`, `partialPrefetching: true`, and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy: camera=(self), microphone=()`).
- `src/app/api/account/delete/route.ts`: Server-only Route Handler validating the authenticated user before invoking `SUPABASE_SERVICE_ROLE_KEY`.
- `src/app/api/materials/ai/route.ts`: Server-only Route Handler (`GET` capability check, `POST` chunked Gemini enhancement using server-only `GEMINI_API_KEY`).

### 2. Unified Data Access Layer (`src/lib/repository/`)
- `types.ts`: Defines `StudyRepository` and `StudyWorkspaceSnapshot`.
- `guest-storage.ts`: UUID-based `localStorage` repository (`studyflow_guest_data_v1`), paired with IndexedDB (`src/lib/materials/file-blob-storage.ts`) for local uploaded document blobs.
- `supabase-repo.ts`: Supabase client repository scoped to `auth.uid()` across RLS-protected PostgreSQL tables + private `study-materials` storage bucket.
- `migrate-guest.ts`: Foreign-key-ordered idempotent upsert migration from Guest Mode to Supabase.

### 3. Domain, Materials & UI Layers
- `WorkspaceProvider` (`src/components/providers/workspace-provider.tsx`): Single source of truth for app state and mutations.
- `TimerProvider` (`src/components/providers/timer-provider.tsx`) + `src/lib/timer/pomodoro.ts`: Wall-clock timestamp Pomodoro state machine resilient to background tab throttling.
- `src/lib/materials/`: Document validation (`file-validation.ts`), format extractors (`extractors.ts`), local heuristic organizer (`local-organizer.ts`), local notes/flashcards/quiz/plan/Q&A generators (`local-generators.ts`), and `src/lib/ai/` Gemini provider abstraction.
- `src/lib/learning/quiz-scoring.ts` & `src/lib/analytics/progress-metrics.ts`: Pure scoring, streak, breakdown, study material mastery, and achievement calculations.

### 4. Local Webcam & Computer Vision (`src/lib/webcam/`, `src/lib/ml/`)
- `MonitoringProvider` (`src/components/providers/monitoring-provider.tsx`) + `WebcamPanel` + `FloatingMonitor`: Shared persistent MediaStream across pages, hidden ML `<video>` inference element, and explicit `MediaStreamTrack.stop()` cleanup.
- `FocusVisionEngine` (`src/lib/ml/focus-vision-engine.ts`): Coordinates throttled `@mediapipe/tasks-vision` inference (`FaceLandmarker`, `HandLandmarker`, `ObjectDetector`) with GPU-to-CPU fallback, distraction alarm system (`distraction-alarm.ts`), and aggregate `MonitoringSessionSummary` persistence.

### 5. Study Materials and Generation

`MaterialsWorkspace` validates files, runs browser extractors, and stores source-referenced sections through `WorkspaceProvider`. The guest repository stores text and metadata in localStorage and originals in IndexedDB. The cloud repository uses RLS-protected tables and short-lived signed URLs for private originals.

`src/lib/materials` contains extractors, the local organizer, and deterministic generators. Generated notes, cards, quizzes, and planner tasks retain source lineage and feed existing Learning, Planner, Dashboard, and Progress views. The optional Gemini provider is accessed through `/api/materials/ai` with server credentials and Supabase authentication. Local actions run in the browser.
