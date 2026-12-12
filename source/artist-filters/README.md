# V11 · Main-stage artist filters

Adds one feature to the V10 mockup and removes nothing. The V10 file is never written to.

- `story_artist_filters.js`: reads each file's time and place, matches them against the Main Stage timetable and geofence, shows the suggestion card and the filter.
- `story_artist_filters.css`: the card and the three filters (INNA · Mirrorball, Yeat · Rage Bell, Travis Scott · Throwback Flames), plus a plain Spotlight filter for any other Main Stage act.
- `build.py`: writes `CTF_HACKSTAGE_FULL/mockups/banda_v11_festival_mockup.html`, which is V10 with these two parts added.

```bash
python3 build.py
```

The rule: a moment counts only when it was taken during a Main Stage set (5 minutes of grace either side) **and** inside the Main Stage geofence. A file with no time or no location never counts. The geofence coordinates are demo values. Travis Scott's 2024 set hour is approximate, because he went on about three hours late.

## Also in V11

- `nibiru.js`: NIBIRU's own tickets, extras, info pages, card top-up, Season Pass and tasks. Prices and facts were read on nibiru.net on 12 December 2026. Online prices rise in steps, so check them again before the app goes live.
- `build.py` also removes the "Live now" card from the home page, turns NIBIRU pink, and draws the step lists V10 left out of both check-in pages. The map's drawing code is not changed.
- `nibiru_season.js`: NIBIRU's 2027 season, 74 days from 24 June to 5 September, with the day slider. The programme is nibiru.net/calendar, read on 12 December 2026 (`nibiru_2027.json` is the extracted list). The sketch stands on Thursday 15 July 2027. The August 2026 nights are kept for the story's artist filters.
- `leaderboard.js`: the Games leaderboard (today and whole festival or season). Other players and all prizes are made up for the demo.
- `season_board.css`: styles for both.
- `splash.js`, `splash.css`: the opening screen, the festival's logo on black with a pulsating halo.
- `sos.js`, `sos.css`: Report a problem, at the bottom of Me. It sends to the admin dashboard on port 5180, so the dashboard must be running for a report to arrive. It never sends a name.
