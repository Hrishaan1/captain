# Captain

A mobile-first, offline-ready team picker and draft board with a live-broadcast look. Add a list of players, split them into 2–6 fair teams, then run Draft Night pick by pick.

**Live app:** deployed link is added here once the first release is live.
**Source:** https://github.com/Hrishaan1/captain

## What it does

- **Quick roster entry:** type a name and press Enter, or paste a whole list (new lines, commas, semicolons, or tabs).
- **Fair teams:** give each player an optional 1–5 skill rating. When any rating exists, teams are balanced by average skill; otherwise the draw is a pure random shuffle.
- **Team size:** choose 2–6 teams. Team sizes differ by at most one player.
- **Captains:** pick captains yourself, or let Captain choose the highest-rated player on each team.
- **Reshuffle and lock:** draw again for a fresh result, or lock a team and redraw only the rest. Locked teams stay exactly as they are.
- **Saved rosters:** save a named list (for example `FTC 28874` or a class) on the device and load it back in one tap.
- **Copy and share:** copy the result as plain text, or use the phone's share sheet when one is available.
- **Draft Night:** a pick-by-pick snake draft reveal. Each captain picks in turn, the app tracks the order, and the pick log lets you jump back. Auto-advance can be paused, progress is saved if you leave, and a finished draft can be replayed.
- **Installable PWA:** add it to your home screen. After the first visit it works offline, including the sound effects, which are synthesized in the browser and off by default.
- **No backend:** no accounts, no tracking, no network calls. Players, rosters, and draft progress stay in `localStorage` on the device.

## Run locally

You need Node 20.19+ or 22.12+ (required by Vite 8).

```bash
npm install
npm run dev      # local dev server
npm test         # unit tests (25 tests)
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build
```

The icon PNGs in `public/` are generated from the SVG sources by `npm run icons` (this also runs before `dev` and `build`).

## How the draw works

- `src/lib/teams.ts` holds the draw logic. Chosen captains are seeded first, one per team in order.
- Teams without a chosen captain get the highest effective-rated player (or the first player when nobody is rated).
- **Skill mode:** unrated players count as the average rating of the rated players. Captain runs many randomized greedy starts, polishes each with swaps to reduce the variance of team averages, and keeps a balanced draw that differs from the previous one when possible.
- **Shuffle mode:** players are placed at random into equal-size teams, avoiding an exact repeat of the previous draw.
- **Draft Night order:** non-captain players are queued by effective rating, highest first. Teams pick in snake order (1→N, then N→1), so the weakest team from the previous round picks first in the next.

## Project layout

```
src/
  App.tsx              app state, draw handlers, dialogs, toasts
  screens/             DraftRoom, Board, Rosters
  components/          masthead, ticker, team cards, reveal overlay, Draft Night, dialogs
  lib/                 names, teams + draft logic, storage, sound, hooks
  styles/              base, room, board, overlay styles
  lib/*.test.ts        unit tests for names, teams, and storage
public/                icons and favicon
scripts/               icon generator
```

## Stack

Vite 8, React 19, TypeScript, plain CSS, `vite-plugin-pwa` (Workbox precache), and self-hosted Anton + Barlow + Barlow Condensed fonts via Fontsource.

## Deploy

The repo includes `vercel.json` with Vite build settings and cache headers for the service worker, manifest, and hashed assets. A push to `main` is ready to deploy on Vercel.
