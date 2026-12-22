import { StyleSheet } from 'react-native'
import brand from './brand.json'

export function homeColors(dark: boolean) {
  const base = dark ? brand.dark : brand.light
  return {
    dark,
    ink: base['text-primary'],
    accent: base.primary,
    bg: dark ? '#000000' : '#e3edef',
    sheet: dark ? '#111414' : '#f9fcfc',
    card: dark ? '#1c2020' : '#eaf2f4',
    raise: dark ? '#2a2f2f' : '#ffffff',
    line: dark ? '#2f3535' : '#d0e0e3',
    muted: dark ? '#b0b6b6' : '#4f666b',
    on: dark ? '#0d0d0d' : '#ffffff',
    ok: dark ? '#4ade80' : '#15803d',
    warn: dark ? '#fb9a5b' : '#b4470c',
    bad: dark ? '#f87171' : '#b91c1c',
  }
}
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
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: 'EntryDisplay', fontSize: 18, lineHeight: 24 },
  label: { fontFamily: 'InterMedium', fontSize: 14, lineHeight: 20 },
  small: { fontFamily: 'Inter', fontSize: 13, lineHeight: 19 },
  card: { padding: 16, borderRadius: 28, gap: 12 },
  sheet: {
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 16,
    paddingTop: 20,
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
    marginHorizontal: 16,
    flexDirection: 'row',
    gap: 4,
    padding: 6,
    backgroundColor: '#2a2f2f',
    borderRadius: 99,
    shadowColor: 'black',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
})
