# Architecture (`feat/lab-editorial`)

A bilingual (EN / RO) personal site built with Next.js (App Router), React 19, TypeScript, and CSS Modules with a dark slate palette, warm white type and one orange accent.

The homepage is one screen: a ring of cards you can drag (projects and activities; empty slots for future videos stay hidden until they are filled), one sentence whose two linked phrases lead to Work and Next, three numbers and the ways to get in touch. Everything else lives on the inner pages.

## Where to change what

| I want to… | Edit |
| --- | --- |
| change bio, capabilities, stack, or contact details | `src/content/person.ts` |
| add or update projects, metrics, or milestones | `src/content/projects.ts` |
| update the 2026–2028 roadmap | `src/content/roadmap.ts` |
| edit education, athletics log, or hackathons/competitions/volunteering | `src/content/about.ts` (`education`, `athletics`, `activities`); rendered by `src/components/About/TrackLog.tsx` and `src/components/About/ActivityLedger.tsx` |
| edit navigation or UI labels (EN / RO) | `src/content/ui.ts` |
| change the homepage cards, sentence or numbers | `src/content/reel.ts` |
| add a video to a homepage card | set `video` (a short muted clip) next to `image` on the card in `src/content/reel.ts` |
| edit the drawn pictures on the project cards of the homepage ring | `src/components/Scenes/` |
| replace the painted backdrops | `public/home/dusk-sky.webp` (behind the homepage ring) and `public/work/dusk-valley.webp` (Work hero), both 3840 px wide |
| add clips, articles or photos to the homepage ring, or add a project | `/admin` (see `docs/ADMIN.md`); it writes `src/content/data/reel.json` and `src/content/data/projects.json` |
| change the Intent Qualification search in the lab | `src/components/demos/Terminal.tsx`; the search itself is `src/lib/intent/engine.ts` (Romanian questions: `romanian.ts`); its data is rebuilt with `python scripts/build_intent_data.py <Intent-Qualification repo>` into `public/demos/intent/data.json` |
| adjust palette or spacing tokens | `src/design/tokens.css` |
| change typography | `src/app/globals.css` |
| edit the two tabs of the Interactive Lab (Intent Qualification search, DermaLens measured results) | `src/components/demos/` (`InteractiveLab.tsx`, `Terminal.tsx`, `DermaLensComingSoon.tsx`, `dermalens.ts`) |
| edit reactive interactions (`⌘K` search, Markdown view, roadmap book) | `src/components/Reactive/` |
| add project screenshots | place files in `public/projects/<slug>/` and set `exists: true` in `src/content/projects.ts` |

## Routes

- `/` · Home (card ring, sentence, numbers)
- `/work` · Shipped products as full cards with screenshots, research as smaller cards, the Interactive Lab (`#lab`; `?demo=<id>` opens a tab), other milestones
- `/work/[slug]` · Project page: header with the facts, gallery (each picture opens full size), results, previous and next project, contact band
- `/next` · The 2026–2028 roadmap as a book, one page per direction
- `/about` · opens with The Journey (`#journey`, `src/components/About/JourneyScene.tsx`: a Three.js mountain trail built in small steps by `journeyWorld.ts` once the page has loaded, then shown complete over a still picture; land and camera path in `journeyTerrain.ts`, frame pacing in `journeyPacing.ts`, shaders and the film pass in `journeyShaders.ts`; with reduced motion, or when the scene cannot be built, `journeyCinema.ts` shows one picture per chapter from `public/about/cinema` while the chapters of `src/content/journey.ts` scroll over it), followed by the Cinema Dossier bridge (`#dossier`), Capabilities Console (`#capabilities`), Timetronics Track & Field Log (`#track-log`), Arena & Community ledger (`#arena`: hackathons, competitions, volunteering, awards), and UBB/UniBuc education plates (`#education`)

## Interactions

ReelRing.tsx draws the homepage ring with CSS 3D transforms. It drifts slowly, pauses while a card is hovered or has keyboard focus and with the Pause button, and turns by drag, the arrow keys or the previous and next buttons. It does no work while it stands still or is off screen.

The header holds the logo, the three page links and, at its right end, the language switch. Work, Next, About and the project pages end with the contact band. The footer holds the page and profile links, Search and the Markdown view; the homepage has no footer, so its contact links and Search sit under the numbers.

RoadBook.tsx turns the roadmap into a two-sided page.

## Commands

```powershell
npm run dev       # local dev server
npx next typegen  # regenerate Next.js route types
npx tsc --noEmit  # TypeScript check
npm run lint      # ESLint
npm run build     # production build
```
