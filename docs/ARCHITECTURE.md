# Architecture

A personal site built with Next.js (App Router), GSAP and Lenis. The homepage is told as a
100 m race; each project has a story page that opens with a results sheet.

The rule that keeps it easy to change: **every kind of change has one place.**

## Where to change what

| I want to…                              | Edit                                                        |
| --------------------------------------- | ----------------------------------------------------------- |
| change a word, a fact or a number       | `src/content/`                                              |
| add a project                           | a new file in `src/content/projects/`, then add it to `index.ts` there |
| change a colour, the gutter or easing   | `src/design/tokens.css`                                     |
| change a typeface                       | `src/design/fonts.ts`                                       |
| reorder the homepage                    | `src/app/page.tsx`                                          |
| change how a section looks              | that section's `*.module.css`                               |
| change how a section animates           | that section's `*.motion.ts`                                |
| tune the lane field in the hero         | `settings` in `src/components/LaneField/field.ts`           |
| move or reshape the contour maps        | the `ContourField` props in Bridge and Finish               |
| rename a section in the status bar      | that section's `data-status` attribute                      |

## Layout

```
src/
├─ app/           Routes. Thin: they pick sections and pass content.
├─ content/       All words and facts. No JSX, no styling.
│  └─ projects/   One file per project. index.ts sets the order.
├─ design/
│  ├─ tokens.css  CSS variables: colours, gutter, easing, motion switch.
│  └─ fonts.ts    The four typefaces and their CSS variables.
├─ sections/      One folder per page section.
│  └─ Hero/
│     ├─ Hero.tsx          markup
│     ├─ Hero.module.css   styles
│     └─ hero.motion.ts    animation
├─ components/    Pieces used by more than one section, or self-contained widgets.
└─ motion/        GSAP setup, the useMotion hook, smooth scrolling.
```

## Conventions

**Content.** Components never contain copy that belongs to Darius's story: they read it from
`@/content`. Lines marked `TODO` need a fact only he can give. Optional fields (`availability`,
`cv`, a project's `metrics`) hide their UI while empty.

**Design tokens.** The palette is Moss Terminal, a dark theme. Tokens are named by role, not by
colour: `--bg`, `--surface`, `--fg`, `--muted`, `--line`, `--line-strong`, `--signal` (the
lichen accent), `--on-signal` and `--rust`. Components use these and never hardcode colours.
Two exceptions, both commented where they occur: each project carries its own `accent` in its
content file (set as `--accent` on its card and page; keep it at 4.5:1 or more against `--bg`),
and `app/opengraph-image.tsx` repeats the colours because it renders outside the page.

**Textures.** `ContourField` draws a still topographic map behind a section from a seed; the
grain over the whole page is `body::after` in `globals.css`.

**Fonts.** Four roles, four variables: `--font-display` (headlines), `--font-body` (reading
text), `--font-mono` (the `.mono` label class) and `--font-timing` (the `.timing` class, for
times and measured results only). The body face has a single weight, so body text is never bold.

**Sections.** Each section is a client component with three files. The component holds markup
only and calls `useMotion(sectionMotion)`, which returns the ref for its root element. Elements
that are animated are marked with `data-*` attributes, and the motion file selects them by
those attributes, scoped to the section root.

**Motion.** Animation is opt-in:

- `*.motion.ts` files register everything inside `gsap.matchMedia()` using the queries exported
  from `src/motion/gsap.ts` (`MOTION`, `MOTION_WIDE`, `MOTION_NARROW`). With reduced motion
  nothing runs and the CSS shows a plain reading flow.
- Pinned, scroll-driven layouts only run on wide screens.
- CSS transitions multiply their duration by `var(--motion)`, which is `0` unless the visitor
  has no reduced-motion preference.
- The lane field draws straight, still lines under reduced motion and pauses when off screen.

## Commands

```powershell
npm run dev     # dev server
npm run lint    # ESLint
npx tsc --noEmit  # typecheck
npm run build   # production build
```

Set `NEXT_PUBLIC_SITE_URL` in the deployment so the sitemap, robots file and social preview
use the real address.
