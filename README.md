# StudyFlow — AI-Powered Study Assistant

A cross-platform (macOS and Windows desktop browsers) web application built with Next.js, TypeScript, Tailwind CSS, Supabase, and on-device MediaPipe computer vision to help high school and college students organize coursework, run focused Pomodoro sessions, practice active recall, and monitor study productivity privately.

## Implemented Features

- **Accounts & Guest Mode:** Email/password auth, password recovery, Google OAuth, persistent cookie sessions, Guest Mode (`localStorage`), safe Guest-to-Account migration, JSON data export, and account deletion.
- **Dashboard & Focus Room:** Live daily goal tracking, drift-free wall-clock Pomodoro timer (Focus / Short Break / Long Break), subject & task linking, sound chimes, browser notifications, and optional on-device focus monitoring.
- **My Learning & Study Materials:** Upload `.pdf`, `.docx`, `.pptx`, `.txt`, and `.md` materials with local extraction (preserving page/slide references), local heuristic organization + optional server-side Google Gemini AI enhancement, subject-organized Notes editor (search, tags, pinning), Flippable Flashcards with recall tracking, and Quizzes (`mcq`, `true_false`, `identification`, `short_answer`) with automatic scoring and attempt history.
- **Study Materials:** Upload PDF, DOCX, PPTX, TXT, and Markdown in My Learning. Extract and organize text in the browser, then preview and save source-linked notes, flashcards, quizzes, and study tasks.
- **Academic Planner:** Subject management, Tasks & Assignments with priority & status filters, Examination Countdowns, and an interactive Monthly Calendar View.
- **Progress & Analytics:** Real total/daily/weekly/subject study charts, consecutive day streaks, quiz performance averages, session history, and activity-earned achievements.
- **Privacy-First Webcam & Local ML (`@mediapipe/tasks-vision`):** Browser-only `FaceLandmarker`, `HandLandmarker`, and `ObjectDetector` estimating face presence, blinks, prolonged eye closure, head pose, looking away, possible drowsiness, hands, and smartphone presence—without uploading or storing raw video.

## Prerequisites

- **Node.js** 20+ (developed & verified on Node `v26.4.0`) and **npm** (`11.x`)
- **Git** (`2.x`)
- Modern desktop browser: Google Chrome, Microsoft Edge, Safari, or Firefox (macOS or Windows)
- Optional for cloud sync: Free [Supabase](https://supabase.com) project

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
   - *(Optional, server-only for Google Gemini AI study material enhancements)* `GEMINI_API_KEY`
4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Connecting Supabase & Google OAuth

1. In your Supabase project, open **SQL Editor** and run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) followed by [`supabase/migrations/0002_study_materials.sql`](supabase/migrations/0002_study_materials.sql).
2. Run [the Study Materials migration](supabase/migrations/0002_study_materials.sql) once to add the library, source links, and private storage bucket. Existing installations with the initial schema already applied can start here.
3. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` (or your Vercel URL in production) and add `http://localhost:3000/auth/callback` to **Redirect URLs**.
4. *(Optional Google Sign-In)* Enable Google under **Authentication → Providers → Google** and enter your Google Cloud OAuth Client ID & Secret.

## Study Materials

Open **My Learning → Materials**, choose a subject and folder, and upload files up to 25 MB each. The detail page preserves PDF page, PowerPoint slide, or text section references. Use **Study Tools** to preview local drafts and choose which resources to save. Mark sections studied to track coverage in Progress. Planner drafts can use a linked exam as the default target date.

Guest mode stores extracted content and metadata in browser storage and originals in IndexedDB. Cloud mode syncs study data to Supabase and uses the private `study-materials` bucket for originals. Guest-to-account import copies metadata and extracted content. Original guest files stay in the importing browser. Clearing browser storage can remove guest materials and originals.

Local organization uses text patterns and excerpts. Review generated study resources before using them. Scanned and image-only documents require external OCR and a text upload. Legacy DOC and PPT files need conversion. PDF layout and complex Word or PowerPoint formatting may be simplified during extraction.

### Optional Gemini

Local tools require no API key. To enable Gemini for signed-in users, configure Supabase and set the server-only `GEMINI_API_KEY` in `.env.local`. Optionally set `GEMINI_MODEL` to a model available to your API project and restart the app. Choose a Gemini action to send selected extracted text to Google. Gemini processes the first bounded chunk per request, so select a smaller section for large documents. Usage is subject to your Google project’s quotas and billing.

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

