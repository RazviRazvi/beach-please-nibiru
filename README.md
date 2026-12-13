# Beach, Please! & NIBIRU — Festival Companion Apps + Vision AI Admin Panel

An all-in-one **plug-and-play** dual-festival ecosystem built for **Beach, Please! 2026** and **NIBIRU 2027** (Costinești, Romania) — combining two offline-capable mobile festival apps (3D interactive festival maps, partner Deals & Battle Pass XP, AI Night Stories, Discover Groups & People, Meetup Beacons, and real-time **Guardian AI** chat safety) with a unified Operations Admin Panel featuring a real **YOLO11s-Pose + ByteTrack Computer Vision ("Vision AI")** auto-tracking 9:16 Artist Moments studio and live Control Room Safety alerts.

> **100% Plug-and-Play — Zero `npm install`, Zero API Keys, Zero Internet Required.**  
> Prebuilt mobile apps (`app/`), prebuilt admin dashboard (`admin/site/`), and all 4 pre-tracked YOLO11s-Pose stage clips (`admin/site/cv/`) are included in the repository. Only **Node.js 20+** is required to launch everything locally.

---

## Quick Start (Plug & Play)

```bash
git clone https://github.com/RazviRazvi/beach-please-nibiru.git
cd beach-please-nibiru
node start.mjs
```

Or double-click:
- **macOS:** `Start on Mac.command`
- **Windows:** `Start on Windows.bat`

That immediately launches both the Mobile Apps and the Admin Panel (plus the live Safety & Meetup Beacon bridge) on localhost:

| Surface | Local URL |
|---|---|
| **Beach, Please! Mobile App** | http://localhost:5190/ |
| **NIBIRU Mobile App** | http://localhost:5190/?app=nibiru |
| **Beach, Please! Admin Panel (Vision AI)** | http://localhost:5180/#/bp/vision |
| **NIBIRU Admin Panel (Vision AI)** | http://localhost:5180/#/nb/vision |

> To start without auto-opening browser tabs: `node start.mjs --no-open`

---

## What's Inside

### 1. Mobile Companion Apps (`Beach, Please!` & `NIBIRU`)
- **Instant Wristband Entry (Zero Start Onboarding):** Opens straight from the festival logo splash into **Tap your wristband** with **Scan wristband** and **Buy tickets** — scanning your wristband jumps straight into the live app.
- **Interactive 3D & 2D Offline Festival Maps:** Dedicated Three.js 3D festival grounds (with Leaflet 2D fallback) for both **Beach, Please!** and **NIBIRU** (171 mapped locations), unified multi-touch pinch-to-zoom & swipe-over-marker gesture engine, search, category filters, GPS locate, `+`/`−` controls, and **Show the way** routing.
- **Activities — Battle Pass, Night Story, Games & Partner Deals:**
  - **Partner Deals Tab:** Festival partner brands (**Sephora `-10 lei`**, **KFC**, **Lidl**, **Banca Transilvania**, **eMAG**, **Red Bull**, **Bershka**, **Mega Image**) with discounts under each logo, Battle Pass **`+XP` badges** in the top-right corner of each logo, and clickable brand product pages that issue voucher codes and award live Battle Pass XP.
  - **AI Night Story Studio:** **Yeat**-first artist themes on Beach, Please!, receipt/recap cards, and a 2-option Instagram publishing selector (**Post directly in Instagram App — Full Organic Reach** vs **Auto-post via Instagram API**).
- **Discover — Groups First & People:**
  - **Groups** is the first and default Discover tab (styled in Beach, Please! neon green), paired with **People** matching by saved sets and vibe.
  - Streamlined consent flow straight into live Discover with zero extra intermediate confirmation screen.
- **Chats, Meetup Beacons & Guardian AI Chat Safety:**
  - **Guardian AI Real-Time Safety Agent (EN + RO):** Automatically screens every message in real time. Flags borderline hostility inline (Level 1) and automatically **pauses & locks the thread** on escalation or critical threats/scams/harassment/underage risk (Level 2), rendering an Intervention Card and dispatching a live alert (`kind: "guardian"`) straight to the Admin Panel **Safety** Control Room.
  - **Clickable Chat Profile & Reporting:** Tapping the top-left profile in any chat opens the profile sheet (shared artists, verified wristband status, group members) with a **Report this chat** flow that dispatches live `chat_report` alerts to festival safety staff.
  - **Live Meetup Beacons:** Agreed meeting points pin onto the 3D map and sync unique beacon colors across devices via `admin/beacons.mjs`.
- **Profile (`Me`):** Wristband QR, **Battle Pass reward balance** with on-site **Top-Up Booth finder** (physical wristbands are loaded/exchanged in person at festival booths, with no in-app top-up), **Festival Info & Guide** directly above **Preferences**, and theme/age-band toggles.

---

