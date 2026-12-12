import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build:share` → one self-contained HTML file (app + admin + all images/fonts inlined).
// `npm run build:banda` → release/app: banda.html (code, styles and pictures inlined) + the map, 3D and onboarding
//                         files next to it, plus offline-files.js for opening it straight from the disk.
const share = process.env.SHARE === '1'
const banda = process.env.SHARE === 'banda'

export default defineConfig({
  plugins: [react(), ...(share || banda ? [viteSingleFile({ removeViteModuleLoader: true })] : [])],
  base: './',
  server: { host: '127.0.0.1', port: 5173 },
  build: share
    ? { outDir: 'share', assetsInlineLimit: 100_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 100_000, copyPublicDir: false }
    : banda
      ? { outDir: 'release/app', emptyOutDir: true, assetsInlineLimit: 100_000_000, cssCodeSplit: false, chunkSizeWarningLimit: 100_000, copyPublicDir: true }
      : {},
})
