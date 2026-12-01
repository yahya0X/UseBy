// Visual system: kitchen day-dot labels. Stainless ground, marker-black ink,
// and one sticker colour per weekday that carries meaning (the expiry day).

export const colors = {
  ground: '#F3F5F4',
  surface: '#FFFFFF',
  sunk: '#E6EAE8',
  line: '#CDD3D0',
  ink: '#111413',
  ink2: '#4A524F',
  ink3: '#68706D',
  ok: '#1E7A3F',
  danger: '#B42318',
  dangerWash: '#FDECEA',
  warn: '#C98A00',
  warnInk: '#7A5200',
  warnWash: '#FFF6DB',
  brand: '#F2C300',
  brandInk: '#3D3300',
  camera: '#0D0F0E',
  cameraPanel: '#222725',
} as const;

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export const dayColors: Record<DayKey, { bg: string; fg: string }> = {
  mon: { bg: '#1F5FD6', fg: '#FFFFFF' },
  tue: { bg: '#F2C300', fg: '#111413' },
  wed: { bg: '#D92B2B', fg: '#FFFFFF' },
  thu: { bg: '#7A4B2A', fg: '#FFFFFF' },
  // Friday and Saturday are a shade darker than typical sticker colours so the
  // small white label stays readable (at least 4.5:1 contrast).
  fri: { bg: '#1F7F3B', fg: '#FFFFFF' },
  sat: { bg: '#BA5400', fg: '#FFFFFF' },
  sun: { bg: '#111413', fg: '#FFFFFF' },
};

export const fonts = {
  regular: 'Archivo_400Regular',
  medium: 'Archivo_500Medium',
  semibold: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
  heavy: 'Archivo_800ExtraBold',
  display: 'ArchivoNarrow_700Bold',
} as const;

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;
export const gutter = 24;
