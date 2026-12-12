# BANDA design language

BANDA has to read as part of the same family as beach-please.ro, the official Beach, Please! app and nibiru.net. The values below were taken from those sites' own stylesheets (December 2026).

## Beach, Please!

| Token | Value | Source |
|---|---|---|
| Background | `#050505` | `--bp-bg` |
| Surfaces | `#0C0D0C` / `#161816` / `#232523` | `--bp-surface*` |
| Text | `#FFF`, 66% white, 48% white | `--bp-label*` |
| Edges | 9% and 14% white | `--bp-edge*` |
| Accent | `#00FF00` with black ink | `--bp-green` |
| Secondary | magenta `#E24CF8`, gold `#FFC94D`, red `#FF453A` | site tokens |
| Depth | inset 1px top highlight, inset bottom shade, long soft drop | `--bp-depth` |
| Easing | `cubic-bezier(.23,1,.32,1)` | `--bp-ease` |
| Radii | pills everywhere, cards 18–22px | computed styles |

- **Type:** the site uses "Gravity", a tall, ultra-condensed poster grotesk, all caps and tightly leaded. The app uses **Anton** as the open stand-in, with **Geist** for UI text (the site's UI font, open source).
- **Imagery:** night photos in a **thermal / night-vision green** grade, and artist cards with green or red light bursts.
- **Motifs:**
  - the green **ticker bar** with **▼** separators
  - the green **▼ triangle** under the wordmark
  - **magenta upside-down triangles** behind portraits (official app)
  - countdown tiles (`01 DAYS 07 HRS`)
  - big condensed headlines where one word switches to green ("THE WORLD'S **LARGEST**")
  - film grain

## NIBIRU

| Token | Value | Source |
|---|---|---|
| Background | `#000` | `--background` |
| Cards | `#111`, `#0A0A0A` | `--card`, `--nibiru-card-dark` |
| Separator | `#242424` | `--nibiru-separator` |
| Text | `#FFF`, 75% and 55% white | computed |
| Accent | candy pink `#FFA0D1` / `#FF93D9`, black ink | `--primary`, `--border` |
| Secondary | sky `#BCE7FF`, lilac `#C1A5FC`, gold `#DDBB63`, green `#74CA3B` | site tokens |
| Gradient | pink `rgb(255,120,190)` → lilac `rgb(160,120,220)` → blue `rgb(110,160,255)` | promo bars |
| Radii | 24px frames, 12–16px cards, pills | `--radius` |
| Easing | `cubic-bezier(.16,1,.3,1)` | `--ease-out-expo` |

- **Type:** the site uses "Helvetica Now Display", bold, uppercase, with slightly negative tracking. The app uses **Inter Tight** as the open stand-in, for both display and UI.
- **Imagery:** aerial night shots of the resort (neon rides, Ferris wheel, glowing pink spheres), with a pink fade at the bottom of cards.
- **Motifs:**
  - two-tone headings (first line pink, the rest white)
  - a pink-dot eyebrow (`● DROP · DOAR PE NIBIRU.NET`)
  - black pill buttons with an arrow `→` (pink when primary)
  - grey venue chips (`NIBIRU ARENA`)
  - pink `-20%` badges
  - big boxed countdown digits
  - the ringed-planet logo mark

## Rules for BANDA

1. The festival switch swaps the whole skin, type included. Nothing is shared except the layout.
2. Only one accent per screen. Secondary colours are for small moments: a badge, a triangle, a gradient.
3. Story templates use the same tokens, type and motifs, so a story posted from BANDA looks like it came from the festival's own account.

## Decision: NIBIRU is pink

NIBIRU uses nibiru.net's candy pink everywhere: the app (`#FFA0D1` dark, `#FF93D9` fill with `#BE185D` text on the light theme) and the story templates. The V8 mockup had kept NIBIRU cyan (`#52EFFF`) so that pink could mean "you" on the map (V7_brand_art_direction.md). In BANDA, on NIBIRU, "you" is a map-blue dot instead (`#2F7BFF` dark, `#1F5FE0` light). Beach, Please! keeps the mockup's green, and its pink "you".

Where: `src/brand.css` overrides the NIBIRU tokens (the mockup stylesheet is untouched); `public/mockup/map.js` has the NIBIRU accent and a NIBIRU beacon, each change marked "BANDA app".

## Official logos (public/brand)

Never redraw a festival logo. These are the files the festivals serve on their own sites, used unmodified:

| File | What | Source |
|---|---|---|
| `bp-logo.svg` | Beach, Please! logo, vector | `https://beachpleaseapp.b-cdn.net/site/bplogo.svg` (beach-please.ro's icon link) |
| `bp-logo-tight.svg` | the same file, with only its `viewBox` cropped to the artwork | made from `bp-logo.svg` |
| `bp-logo.webp` | Beach, Please! logo, raster | `https://beachpleaseapp.b-cdn.net/site/logo.webp` (the site header) |
| `bp-app-icon.png` | the official app icon, 1024 px | `https://beach-please.ro/app-icon.png` |
| `nibiru-logo-current.svg` | NIBIRU logo, vector, `currentColor` | the header `<svg>` of nibiru.net, copied byte for byte |
| `nibiru-logo.svg` / `nibiru-logo-black.svg` | the same, filled white / black | made from `nibiru-logo-current.svg` |
| `nibiru-planet.webp` | NIBIRU's planet icon | `https://beach-please.b-cdn.net/NIBIRU%20planet%202.webp` (nibiru.net's icon link) |

Where they appear: the guest home hero, the wristband card (Me), and the story templates (Night Vision and Official App corners, the Drop and Promenada headers, both outros).

## Official photos (public/photos)

Venue, stage and crowd pictures come from the festivals' own sites, cropped to each slot's shape (no other edits). `public/photos/official.js` points the mockup's picture keys at them, so the mockup's media file is untouched. Pictures that stand for people in the app (profiles, crews, avatars) stay the mockup's own, so no real festival-goer appears as someone they are not.

| Slot | Shows | Source |
|---|---|---|
| `photo_bp_wide` | Main stage and crowd (BP home hero) | `beach-please.ro/images/home/stage-crowd.webp` |
| `photo_bp_1` | Essence stage | `beachpleaseapp.b-cdn.net/site/about/essence.jpg` |
| `photo_bp_2` | Main stage at night, fireworks | `beachpleaseapp.b-cdn.net/site/about/main stage  night.jpg` |
| `photo_bp_3` | The Ferris wheel at night | `beachpleaseapp.b-cdn.net/site/about/roata noapte.jpg` |
| `photo_bp_4` | Stage with fireworks | `beach-please.ro/images/home/fireworks-bw.webp` |
| `photo_set_2` | The crowd | `beachpleaseapp.b-cdn.net/site/about/public.jpg` |
| `photo_set_5` | The site from above at night | `beachpleaseapp.b-cdn.net/site/IMG_7925 (1) (1).webp` |
| `photo_nibiru_4` | Promenada at golden hour, the NIBIRU sphere (NIBIRU home hero) | `nibiru.net/promenada/recap-2026/promenada_10_drone_golden_hour.webp` |
| `photo_nibiru_1` | The resort at night | `nibiru.net/about/view-night.webp` |
| `photo_nibiru_2` | The amusement park at sunset | `cdn.nibiru.net/assets/locations/cards/amusement-park.webp` |
| `photo_nibiru_3` | NIBIRU Arena | `cdn.nibiru.net/assets/locations/cards/nibiru-arena.webp` |
| `photo_nibiru_wide` | Center Stage lasers from above | `nibiru.net/promenada/recap-2026/promenada_07_drone_night_lasers.webp` |
