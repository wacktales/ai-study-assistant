# Development Notes

## Next.js 16 Specific Notes (Verified in `node_modules/next/dist/docs`)

1. **`proxy.ts` vs `middleware.ts`:** Next.js 16 replaces `middleware.ts` with `proxy.ts` exporting `export function proxy(request: NextRequest)`. We will use `src/proxy.ts` in Phase 2 when integrating `@supabase/ssr`.
2. **`cacheComponents: true`:** Enabled in `next.config.ts` by `create-next-app`. Any Server Component reading request-time `cookies()` or `headers()` must sit inside a `<Suspense>` boundary (see `node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md`).
3. **`@types/node` version:** Upgraded from `^20` to `^24` to satisfy `vitest@5.1.2` peer requirements on Node `v26.4.0`.
4. **Tailwind v4 Dark Mode:** `src/app/globals.css` includes `@custom-variant dark (&:where(.dark, .dark *));` so `next-themes` class toggling works reliably.
5. **Webpack + `@tailwindcss/postcss` on Node v26.4.0:** Next.js 16.4.6's Turbopack CSS worker exited prematurely on Node v26.4.0 (`evaluate_webpack_loader` exit 0 panic), so `package.json` uses `next dev --webpack` and `next build --webpack` with `@tailwindcss/postcss` in `postcss.config.mjs` for reliable Tailwind v4 compilation across macOS and Windows.
6. **Guest-to-Account Migration:** Guest records use `crypto.randomUUID()` from creation so migrating to Supabase uses idempotent upserts in foreign-key dependency order (`subjects` -> `tasks`/`examinations`/`notes`/`flashcards`/`quizzes` -> `quiz_questions`/`quiz_attempts`/`study_sessions`), clearing `localStorage` only after all inserts succeed.
7. **Next.js 16 `cacheComponents` + Client `new Date()`:** With `cacheComponents: true`, calling `new Date()` during prerender in `(app)` Client Components triggers a blocking prerender error unless wrapped in `<Suspense>`. Wrapping `{children}` in `<Suspense>` inside `src/app/(app)/layout.tsx` keeps static shell rendering clean while streaming dynamic client pages.
