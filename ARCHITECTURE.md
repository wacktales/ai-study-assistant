# Architecture Overview

## High-Level Design

StudyFlow uses a Next.js App Router frontend paired with Supabase (PostgreSQL + Auth + RLS) for signed-in cloud sync, and a browser `localStorage` repository for Guest Mode.

### Layers

1. **Presentation Layer (`src/app`, `src/components`)**
   - `src/app/page.tsx`: Public landing page.
   - `src/app/(app)/*`: Authenticated/Guest workspace sharing `AppShell` (`AppSidebar` + sticky top bar).
   - `src/components/ui/*`: Accessible shadcn/ui-inspired primitives using Tailwind CSS v4 tokens.
2. **Domain & Data Access Layer (`src/types/study.ts`, `src/lib/*`)** *(expanded in Phases 2–5)*
   - Shared TypeScript interfaces (`UserProfile`, `UserPreferences`, `Subject`, `StudyTask`, `Examination`, `StudySession`, `StudyNote`, `Flashcard`, `Quiz`, `QuizQuestion`, `QuizAttempt`).
   - `StudyRepository` abstraction (Phase 2) will switch cleanly between `localStorage` (Guest Mode) and Supabase PostgreSQL (Authenticated Mode).
3. **Privacy-First Local Vision Engine (`src/lib/ml/*`)** *(Phases 6–8)*
   - Runs locally in the browser using `navigator.mediaDevices.getUserMedia` and `@mediapipe/tasks-vision`.
   - Raw frames stay in browser memory; only aggregate, non-judgmental indicator summaries are recorded.
