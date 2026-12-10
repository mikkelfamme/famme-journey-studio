# RC13 — Funnel spectrum design and a leaner workspace

Built on RC12.16. No schema, portable file format or saved-data changes. Existing workspaces open unchanged.

## Design direction
The four funnel stages are the one bold element of the interface; everything around them is calm.

| Token | Value | Use |
| --- | --- | --- |
| Plum | `#221a3d` | Sidebar, headings |
| Paper | `#f6f5fb` | App background |
| Violet | `#5b47e0` | The single action colour (primary buttons, focus, selection) |
| Discovery | `#7b61ff` | Stage colour |
| Consideration | `#2f9bda` | Stage colour |
| Action | `#1fa77a` | Stage colour |
| Lifecycle | `#f0a429` | Stage colour |

- Brand mark: four bars narrowing like a funnel, one per stage.
- Journey cards show a stage spectrum: segment widths are the share of components in each stage, empty stages show as a faint stub, with counts in a legend. It is data, not decoration.
- Canvas: stage band labels and component accents use the stage colours; static SVG/PNG/print exports use the same palette through `STAGE_DESIGN`.
- Type: Bricolage Grotesque Variable (headings, figures) and Instrument Sans Variable (UI), bundled with Fontsource and precached by the service worker (`woff2` added to the precache pattern), so the app stays fully offline. Exported SVG/PNG keep the system font stack.
- Legibility: a scripted pass raised every font size below 11 px outside the canvas and replaced all-caps labels with sentence case. Canvas component internals keep their sizes so card geometry and routing are unchanged.
- Motion: page content settles in when a view opens and the stage spectrum grows once. Both are disabled with `prefers-reduced-motion`.

## Fixes
- Built-in templates were laid out on a diagonal that overlapped cards and put several in the wrong stage column (the demo showed "5 stage mismatch"). They now use the Tidy algorithm. Applies to new workspaces and journeys created from templates in them; templates already stored in an existing workspace are not changed (open the template and press Tidy, or create from a fresh workspace). Covered by `src/lib/templates.test.ts`.
- The Journeys page showed the raw key `journeys.blankOption`; `journeys.blankName` was also missing. Both translated.
- The Ready offline notice now closes itself after six seconds.

## Removed or merged
- Top bar New journey on the Journeys page (it duplicated Create journey next to the template selector and silently used the first template).
- Share and Duplicate icon buttons on journey cards (both remain in the card menu).
- Share page: Standard backup (same file as Share full workspace and Export .fjs) and Legacy migration (info only; Import data recognises old files automatically).
- About & Updates moved from the main navigation to the sidebar footer, next to the version number.
- Master View: the long explainer is a collapsed "How to read Master View"; the Journeys and Active tiles became one line of text, leaving four tiles that carry information.
- Insights: the data guide starts collapsed once a snapshot exists, so the data is the first thing on the page.

## Validation (2026-12-10)
- `npm run check:release`: typecheck, 17 test files / 49 tests, build. The new template layout test fails on RC12.16 and passes on RC13.
- Chromium screenshots of every view at 1440 px in English and Danish and the journeys view at 390 px; no uncaught page errors.
- The 15 RC12.16 data-safety browser checks still pass.
- Not tested: Safari, Firefox, the installed PWA after update, print output on paper.
