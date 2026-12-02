# Aqedivo — AI Study Assistant

A web application that helps students organize subjects, plan assignments and exams, run Pomodoro focus sessions, study uploaded class materials, practice with notes, flashcards, and quizzes, and track progress—all in one place.

Everything works right away in **Guest Mode** (stored locally in your browser with no account or API keys needed), with optional cloud sync via Supabase and optional Google Gemini enhancement.

---

## Contributors

*(Leave blank for manual entry)*

- 
- 
- 

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Main Features](#main-features)
3. [Technologies Used](#technologies-used)
4. [System Requirements](#system-requirements)
5. [Installation and Running the Program](#installation-and-running-the-program)
6. [User Manual](#user-manual)
7. [Project Structure](#project-structure)
8. [Troubleshooting](#troubleshooting)
9. [Known Limitations](#known-limitations)

---

## Project Overview

Many students jump between separate apps for to-do lists, countdown timers, lecture PDFs, digital flashcards, and grade calendars. At the same time, camera-based focus trackers can raise privacy concerns if video is sent to external servers.

**Aqedivo** brings these everyday study tools together into a single browser workspace:

- Students can keep all assignments, notes, flashcards, quizzes, study files, and Pomodoro sessions organized by subject.
- Uploaded handouts and slides are parsed locally inside the browser to create structured study guides without requiring a paid AI subscription.
- Optional webcam focus monitoring runs completely on your device and never uploads or saves video recordings.

---

## Main Features

- **Guest Mode & Cloud Accounts:** Start immediately using local browser storage, or sign in with Email/Password or Google (when Supabase is configured) to sync across devices and import existing Guest data.
- **Dashboard:** View daily study goals, active streaks, completed tasks, upcoming deadlines, recent study materials, and a 7-day study time chart.
- **Focus Room & Floating Monitor:**
  - Customizable Pomodoro timer (Focus, Short Break, Long Break) linked to a subject and task, with sound chimes and optional browser notifications.
  - Optional on-device webcam monitoring that estimates face presence, blink/eye closure cues, head direction, hand activity, and smartphone presence, with a configurable distraction alert chime.
  - When you navigate from Focus Room to Dashboard, My Learning, Planner, or Progress while the camera is active, a compact **Floating Monitor** appears in the bottom-right corner with quick pause and stop buttons. Drag its grip to move it, or choose **Notifications only** to hide the preview while keeping monitoring active. To show it again, turn on **Show floating camera outside Focus Room** in Focus Room.
- **My Learning (Materials, Notes, Flashcards, Quizzes):**
  - **Study Materials:** Upload `.pdf`, `.docx`, `.pptx`, `.txt`, and `.md` files (up to 25 MB each). Aqedivo extracts the text while keeping page or slide numbers, organizes sections locally, lets you view or download the original file, and creates editable drafts for notes (8 styles), flashcards, practice quizzes, study tasks, simplified explanations, and document Q&A. Optional Google Gemini support is available when signed in and configured on the server.
  - **Notes:** Create, edit, search, pin, and tag study notes linked to subjects or uploaded materials.
  - **Flashcards:** Organize cards by topic, flip through cards in **Study Mode**, and mark *Got It!* or *Still Practicing* to track accuracy.
  - **Quizzes:** Take multiple-choice, true/false, identification, or short-answer quizzes with automatic grading, answer explanations, and score history.
- **Academic Planner:** Manage color-coded subjects, filterable tasks and assignments, a monthly calendar view, and upcoming exam countdowns.
- **Progress & Analytics:** Track daily/weekly study hours, current and longest streaks, subject breakdowns, quiz averages, unlocked achievements, Study Material Coverage, and Topics Needing Revision.
- **Settings:** Switch Light/Dark theme, customize timer intervals, choose which camera indicators and alarms are active, export all workspace data to a `.json` backup file, clear guest data, or delete a cloud account.

---

## Technologies Used

- **Frontend & Server Framework:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS
- **Document Processing (In-Browser):** PDF.js (`pdfjs-dist`), Mammoth (`.docx`), JSZip (`.pptx`)
- **On-Device Computer Vision:** MediaPipe Tasks Vision (`@mediapipe/tasks-vision`)
- **Validation:** Zod
- **Optional Cloud & AI Services:** Supabase (Auth, PostgreSQL, Storage) and Google Gemini API (server-side route)
- **Testing:** Vitest and React Testing Library

---

## System Requirements

- **Operating System:** macOS, Windows, or Linux desktop
- **Web Browser:** Current desktop version of Chrome, Edge, Safari, or Firefox (with JavaScript, WebGL/WASM, `localStorage`, and IndexedDB enabled)
- **Software (to run locally from source):** Node.js 20 or newer and npm 10 or newer
- **Hardware:** At least 4 GB RAM recommended; a webcam is only needed if you choose to enable camera monitoring
- **Internet Connection:** Needed on first use of camera monitoring to load MediaPipe vision models, and needed whenever using Supabase cloud sync or optional Gemini AI features

---

## Installation and Running the Program

### 1. Quick Start (Guest Mode — No API Keys Needed)

1. Download or clone the repository and open a terminal inside the project folder:
   ```bash
   git clone <repository-url>
   cd "AI Study Assistant"
   ```
2. Install the project dependencies:
   ```bash
   npm install
   ```
3. Start the application:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000) in your browser. You will land directly on the **Dashboard** in Guest Mode.

### 2. Optional Cloud Sync (Supabase) and Gemini Setup

If you want user accounts, multi-device sync, or optional Google Gemini tools:

1. Copy `.env.example` to `.env.local` (never commit `.env.local` to Git):
   ```bash
   cp .env.example .env.local
   ```
2. Fill in your keys in `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (for Supabase Auth & Database)
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, needed only if users delete their cloud accounts)
   - `GEMINI_API_KEY` and optional `GEMINI_MODEL` (server-only, default model `gemini-2.5-flash`)
3. In your Supabase project **SQL Editor**, run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) followed by [`0002_study_materials.sql`](supabase/migrations/0002_study_materials.sql) and [`0003_timer_duration_seconds.sql`](supabase/migrations/0003_timer_duration_seconds.sql). If the first two migrations are already applied, run only migration 0003 to enable saving exact timer durations for signed-in users.
4. Under **Authentication → URL Configuration** in Supabase, set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/auth/callback` under **Redirect URLs**.
5. Restart `npm run dev`.

### Useful Commands

- `npm run dev` — Start the development server at `http://localhost:3000`
- `npm run build` — Create a production build
- `npm run start` — Serve the production build
- `npm test` — Run all automated tests
- `npm run lint` — Run ESLint checks
- `npx tsc --noEmit` — Run TypeScript type checks

---

## User Manual

### Step 1: Choose Guest Mode or Sign In
1. Open the app at `http://localhost:3000`. By default, you can use **Guest Mode** immediately without creating an account.
2. To sync your data online (when Supabase is enabled), click **Sign In / Sync** in the top bar (or open `/login`) and log in with email/password or Google. If you created data in Guest Mode earlier on the same browser, Aqedivo offers to import it into your account.

### Step 2: Set Up Subjects, Tasks, and Exams (Planner)
1. Click **Planner** in the left sidebar.
2. Click **New Subject**, enter a name (e.g., *General Biology*), an optional course code (`BIO 101`), pick a color, and save.
3. Click **Add Task** to record homework or reading goals with a priority level (`low`, `medium`, or `high`) and optional due date.
4. Click **Add Exam** to add upcoming exam dates and room locations. Use the top tabs to switch between **Tasks & Assignments**, **Monthly Calendar**, and **Exam Countdowns**.

### Step 3: Upload and Organize Study Materials
1. Go to **My Learning** and open the **Materials** tab.
2. Select a **Subject** (or click `+` to create one) and enter a **Folder / Unit** name (for example, `Midterm`).
3. Drag and drop `.pdf`, `.docx`, `.pptx`, `.txt`, or `.md` files (up to 25 MB each), or click **Browse Files**.
4. Once extraction finishes, review the **Organize Study Material** dialog and click **Apply Local Organization** (or **Organize with Gemini** if signed in with Gemini enabled).
5. On the material page, you can inspect or download the original document on the left, check sections on the right to mark them studied, or select specific chapters before generating study aids.

### Step 4: Create Notes, Flashcards, Quizzes, and Study Plans
Scroll down to **Study Assistant Actions** inside an opened material:
- **Notes:** Pick one of 8 styles (such as *Reviewer-Style Notes* or *Quick Revision Sheet*), click **Preview Local Notes**, edit if needed, and click **Save to Notes Library**.
- **Flashcards:** Choose focus type, card count (1–25), and difficulty, click **Generate Local Flashcards**, review the cards, and click **Save to Flashcards**.
- **Practice Quiz:** Enter a title, choose how many questions to build (1–20) and which question types to mix, click **Generate Grounded Quiz (Local)**, and click **Save Quiz**.
- **Study Plan:** Pick a target date or link an exam, click **Preview Study Plan Tasks**, and click **Approve & Add to Planner**.
- **Ask Document & Explain Simply:** Type a question and click **Search Document (Local)** to get matched excerpts with `[Page N]` / `[Slide N]` citations, or click **Explain Selected Topic Simply**.

### Step 5: Practice and Track Progress
- Open **My Learning → Notes** to search, pin, or edit Markdown notes.
- Open **My Learning → Flashcards** and click **Study Mode** to flip cards and record *Got It!* or *Still Practicing*.
- Open **My Learning → Quizzes** and click **Take Quiz** to answer questions and view your score breakdown.
- Open **Focus Room** to run Pomodoro sessions. Click the idle timer display to edit its minutes and seconds. Optionally click **Enable Camera** to start on-device focus tracking; when visiting Dashboard, My Learning, Planner, or Progress, the compact **Floating Monitor** stays visible in the bottom-right corner. Click **Stop** on the camera panel when done.
- Open **Progress** to review study hours, streaks, achievements, and **Topics Needing Revision**, and visit **Settings** anytime to adjust timers, camera options, theme, or click **Export Data (JSON)** for a backup.

### Sample Inputs and Expected Outputs

| Action | Sample Input | Expected Output |
| --- | --- | --- |
| Upload a lecture file | Upload `Lecture_3_Cells.pptx` (12 slides, 1.8 MB) under subject `Biology` | Aqedivo extracts all 12 slides keeping `[Slide 1]`–`[Slide 12]` references and opens the organized sections view. |
| Ask a document question | Type `"What is osmosis?"` and click **Search Document (Local)** | Displays matching excerpts from the uploaded file with clickable `[Page N]` or `[Slide N]` citations (or a clear notice if no terms match). |
| Run a focus session | Select `Focus` (25 min), link subject `Biology`, click **Start** | Counts down accurately, plays an optional chime at `00:00`, and logs a 25-minute session to **Progress**. |
| Upload an invalid file | Upload a scanned image PDF or a `.doc` file | Rejects the file immediately with a clear message explaining why and how to convert it. |

### Input Limits & Restrictions
- **Uploaded Files:** Only `.pdf`, `.docx`, `.pptx`, `.txt`, and `.md` are accepted, up to **25 MB** per file (`> 0` bytes).
- **Text Lengths:** Subject names up to 60 characters; task/exam titles up to 120 characters; notes up to 20,000 characters; flashcard fronts up to 500 characters and backs up to 1,000 characters; document questions 2–600 characters.
- **Timer Settings:** Focus 1–180 min; Short Break 1–60 min; Long Break 1–90 min; Long Break Interval 2–10 blocks; Daily Goal 10–720 min.

---

## Project Structure

```text
AI Study Assistant/
├── Project_Documentation.pdf      # Simplified printable documentation and user manual
├── Project_Documentation.docx     # Editable Word / Google Docs documentation and user manual
├── README.md                      # Quick overview, setup instructions, and user manual
├── package.json                   # Project dependencies and npm scripts
├── .env.example                   # Template for optional Supabase and Gemini environment variables
├── public/workers/                # Local PDF.js worker script for browser PDF reading
├── supabase/migrations/           # SQL files for setting up Supabase tables and private storage
└── src/
    ├── proxy.ts                   # Handles optional Supabase session refresh across requests
    ├── app/                       # Next.js pages (auth, dashboard, focus, learning, planner, progress, settings, API routes)
    ├── components/                # UI components, navigation shell, focus monitor, and learning workspaces
    ├── lib/                       # Validation, file extractors, local organizers/generators, ML vision logic, storage repositories
    ├── types/                     # Shared TypeScript interfaces
    └── __tests__/                 # Automated Vitest test files
```

---

## Troubleshooting

- **"Appears to be a scanned or image-only PDF without selectable text"**
  Aqedivo does not include built-in OCR. Run the PDF through an external OCR tool to add selectable text, or paste the text into a `.txt` or `.md` file and upload that instead.
- **"Legacy binary .doc / .ppt files cannot be parsed safely in the browser"**
  Open the document in Word, PowerPoint, LibreOffice, or Google Docs and save/export it as `.docx`, `.pptx`, or text-based `.pdf`.
- **"Generate with Gemini" button does not appear**
  Gemini buttons appear only when signed in with Supabase **and** `GEMINI_API_KEY` is configured in `.env.local`. All **Local** study tools continue working without an API key.
- **Webcam fails with permission or "in use" error**
  Close other apps using the camera (such as Zoom or FaceTime), allow camera access in your browser's site permissions, and click **Enable Camera** again.
- **Hand or phone detection doesn't activate after toggling it mid-session**
  Click **Stop** and then **Enable Camera** in the Focus Room so the camera restarts with the newly enabled detection model.

---

## Known Limitations

- **No Image Uploads or OCR:** `.png` / `.jpg` uploads and scanned-image OCR are not supported; documents must contain selectable text.
- **Floating Monitor Scope:** Because Aqedivo runs in a web browser, the Floating Monitor appears only inside the Aqedivo tab (on Dashboard, My Learning, Planner, and Progress) and cannot float on top of other desktop applications or browser tabs.
- **Background Browser Tabs:** When switching away to another browser tab, webcam analysis pauses cleanly in the background, though the interface currently keeps its last status text instead of displaying a "Background monitoring may be limited" banner.
- **Pausing AI or Restarting Models:** Clicking **Pause AI** resets the current session's distraction summary counters when resumed, and turning hand or phone detection on mid-session requires restarting the camera.
- **Gemini Document Length Cap:** When optional Gemini AI is enabled, it processes the first chunk (up to ~18,000 characters) per request, so large textbooks should be generated chapter-by-chapter.
- **Guest Migration File Blobs:** Importing Guest data into a cloud account copies organized text sections and study records, while original binary files remain in browser IndexedDB.
