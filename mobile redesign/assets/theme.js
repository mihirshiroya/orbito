// Runs before first paint. The prototype viewer passes its settings through the frame name.
(() => {
  const root = document.documentElement
  const embedded = window.name.startsWith('orbito?')
  const options = new URLSearchParams(embedded ? window.name.slice(7) : '')
  let theme = options.get('theme')
  if (!theme) {
    try { theme = localStorage.getItem('orbito-theme') } catch {}
  }
  root.classList.toggle('dark', theme !== 'light')
  root.classList.toggle('embedded', embedded)
  window.orbito = { embedded, state: embedded ? options.get('state') || '' : location.hash.slice(1) }
})()

tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: Object.fromEntries(
        ['bg', 'sheet', 'card', 'raise', 'line', 'ink', 'mute', 'acc', 'on', 'soft', 'ok', 'warn', 'bad', 'bad-soft']
          .map((name) => [name, `var(--${name})`]),
      ),
      fontFamily: { sans: ['Inter', 'sans-serif'], display: ['Outfit', 'sans-serif'] },
      borderRadius: { tile: '28px', sheet: '36px' },
    },
  },
}
