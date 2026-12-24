import { StyleSheet } from 'react-native'

export function homeColors(dark: boolean) {
  const bg = dark ? '#0b0b0b' : '#f7f7f5'
  return {
    dark,
    bg,
    sheet: bg,
    ink: dark ? '#f5f5f2' : '#151514',
    accent: dark ? '#ff702f' : '#ad3900',
    card: dark ? '#1d1d1d' : '#ffffff',
    raise: dark ? '#292929' : '#eeeeeb',
    line: dark ? '#333332' : '#dededb',
    muted: dark ? '#a5a5a1' : '#63635f',
    on: dark ? '#101010' : '#ffffff',
    ok: dark ? '#41cf84' : '#147646',
    warn: dark ? '#ffa15a' : '#aa5000',
    bad: dark ? '#ff7676' : '#bb3232',
    badSoft: dark ? '#391c1c' : '#ffe4df',
  }
}

function theme(dark: boolean) {
  const c = homeColors(dark)
  return {
    primary: c.accent,
    canvas: c.bg,
    background: c.bg,
    border: c.line,
    'text-primary': c.ink,
    'text-secondary': c.muted,
    surface: c.card,
    'surface-soft': c.raise,
  }
}
export const mobileTheme = { light: theme(false), dark: theme(true) }

export type Palette = ReturnType<typeof homeColors>
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'EntryDisplay',
    fontSize: 16,
    letterSpacing: -0.4,
    lineHeight: 22,
  },
  label: { fontFamily: 'InterMedium', fontSize: 14, lineHeight: 20 },
  small: { fontFamily: 'Inter', fontSize: 13, lineHeight: 19 },
  card: { padding: 16, borderRadius: 19, gap: 12 },
  sheet: {
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 18,
    paddingTop: 8,
    gap: 8,
  },
  button: {
    minHeight: 44,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  dock: {
    flexDirection: 'row',
    paddingHorizontal: 4,
    paddingVertical: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
})
