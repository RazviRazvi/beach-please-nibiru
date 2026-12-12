// Post-process the single-file build into a clean shareable artifact.
import { readFileSync, writeFileSync, renameSync, statSync, existsSync } from 'node:fs'

const src = 'share/index.html'
const out = 'share/crew-please-prototype.html'
let html = readFileSync(src, 'utf8')

// External references that are not inlined: drop them (the file must work offline / from email).
html = html
  .replace(/<link rel="manifest"[^>]*>\s*/g, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\s*/g, '')
  .replace(/<link rel="icon"[^>]*>/, () => {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='#050505'/><path d='M12 14h40L32 50z' fill='#00ff00'/></svg>`
    return `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(svg)}" />`
  })

const banner = `<!--
  Crew, Please! · Beach, Please! × NIBIRU · interactive prototype
  Single self-contained file: open in Chrome / Edge / Safari. No server or internet needed.
  #/        demo stage (two live phones)   #/app   phone app   #/admin   admin dashboard
  Demo data is stored in this browser's localStorage. Use the reset button in the top bar to start over.
-->
`
html = html.replace('<!doctype html>', '<!doctype html>\n' + banner)

writeFileSync(out, html)
if (existsSync(src)) renameSync(src, 'share/.index.tmp.html')
const mb = (statSync(out).size / 1024 / 1024).toFixed(2)
console.log(`✓ ${out} (${mb} MB)`)
