/**
 * LUSHE MINDS, Pastel Color-Therapy Design System
 *
 * Rule: Each functional area of the app uses ONE consistent pastel tone
 * across all its screens (color therapy). Different sections use different pastels.
 */

export type Tone =
  | 'mint'
  | 'blush'
  | 'lavender'
  | 'peach'
  | 'sky'
  | 'butter'
  | 'rose'
  | 'sage'
  | 'cream'
  | 'dustyLilac'
  | 'apricot'
  | 'brand';

export interface ToneShades {
  /** Soft pastel base, cards, chips, backgrounds */
  base: string;
  /** Slightly deeper, button primary, active states */
  deep: string;
  /** Very soft tint, screen backgrounds within a section */
  wash: string;
  /** Border / divider within the tone */
  border: string;
  /** Text that reads well on the base tone */
  onBase: string;
}

const buildTone = (
  base: string,
  deep: string,
  wash: string,
  border: string,
  onBase = '#3D3B4B',
): ToneShades => ({ base, deep, wash, border, onBase });

export const tones: Record<Tone, ToneShades> = {
  mint:       buildTone('#CDEAC0', '#A8D89A', '#E8F5E2', '#B7DEA9'),
  blush:      buildTone('#FADADD', '#F4BEC3', '#FCECEE', '#F1C7CC'),
  lavender:   buildTone('#E6E0F8', '#CBBFF0', '#F1ECFB', '#D6CDF3'),
  peach:      buildTone('#FFDAB9', '#FFC493', '#FFEBD8', '#F7C7A0'),
  sky:        buildTone('#CDE7F0', '#A7D3E1', '#E4F1F6', '#B7DBE6'),
  butter:     buildTone('#FFF3B0', '#FCE682', '#FFFAD8', '#F5DE84'),
  rose:       buildTone('#F7CAC9', '#EDA9A7', '#FBE1E0', '#EDB4B2'),
  sage:       buildTone('#C7E3C0', '#A6CF9C', '#E3F1DF', '#B0D3A6'),
  cream:      buildTone('#FFF5E1', '#F7E7C0', '#FFFAEC', '#F0DFB7'),
  dustyLilac: buildTone('#D6C6E1', '#B9A4CB', '#EBE2F1', '#C2B0D2'),
  apricot:    buildTone('#FCD5B4', '#F5B98A', '#FDE7D3', '#EEBF97'),
  // Brand tone, warm coral primary mapped into the ToneShades shape so
  // existing <PastelButton tone="brand" ... /> and other tone-aware
  // components render in the new brand palette without any component
  // rewrites. White `onBase` because coral/olive are dark enough.
  brand:      buildTone('#FF7A4D', '#E85E31', '#FFF6E9', '#F7B199', '#FFFFFF'),
};

/** Semantic mapping, which section uses which tone */
export const sectionTone = {
  services: 'mint' as Tone,          // Services / Child Psychology vertical
  specialists: 'blush' as Tone,      // Specialists / Therapist area
  relational: 'lavender' as Tone,    // Relational Wellness vertical
  booking: 'peach' as Tone,          // Booking flow (Phase 3)
  chat: 'sky' as Tone,               // Chat feature
  voice: 'butter' as Tone,           // Voice call feature
  video: 'rose' as Tone,             // Video call feature
  success: 'sage' as Tone,           // Success / confirmations
  appBg: 'cream' as Tone,            // App background base
  ratings: 'dustyLilac' as Tone,     // Ratings & reviews
  notifications: 'apricot' as Tone,  // Notifications / reminders
};

