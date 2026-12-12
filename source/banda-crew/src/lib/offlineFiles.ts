/**
 * Opened straight from the disk (file://, the "Beach Please app.html" double-click), a browser refuses fetch() and
 * WebGL refuses pictures from other files. The BANDA build then loads offline-files.js first (see index.html), which
 * holds the map's data, 3D models and textures as base64 in window.__BANDA_FILES, keyed by their path next to the page.
 * This serves fetch() from it and gives the 3D map data: URLs for its textures. Over http nothing here is used.
 */
type Files = Record<string, string>
const W = window as unknown as { __BANDA_FILES?: Files }
const TYPES: Record<string, string> = {
  json: 'application/json', glb: 'model/gltf-binary', bin: 'application/octet-stream', wasm: 'application/wasm',
  js: 'text/javascript', webp: 'image/webp', png: 'image/png',
}
const typeOf = (k: string) => TYPES[k.split('.').pop() || ''] || 'application/octet-stream'

function keyOf(url: string): string | null {
  const files = W.__BANDA_FILES
  if (!files) return null
  try {
    const href = new URL(url, location.href).href.split(/[?#]/)[0]
    const base = new URL('.', location.href).href
    const k = href.startsWith(base) ? decodeURIComponent(href.slice(base.length)) : ''
    return k && k in files ? k : null
  } catch { return null }
}

/** A texture or picture path the 3D map can hand to WebGL: a data: URL when the page was opened from the disk. */
export function assetUrl(url: string): string {
  const k = keyOf(url)
  return k ? `data:${typeOf(k)};base64,${W.__BANDA_FILES![k]}` : url
}

if (W.__BANDA_FILES) {
  const real = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const k = keyOf(url)
    if (!k) return real(input, init)
    const bin = atob(W.__BANDA_FILES![k])
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return Promise.resolve(new Response(bytes, { status: 200, headers: { 'content-type': typeOf(k) } }))
  }
}
