import './lib/offlineFiles' // first: opened from the disk, the map's files come from offline-files.js
import { Capacitor } from '@capacitor/core'
import { BRAND } from './assets'
import './fonts.css'
import './styles.css'

const native = Capacitor.isNativePlatform()
if (native) document.documentElement.classList.add('native')
document.documentElement.style.setProperty('--grain-url', `url(${BRAND.bpGrain})`)

// Offline festival map: the service worker serves cached map tiles when there is no signal.
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
}

if (location.hash.startsWith('#/admin')) {
  // the admin dashboard is still the React app
  Promise.all([import('react'), import('react-dom/client'), import('react-router-dom'), import('./App')]).then(([React, ReactDOM, { HashRouter }, { default: App }]) => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      React.createElement(React.StrictMode, null,
        React.createElement(HashRouter, { future: { v7_startTransition: true, v7_relativeSplatPath: true } }, React.createElement(App))),
    )
  })
} else {
  // The app: BANDA V11. On a phone and in the iOS app the phone fills the screen;
  // on a computer it shows the design's presenter view (controls bar + phone).
  // ?device / ?frame in the address force one or the other.
  const q = new URLSearchParams(location.search)
  const deviceMode = () =>
    q.has('device') || (!q.has('frame') && (native || window.matchMedia('(max-width: 600px)').matches))
  const html = document.documentElement
  const applyMode = () => html.classList.toggle('banda-device', deviceMode())
  applyMode()
  window.addEventListener('resize', applyMode) // registered before the engine's own resize listener
  const root = document.getElementById('root')!
  const banda = document.createElement('div')
  banda.id = 'banda-root'
  root.replaceWith(banda)
  import('./banda')
}