export const colors = {
  // Core text tokens — shifted to warm palette on Dec-7 brand refresh.
  // Existing screens consume `colors.ink` / `colors.mist` / `colors.cloud`
  // directly, so updating these values gives an app-wide warm shift
  // without touching screen code.
  ink: '#3A2A1A',        // primary text — deep warm brown (was #3D3B4B)
  mist: '#7B4A2D',       // secondary text — warm brown (was #8C8A9A)
  cloud: '#FFFFFF',      // surface (unchanged — white cards on cream canvas)
  shadow: 'rgba(58, 42, 26, 0.08)',
  overlay: 'rgba(58, 42, 26, 0.35)',

  // Semantic tokens — new components should read these preferentially.
  background: '#FFF6E9',       // cream app canvas
  surface: '#FFFFFF',          // white card surface on cream
  surfaceAlt: '#FFF1DB',       // slightly warmer surface for alt rows
  textPrimary: '#3A2A1A',      // deep warm brown
  textSecondary: '#7B4A2D',    // warm brown
  textOnDark: '#FFF6E9',       // cream text on olive / coral chips
  border: '#E6DBC6',           // warm beige border

  primary: '#FF7A4D',          // coral — primary CTAs
  primaryOn: '#FFFFFF',
  primaryText: '#FFFFFF',      // alias
  secondary: '#4E6B15',        // olive — brand-dominant / secondary actions
  secondaryOn: '#FFF6E9',
  secondaryText: '#FFF6E9',    // alias
  heading: '#4E6B15',          // section headings / H1 / tab labels
  bodyWarm: '#7B4A2D',         // warm brown body copy
  accent: '#FFC82C',           // warm yellow accents
  surfaceWarm: '#FFF6E9',      // brand cream — card backgrounds (legacy alias)
  info: '#B8E1E3',             // soft blue-green callout
  success: '#4E6B15',          // olive
  warning: '#FFC82C',          // warm yellow
  error: '#FF7A4D',            // coral reads as "attention"
  danger: '#D14B2C',           // deeper coral for destructive actions
};

/**
 * Warm brand palette, used ONLY for LM Plus promotional elements and
 * brand hero sections (welcome, about). Pastel tokens continue to govern
 * all other screens. Do NOT use these as global replacements.
 */
export const brand = {
  olive: '#4E6B15',
  coral: '#FF7A4D',
  warmYellow: '#FFC82C',
  cream: '#FFF6E9',
  brown: '#7B4A2D',
  softBlueGreen: '#B8E1E3',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
};

export const shadow = {
  soft: {
    shadowColor: '#3D3B4B',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  card: {
    shadowColor: '#3D3B4B',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
};

export const font = {
  regular: 'PlayfairDisplay_400Regular',
  semibold: 'PlayfairDisplay_600SemiBold',
  bold: 'PlayfairDisplay_700Bold',
  extrabold: 'PlayfairDisplay_700Bold',
  // Sans-serif fallback, used for small UI labels / input fields where a serif looks awkward.
  sans: 'Nunito_600SemiBold',
  sansRegular: 'Nunito_400Regular',
  sansBold: 'Nunito_700Bold',
  // System fallbacks (used until fonts finish loading)
  fallback: undefined as unknown as string,
};

export const type = {
  display: { fontFamily: font.extrabold, fontSize: 32, lineHeight: 38, color: colors.ink },
  h1:      { fontFamily: font.bold,      fontSize: 26, lineHeight: 32, color: colors.ink },
  h2:      { fontFamily: font.bold,      fontSize: 20, lineHeight: 26, color: colors.ink },
  h3:      { fontFamily: font.semibold,  fontSize: 17, lineHeight: 22, color: colors.ink },
  body:    { fontFamily: font.regular,   fontSize: 15, lineHeight: 22, color: colors.ink },
  bodyMd:  { fontFamily: font.semibold,  fontSize: 15, lineHeight: 22, color: colors.ink },
  small:   { fontFamily: font.regular,   fontSize: 13, lineHeight: 18, color: colors.mist },
  price:   { fontFamily: font.extrabold, fontSize: 16, lineHeight: 20, color: colors.ink },
  chip:    { fontFamily: font.semibold,  fontSize: 12, lineHeight: 16, color: colors.ink },
};

export const theme = {
  tones,
  sectionTone,
  colors,
  spacing,
  radius,
  shadow,
  font,
  type,
};

export default theme;
