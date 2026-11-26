# StudyFlow — AI-Powered Study Assistant

A cross-platform (macOS and Windows desktop browsers) web application built with Next.js, TypeScript, Tailwind CSS, Supabase, and on-device MediaPipe computer vision to help high school and college students organize coursework, run focused Pomodoro sessions, practice active recall, and monitor study productivity privately.

## Implemented Features

- **Accounts & Guest Mode:** Email/password auth, password recovery, Google OAuth, persistent cookie sessions, Guest Mode (`localStorage`), safe Guest-to-Account migration, JSON data export, and account deletion.
- **Dashboard & Focus Room:** Live daily goal tracking, drift-free wall-clock Pomodoro timer (Focus / Short Break / Long Break), subject & task linking, sound chimes, browser notifications, and optional on-device focus monitoring.
- **My Learning:** Subject-organized Notes editor (search, tags, pinning), Flippable Flashcards with recall tracking, and Quizzes (Multiple Choice & True/False) with automatic scoring, wrong-answer review, and attempt history.
- **Academic Planner:** Subject management, Tasks & Assignments with priority & status filters, Examination Countdowns, and an interactive Monthly Calendar View.
- **Progress & Analytics:** Real total/daily/weekly/subject study charts, consecutive day streaks, quiz performance averages, session history, and activity-earned achievements.
- **Privacy-First Webcam & Local ML (`@mediapipe/tasks-vision`):** Browser-only `FaceLandmarker`, `HandLandmarker`, and `ObjectDetector` estimating face presence, blinks, prolonged eye closure, head pose, looking away, possible drowsiness, hands, and smartphone presence—without uploading or storing raw video.

## Prerequisites

- **Node.js** 20+ (developed & verified on Node `v26.4.0`) and **npm** (`11.x`)
- **Git** (`2.x`)
- Modern desktop browser: Google Chrome, Microsoft Edge, Safari, or Firefox (macOS or Windows)
- Optional for cloud sync: Free [Supabase](https://supabase.com) project

## Opening in VS Code (macOS)

1. Open **Visual Studio Code**.
2. Press `Cmd + O` (**File → Open Folder...**) and open `~/Documents/AI Study Assistant`.
3. Open the Integrated Terminal with ``Ctrl + ` `` (**Terminal → New Terminal**).

## Local Installation & Running

1. **Clone from GitHub (on a new computer):**
   ```bash
   git clone <your-private-github-repo-url>
   cd "AI Study Assistant"
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Configure environment variables (required for Supabase cloud sync; Guest Mode works without this):**
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local` with your Supabase URL and Anon Key:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - *(Optional, server-only for account deletion)* `SUPABASE_SERVICE_ROLE_KEY`
4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Connecting Supabase & Google OAuth

1. In your Supabase project, open **SQL Editor** and run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql).
2. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` (or your Vercel URL in production) and add `http://localhost:3000/auth/callback` to **Redirect URLs**.
3. *(Optional Google Sign-In)* Enable Google under **Authentication → Providers → Google** and enter your Google Cloud OAuth Client ID & Secret.

## Running Tests & Build Checks

- `npm test` — Run all Vitest unit, component, and workflow tests
- `npm run lint` — Run ESLint
- `npx tsc --noEmit` — Run strict TypeScript type-checking
- `npm run build` — Build production bundle

## Git & GitHub Workflow (macOS Quick Reference)

- **Save vs. Commit vs. Push:** Saving (`Cmd + S`) edits files on your Mac; `git commit` records a local version snapshot; `git push` uploads local commits to GitHub.
- **Pull updates on another machine:** `git pull origin main`
- **Check previous commits:** `git log --oneline`
- **Restore a file from an earlier commit without deleting history:** `git checkout <commit-hash> -- <path-to-file>`
- **Security rule:** Never commit `.env` or `.env.local`. Only `.env.example` belongs in Git.

## Deployment (Vercel)

1. Push your private GitHub repository (`git push -u origin main`).
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and (optionally) `SUPABASE_SERVICE_ROLE_KEY` under Vercel **Environment Variables**.
4. Deploy—Vercel provides automatic **HTTPS**, which is required by browsers for webcam access outside `localhost`.
5. Add your deployed Vercel URL (`https://your-app.vercel.app/auth/callback`) to Supabase **Redirect URLs**.

## Known Browser & Hardware Limitations

- Webcam access requires `https://` or `http://localhost`.
- Browsers throttle/pause `requestAnimationFrame` and ML loops when a browser tab is minimized or hidden; the Pomodoro timer continues accurately using wall-clock timestamps.
- Computer-vision indicators (eye closure, looking away, phone detection) are probabilistic estimates affected by lighting, glasses glare, and camera angles, and are never definitive judgments.
