/**
 * BANDA V11 (the final BANDA build, app/banda.html = source/mockups V10 + source/artist-filters) as the app.
 * The parts are V11's own scripts and styles, in V11's order; only three places were changed (each marked "CREW ·"):
 * the Map screen is the app's 3D map (./mapAdapter, in place of V11's canvas map part), on a phone the phone fills
 * the screen, and the design system's element resets leave the 3D map alone. The engine paints into #banda-root,
 * which main.tsx creates before importing this.
 */
import './parts/fonts.css'
import './parts/design-system.css'
import './parts/story-artist-filters.css'
import './crew.css'

import './mapBus'              // the app's "show on the map" buttons, before the engine starts
import './stickyFix'           // Safari: bars pinned to the bottom of a page, before the engine starts
import './mapAdapter'          // window.V6_MAP, before the engine looks for it
import './legacy'              // V11's scripts, run as classic scripts in V11's order
import './onboarding'          // CREW · the onboardings (design/onboarding), on top of the engine
