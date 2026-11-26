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
| `@mediapipe/tasks-vision` | `latest` | Local browser CV/ML | Unified `FaceLandmarker`, `HandLandmarker`, and `ObjectDetector` (`efficientdet_lite0`) on WASM/WebGL |

## Performance & Privacy Design

- Face & Hand inference throttled to ~6–7 FPS; Smartphone detection throttled to ~1.5 FPS; automatically skips frames when tab is hidden.
