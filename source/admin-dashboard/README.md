# BANDA admin dashboard

One web app for the people running Beach, Please! and NIBIRU. Switch festival in the sidebar and the whole look changes with it.

## Run it

```bash
npm start
```

Then open http://localhost:5180. `npm start` installs what is missing and starts the app. After the first time, `npm run dev` is enough. In the Claude app, start the `admin` entry.

Other commands: `npm run build` (type-check and build), `npm run typecheck`, `npm run preview` (serve the build), `node tools/check-sim.ts` (check that every chart adds up to its total).

## Sections

| Section | What it shows |
|---|---|
| Overview | People active, check-ins, revenue, stories, groups and open reports with trends. The night's activity above the stage schedule, on one time axis. What needs attention. |
| Lineup | Planned crowd by stage and hour, most saved artists, clashes, every set |
| Tickets and revenue | Sales over time by type, every product, top-ups. Euro for Beach, Please!, lei for NIBIRU. |
| Community | Groups, Discover matches, wristband connects, chats, friend requests |
| Activities | Battle Pass (NIBIRU: Season Pass) levels, XP, tasks, games, the leaderboard with daily winners and prizes, Festival Wordle, story looks, artist filters |
| Artist content | Fan clips by review state and consent, posts, challenges, songs. Live or demo. |
| Safety | Reports to triage. Under 18 cases sit in their own queue without any personal detail. |
| Announcements | Write a push message for an audience, with a preview. Nothing is ever sent. |
| Admin | Who can open what, the team, the audit log |

Every table and chart exports to CSV. Each file says where its data came from.

## What is real and what is simulated

- **From the app:** both programmes (NIBIRU: all 74 days of the 2027 season), stages, set times, each festival's own products and prices, tasks, games, pass levels, story looks, artist filters, and the leaderboard's players, points and prizes. `tools/app-data.ts` reads them from the BANDA mockup each time the dashboard starts or is built. It never writes to the mockup. If the mockup can't be read, the last copy in `src/data/app-data.json` is used.
- **Live, when available:** clips, posts, challenges and songs from the `banda-app` server on port 8787. `tools/ugc-bridge.ts` only reads. It swaps fan names for made-up handles before they reach the browser, and passes on a picture only for clips the app marks as demo. If the server is off, the section shows demo data and says so.
- **Simulated:** every count, sale, trend, report, handle and team member. They come from a fixed seed (`src/sim/rng.ts`), so the numbers are the same on every start.
- **Simplified:** NIBIRU sales use the online price the app shows today. NIBIRU raises prices in steps, and some concerts are listed as "from", so real revenue would differ.

## The dashboard clock

NIBIRU opens at the app's own moment: Thursday 15 July 2027, 22:20, day 22 of 74. Beach, Please! opens on Saturday at 23:45, when there is something to show in every section. Choose "Same moment as the app" to match its mockup (Thursday 9 July, 18:40). Days run from 06:00 to 06:00.

## The leaderboard

It uses the same formula, seed and nicknames as the app, so both show the same ranking; only the app's own demo user is left out. Score flags and collected prizes exist only here and are simulated. Under 18 players have their own board and appear as a number, without their nickname. The prizes are proposals the festival has not confirmed.

## Not built

- No sign-in. Roles only show how access would work; they do not protect anything.
- Report decisions, prize changes, saved messages and the audit log stay in this browser. "Reset demo" in the footer clears them.
- Announcements can't be sent, and clips can't be approved from here.
- Live data needs `npm run dev` or `npm run preview`. A copy of `dist` on a plain web host shows demo data.

## Change it

`BANDA_MOCKUP` sets another mockup path and `BANDA_API` another banda-app address. Colours for both festivals and both themes are at the top of `src/styles.css`. The three chart colours in each set passed the colour-blindness and contrast checks, so check them again if you change them.

## Reports from the app

"Report a problem" in the BANDA app (bottom of Me) sends real reports here, to `/live/reports` (`tools/live-reports.ts`). They show at the top of Safety, with a red bar on every section while one is unanswered. The answers (handled, team sent, 112 called, closed) go back to the sender's phone. Reports hold no name: a four-character code matches the person to the report. They are kept in `data/live-reports.json`, which is git-ignored, and "Reset demo" deletes them.

This is a demo server on your own computer. A real festival needs a hosted one, with sign-in for admins.