### 2. Unified Admin Panel (`Vision AI` & `Control Room`)
- **#1 Vision AI — Computer Vision Artist Moments Studio (Default Route):**
  - Powered by a real **YOLO11s-Pose + ByteTrack + Kalman Virtual Camera** pipeline (`source/admin-dashboard/tools/cv_track.py`), not hardcoded keyframes.
  - **Aligned Dual-Viewport Studio:**
    - **Left — 16:9 Stage Monitor:** Live stage video overlaid with 17-keypoint neon pose skeleton, corner brackets, bounding boxes, velocity telemetry, head-lock reticle, audio pulse, and click-to-re-lock target switching.
    - **Right — 9:16 Phone Preview:** Flush-aligned **clean end-product vertical reel** (no skeleton/boxes on the phone preview by default, with optional `With CV HUD` diagnostic toggle).
    - Starts paused at `00:00.00` with a centered **Play Preview** control so operators/presenters control playback precisely.
  - **4 Pre-Tracked 10-Second Stage Clips (Down Below in Order):**
    1. `1/4` **Yeat & EsDeeKid** — *4 Raws / Monëy so big · Live in LA* (`99%` lock)
    2. `2/4` **Lil Baby** — *Drip Too Hard · LIVE @ Beach, Please! 2025* (`100%` lock)
    3. `3/4` **Ken Carson** — *ss · LIVE @ Beach, Please! 2025* (`99%` lock)
    4. `4/4` **5GANG** — *SOS · LIVE @ Beach, Please! 2024* (`100%` lock)
  - **Direct Instagram Publishing:** Export clean 1080×1920 `.MP4`, record live 9:16 canvas, or publish via **Post in Instagram App (Full Reach)** (avoids Graph API reach throttling) vs **Auto-Post via Instagram API**.
- **#2 Safety Control Room (Live Bridge):**
  - Receives live **SOS**, **Guardian AI · Chat stopped**, and **Chat user reported** incidents in real time from the mobile app (`POST /live/reports`), with priority triage, team dispatch, and live status sync back to the user's phone.
- **Full Festival Operations Suite:** Overview, Lineup, Tickets, Community, Activities, Artists, Announcements, and Admin controls for both **Beach, Please!** and **NIBIRU**.

---

## Testing Guardian AI Live (App → Admin Panel)

1. Run `node start.mjs` and open both http://localhost:5190/ (App) and http://localhost:5180/#/bp/safety (Admin Safety).
2. In the mobile app, scan your wristband, open **Chats**, and open any conversation.
3. Try typing a Level 1 warning phrase (e.g., `"shut up idiot"`) to see **Guardian AI · Flagged**, then a second strike or a Level 2 critical phrase (e.g., `"send money scam"` or `"kill"`):
   - Guardian AI immediately **blocks & stops the chat**, locks the composer, and displays the **Intervention Card** with a live Control Room reference code.
   - The incident appears live at the top of **Admin Panel → Safety** with a glowing **Guardian AI** badge.

---

## Repository Structure

```text
.
├── start.mjs                    # Zero-dependency Node 20+ server (App :5190 + Admin :5180 + live APIs)
├── Start on Mac.command         # One-click macOS launcher
├── Start on Windows.bat         # One-click Windows launcher
├── Beach Please app.html        # Direct launcher for Beach, Please! app
├── NIBIRU app.html              # Direct launcher for NIBIRU app
├── app/                         # Prebuilt plug-and-play mobile apps (banda.html + 3D maps + offline assets)
├── admin/
│   ├── site/                    # Prebuilt plug-and-play Admin Panel + all 4 tracked CV clips in cv/
│   ├── reports.mjs              # Live Safety & Guardian AI alert bridge (/live/reports)
│   └── beacons.mjs              # Live Meetup Beacon color coordinator
└── source/
    ├── rebuild.sh               # Full mobile app rebuild pipeline (artist-filters -> banda-crew -> app/)
    ├── artist-filters/          # V11/V12 app modules (deals, v12_ux, guardian_chat, story filters, splash, sos, beacons)
    ├── banda-crew/              # Vite + React + Three.js 3D Map + Leaflet 2D Map + Onboarding shell
    ├── admin-dashboard/         # Vite + React + TypeScript Admin Panel + Vision AI HUD + Python YOLO11s-Pose pipeline
    ├── mockups/                 # Base V10 festival mockup template
    └── banda-app/               # Earlier Artist Studio prototype
```

---

## Developer Rebuild Commands

Only needed if you modify code inside `source/`:

```bash
# Rebuild the Mobile Apps (source/artist-filters + source/banda-crew -> app/)
sh source/rebuild.sh

# Rebuild the Admin Panel (source/admin-dashboard -> admin/site/)
cd source/admin-dashboard
npm install
npm run build
rsync -a --delete dist/ ../../admin/site/
```

To run the Computer Vision tracker on any new 16:9 stage video (requires Python 3.10+, `ultralytics`, `opencv-python`, `ffmpeg`):

```bash
python3 source/admin-dashboard/tools/cv_track.py \
  --video your_stage_clip.mp4 \
  --start 0 --duration 10 \
  --out-dir source/admin-dashboard/public/cv \
  --slug custom \
  --artist "Artist Name" \
  --title "Track Title · LIVE" \
  --clean-reel
```

---

## Demo & Media Notes

- Demo data, sales numbers, and seeded reports are simulated for hackathon/prototype demonstration, and the Admin Panel has no login barrier so reviewers can explore freely.
- "Call 112" explains emergency calling without dialing.
- Festival logos are used with festival approval; stage clips and artist imagery are included strictly for prototype demonstration.
