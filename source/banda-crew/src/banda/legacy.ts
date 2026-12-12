/**
 * V11's scripts, exactly as in app/banda.html: each one runs as a classic (non-module, global-scope) script,
 * in the same order, so they see each other the way they do in the single file. V11's "map" part is left out:
 * ./mapAdapter provides window.V6_MAP (the app's own 3D map) instead.
 */
import icons from './parts/icons.js?raw'
import data from './parts/data.js?raw'
import nibiru from './parts/nibiru.js?raw'
import logic from './parts/logic.js?raw'
import media from './parts/media.js?raw'
import brandMedia from './parts/brand-media.js?raw'
import storyMedia from './parts/story-media.js?raw'
import nibiruSeason from './parts/nibiru-season.js?raw'
import views from './parts/views.js?raw'
import views2 from './parts/views2.js?raw'
import fx from './parts/fx.js?raw'
import lineup from './parts/lineup.js?raw'
import glitch from './parts/glitch.js?raw'
import groups from './parts/groups.js?raw'
import storyStudio from './parts/story-studio.js?raw'
import storyArtistFilters from './parts/story-artist-filters.js?raw'
import wordle from './parts/wordle.js?raw'
import gamesArcade from './parts/games-arcade.js?raw'
import sos from './parts/sos.js?raw'
import meetupBeacon from './parts/meetup-beacon.js?raw'
import splash from './parts/splash.js?raw'
import leaderboard from './parts/leaderboard.js?raw'
import deals from './parts/deals.js?raw'
import v12Ux from './parts/v12-ux.js?raw'
import guardianChat from './parts/guardian-chat.js?raw'
import engine from './parts/engine.js?raw'

const PARTS: [string, string][] = [
  ['icons', icons], ['data', data], ['nibiru', nibiru], ['logic', logic], ['media', media], ['brand-media', brandMedia],
  ['story-media', storyMedia], ['nibiru-season', nibiruSeason], ['views', views], ['views2', views2], ['fx', fx],
  ['lineup', lineup], ['glitch', glitch], ['groups', groups], ['story-studio', storyStudio],
  ['story-artist-filters', storyArtistFilters], ['wordle', wordle], ['games-arcade', gamesArcade], ['sos', sos],
  ['meetup-beacon', meetupBeacon], ['splash', splash], ['leaderboard', leaderboard], ['deals', deals], ['v12-ux', v12Ux],
  ['guardian-chat', guardianChat], ['engine', engine],
]

for (const [name, code] of PARTS) {
  const s = document.createElement('script')
  s.dataset.part = name
  s.text = code + `\n//# sourceURL=banda/${name}.js`
  document.body.appendChild(s) // an inline classic script runs right here, synchronously
}
