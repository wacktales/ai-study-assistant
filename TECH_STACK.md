# Tech Stack & Compatibility Decisions

## Verified Runtime Environment

- **OS:** macOS `15.7.4` (cross-platform web target: macOS & Windows desktop browsers)
- **Node.js:** `v26.4.0`
- **Package Manager:** `npm 11.17.0`
- **Git:** `2.49.0`

## Core Dependencies (Phase 1)

| Package | Version | Purpose | Notes |
| :--- | :--- | :--- | :--- |
| `next` | `16.4.6` | App Router framework | Uses `proxy.ts` (Next 16 replacement for `middleware.ts`) and `cacheComponents: true` |
| `react` / `react-dom` | `19.3.0` | UI library | Latest stable React 19 |
| `tailwindcss` | `4.3.3` | Utility-first styling | Uses CSS-first `@theme inline` + `@custom-variant dark` |
| `next-themes` | `^0.4.6` | Light/dark/system theme | Configured with `attribute="class"` |
| `lucide-react` | `^1.80.0` | Crisp SVG icons | Tree-shakable |
| `zod` | `^4.6.7` | Schema validation | Shared client/server input validation |
| `vitest` + Testing Library | `^5.1.2` | Unit & component testing | Configured with `@types/node@^24` for peer compatibility |
| `@supabase/supabase-js` & `@supabase/ssr` | `latest` | Auth & PostgreSQL RLS | Cookie-based SSR session management + Next 16 `proxy.ts` |
| `@mediapipe/tasks-vision` | `1.2.3` | Local browser CV/ML | Unified `FaceLandmarker`, `HandLandmarker`, and `ObjectDetector` (`efficientdet_lite0`) on WASM/WebGL |
| `pdfjs-dist` | `^5.x` | Local PDF text extraction | Extracts text page-by-page using local worker `public/workers/pdf.worker.min.mjs` |
| `mammoth` | `^1.x` | Local DOCX parsing | Extracts structured Word headings, paragraphs, and lists |
| `jszip` | `^3.x` | Local PPTX parsing | Extracts PowerPoint slide XML (`Slide N`) and speaker notes locally |
| Google Gemini REST API (optional) | `gemini-2.5-flash` | Server-only AI enhancement | Optional (`GEMINI_API_KEY` in `.env.local`) via `/api/materials/ai` |

## Performance & Privacy Design

- Face & Hand inference throttled to ~6–7 FPS; Smartphone detection throttled to ~1.5 FPS; automatically skips frames when tab is hidden.

- **Study Materials:** PDF.js with a bundled worker, Mammoth for DOCX, JSZip for PPTX, IndexedDB for guest originals, and private Supabase Storage for cloud originals. Optional Gemini requests run through a server route.
