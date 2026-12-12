/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        surface2: v('surface2'),
        surface3: v('surface3'),
        accent: v('accent'),
        accentfg: v('accent-fg'),
        accent2: v('accent2'),
        accent3: v('accent3'),
        gold: v('gold'),
        danger: v('danger'),
        ok: v('ok'),
        fg: v('fg'),
      },
      fontFamily: {
        display: 'var(--font-display)',
        body: 'var(--font-body)',
      },
      borderRadius: { card: 'var(--radius-card)' },
    },
  },
  // preflight is in src/preflight-scoped.css, limited to the React screens, so the BANDA app keeps its own reset
  corePlugins: { preflight: false },
  plugins: [],
}
