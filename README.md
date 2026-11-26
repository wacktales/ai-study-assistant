# StudyFlow — AI-Powered Study Assistant

A cross-platform (macOS and Windows desktop browsers) web application designed to help high school and college students organize coursework, run focused Pomodoro study sessions, practice active recall with notes, flashcards, and quizzes, and optionally use privacy-first local webcam focus indicators.

## Features (Roadmap)

- **Phase 1 (Complete):** Next.js + TypeScript + Tailwind UI foundation, light/dark themes, collapsible sidebar navigation, and all 6 primary views (`Dashboard`, `Focus Room`, `My Learning`, `Planner`, `Progress`, `Settings`).
- **Phase 2 (Next):** Supabase Auth (Email/Password, Password Recovery, Google OAuth), Guest Mode + safe data migration, PostgreSQL schema with Row Level Security (RLS), data export, and account deletion.
- **Phase 3:** Drift-free Pomodoro timer, configurable durations, Subjects, Tasks, Daily Goals, Study Session recording, Calendar, and Exam Countdowns.
- **Phase 4:** Notes editor, Flashcards deck & review mode, Quizzes (MCQ & True/False) with automatic scoring and attempt history.
- **Phase 5:** Real analytics, daily/weekly/subject charts, streaks, and activity-earned achievements.
- **Phases 6–8:** Browser webcam integration + incremental local-only `@mediapipe/tasks-vision` focus indicators integrated into the Focus Room.
- **Phase 9:** Final polish, accessibility, security/RLS verification, and Vercel deployment preparation.

## Prerequisites

- **Node.js** 20+ (verified on Node `v26.4.0`) and **npm** (`11.x`)
- **Git** (`2.x`)
- Modern desktop browser: Google Chrome, Microsoft Edge, Safari, or Firefox

## Getting Started (Local Setup)

1. **Clone the repository** (once connected to GitHub):
   ```bash
   git clone <your-private-github-repo-url>
   cd "AI Study Assistant"
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase values inside `.env.local` (required from Phase 2 onward; never commit `.env.local`).
4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build the production bundle
- `npm run start` — Start the production server locally
- `npm run lint` — Run ESLint checks
- `npm test` — Run unit and component tests via Vitest
- `npx tsc --noEmit` — Type-check TypeScript without emitting files

## Security & Privacy

- `.env*` files (except `.env.example`) are excluded via `.gitignore`.
- Never place `SUPABASE_SERVICE_ROLE_KEY` or other secrets in client-side code (`NEXT_PUBLIC_*`).
- Webcam processing (Phases 6–8) runs 100% locally in the browser via WebAssembly/WebGL; raw video is never uploaded or stored.
