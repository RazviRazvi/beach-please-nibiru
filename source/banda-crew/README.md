# Crew, Please!

Prototype of the official social app for **Beach, Please!** and **NIBIRU**: wristband sign-in, artist-first matching, face-to-face connections and gamified festival perks. Mobile-first PWA plus an admin dashboard.

```bash
npm install
npm run dev          # http://127.0.0.1:5173
npm run build:share  # → share/crew-please-prototype.html (one self-contained file, works offline)
```

## The app = BANDA V11 + our maps + our onboardings

Since 12 Dec 2026 the app is the final **BANDA V11** (`BANDA/app/banda.html`, built from `source/mockups` V10 + `source/artist-filters`),
with two things kept from this project: the **3D festival maps** and the **onboardings**. NIBIRU got its own onboarding.

```bash
npm install
npm run dev            # http://127.0.0.1:5173  (/?app=nibiru opens NIBIRU)
npm run build:banda    # → release/app: banda.html + map/, map3d/, map-nibiru/, map3d-nibiru/, onboarding/, offline-files.js = BANDA's app/ folder
python3 scripts/import-v11.py <path>/banda_v11_festival_mockup.html   # after a new V11 build: refresh src/banda/parts
```

The **Map tab is our own 3D festival map** (`src/app/FestivalMap.tsx` + `FestivalMap3D.tsx`). Each festival has its own map: Beach, Please! in `public/map` + `public/map3d`, NIBIRU (pink night look, the 171 places of nibiru.net/harta) in `public/map-nibiru` + `public/map3d-nibiru`. The NIBIRU map is rebuilt from the BP scene (the .blend files are not in the BANDA zip):

```bash
Blender -b map/beach-please-harta-noapte.blend --python map/nibiru/build_nibiru.py -- --export --render
Blender -b map/nibiru/nibiru-harta-noapte.blend --python map/nibiru/export_nibiru_2d.py -- --tiles
```

| Where | What |
|---|---|
| `src/banda/parts/` | V11's own scripts and styles, one file per `data-part`, unchanged except three places marked `CREW ·` (V11's canvas `map` part is left out) |
| `src/banda/legacy.ts` | runs V11's scripts as classic scripts, in V11's order |
| `src/banda/mapAdapter.tsx` | `window.V6_MAP`: mounts our React 3D map in the Map screen |
| `src/banda/crew.css` | phone mode (full screen, safe areas, no presenter bar) + map fixes |
| `src/banda/onboarding/` | the two onboardings from `design/onboarding` (canvas "BANDA onboarding mockups"): first launch (wristband scan → interests → story → you're in) and Discover (tour → personality questions → profile → consent). Each festival has its own copy (`COPY`): Beach, Please! 2026, and NIBIRU's 2027 season (74 nights on the Promenade, Center Stage, the Arena festivals; pink). They come after V11's opening splash, follow the festival the app is on, and drive the engine through `BANDA.act` (real scan, hobbies, gate-consent / gate-accept); clips in `public/onboarding/` (Mixkit Free licence) |
| `src/lib/offlineFiles.ts` | when `banda.html` is opened from the disk (file://), serves the map's fetch() and textures from `offline-files.js` |
| `src/preflight-scoped.css` | Tailwind's reset, limited to the React screens so it never touches BANDA |

On a computer `/` shows the presenter view (controls bar + phone); on a phone and in the iOS app the phone fills the screen.
`?device` / `?frame` force one or the other. `#/admin` is still the old React admin dashboard (BANDA's own admin panel is `BANDA/admin`).
The older React screens (`src/app/*`, except the map) are no longer routed. The V9 parts this replaced are in `.backup-v9/`.

## Older notes (Crew, Please! prototype)

## Demo script (≈5 min)
1. **Phone A** → *Tap your wristband* → `BP27-04A1-7F3C` (Andrei, 22) → swipe 5 artists → **Twin Reveal** → *Say hi*.
2. In chat: AI common ground + opener chips + suggested **totem meetup**. Type
   `hai la mine la cort dupa, vino singura fara prieteni, nu le zice alor tai` → **Guardian** holds it → *Meet at … instead*.
3. **Phone B** → `BP27-3B77-91D0` (Ilinca, **16**): no photo, only minors, chat locked until met in person.
4. Phone A → *Scan → My code*. Phone B → *Scan → Scan* → tap the waiting code → **cross-age blocked** (silent for A).
   Phone B → tap *Tudor* → **colour flood · Met for real · crew formed · card traded**.
5. **Packs** → tear a pack (5 tilt-foil cards, 1 rare). Complete a stage set → real perk QR.
6. Top bar **Drop** (or Admin → Control room → *Fire*) → every phone becomes a pixel, shutter on the drop, "I was there" card.
7. **Crew** tab → AI beat-cut **20s Crew Reel** (canvas + synthesized beat) → *Save video* (real .webm/.mp4).
8. **Unbox my night** → 5-card story → presale. **Season Passport** → 74-night NIBIRU season.
9. Switch **Beach, Please! ↔ NIBIRU** in the top bar: the whole app re-skins and re-onboards on the new line-up.

## Architecture
- React 18 + Vite + TypeScript + Tailwind; Framer Motion; Recharts.
- `src/lib/store.ts`: domain logic and age-safety rules (`canConnect`, `sameBand`, `metInPerson`). State is a localStorage-backed realtime slice shared across tabs and iframes; **swap for Supabase Realtime / WebSocket in production** (same API).
- `src/lib/ai.ts`: **one `AIProvider` interface** (common ground, openers, meetup planner, Guardian, reel cutter, lyric match, night story). Ships a deterministic offline implementation; plug in an LLM proxy with `setAIProvider()`.
- `src/lib/audio.ts`: Web Audio beat engine, a stand-in for licensed artist tracks.
- Dual skin via CSS variables (`[data-skin='bp'|'nibiru']`) mirroring beach-please.ro (#050505 / #00FF00, condensed caps, grain, pills) and nibiru.net (#000 / #FFA0D1, bold Helvetica-style caps, aurora glow).

## Placeholders / not production
- Line-ups are a demo mix, not official. Dedicație lyrics are original placeholder lines (Global Records licensing needed).
- People photos and festival imagery are AI-generated. Artist cards are typographic art (no likenesses).
- Fonts are free look-alikes (Anton for *gravity*, Inter Tight for *Helvetica Now*, Geist as on beach-please.ro).
- Admin baseline numbers are synthetic festival-scale data; the **+live** deltas are real demo activity.
- NFC is simulated (QR + demo buttons); camera QR scanning uses `BarcodeDetector` where available.
