# CLAUDE.md — thomascrowe (portfolio)

Personal portfolio. Public repo. Deployed on Netlify (`@netlify/plugin-nextjs`).

## Stack
- Next.js 16 (App Router, Turbopack), React 19, TypeScript `strict`
- Tailwind CSS v4 (CSS-first config in `app/globals.css`, `@tailwindcss/postcss`)
- React Three Fiber 9 + drei 10 + three.js (Sawgrass 17 golf scene)
- Framer Motion 12
- Node 24 (`.nvmrc`), npm

## Commands
- `npm run lint` — ESLint flat config (`eslint.config.mjs`)
- `npm run typecheck` — `tsc --noEmit`
- `npm run build` — production build (also what CI runs)

## Layout notes
- `components/sawgrass17/Sawgrass17.tsx`, `components/sawgrass17/parts/`, `lib/golf/`,
  `data/sawgrass17-real-shots-2025.ts` are **vendored** from the `sawgrass_17` repo by
  `scripts/sync-sawgrass.sh`. Don't hand-edit them; fixes go upstream. They're excluded from lint.
- Portfolio-owned Sawgrass files: `SawgrassStage.tsx`, `Sawgrass17Embed.tsx`, `overrides/`,
  `components/GolfLab.tsx`. `overrides/` replaces upstream parts (e.g. no-op `GaussianSplat`,
  postprocessing stub aliased in `next.config.ts`) to keep heavy libraries out of the bundle.

## Code review rules
The author is re-learning to write code by hand. Reviews should **teach**: for every finding,
say what's wrong, *why* it matters (the concrete failure or cost), and what to do instead.
Only actionable findings — no praise, no summaries of what the PR does.

**Flag:**
1. **Correctness** — logic bugs, wrong React semantics (stale closures, missing/extra effect deps,
   state updates during render, refs read during render), hydration mismatches between server and
   client render, unhandled async errors, broken links or anchors.
2. **Accessibility** — missing alt text / labels, non-semantic interactive elements (`div` with
   `onClick`), keyboard and focus traps, color contrast, ignoring `prefers-reduced-motion` for
   Framer Motion and the 3D scene.
3. **3D / render performance** — allocating three.js objects (`new Vector3`, geometries, materials,
   textures) inside render or `useFrame`; `setState` inside `useFrame`; geometries/materials/textures
   not disposed; unbounded draw calls or DPR; shadows or post-processing that aren't needed.
4. **Bundle size** — three.js / R3F / drei / heavy libs imported into server components or the
   initial chunk instead of behind `next/dynamic` (`ssr: false`); whole-library imports where a
   named import works; new dependencies (justify each).
5. **Security** — secrets or tokens committed, `dangerouslySetInnerHTML` with non-constant input,
   unsafe external links (`target="_blank"` without `rel="noopener noreferrer"`), private or work
   info in a public repo, overly broad `permissions:` in GitHub workflows.
6. **Next.js specifics** — `"use client"` boundaries pushed too high, client-only APIs
   (`window`, `document`) at module scope of SSR'd code, `next/image` / `next/link` / `next/font`
   where they'd help, metadata/SEO regressions.

**Skip:**
- Formatting, import order, naming style, and anything ESLint or `tsc` already reports — CI owns those.
- Vendored Sawgrass files (see Layout notes) unless the PR edits the sync script or overrides.
- Copy/wording on portfolio content, unless it contains a factual error or broken link.
