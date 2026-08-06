/**
 * LUSHE MINDS — Pastel Color-Therapy Design System (Web)
 * Mirrors /app/mobile/src/theme.ts
 */

const buildTone = (base, deep, wash, border, onBase = '#3D3B4B') => ({
  base, deep, wash, border, onBase,
});

export const tones = {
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
};

export const sectionTone = {
  services: 'mint',
  specialists: 'blush',
  relational: 'lavender',
  booking: 'peach',
  chat: 'sky',
  voice: 'butter',
  video: 'rose',
  success: 'sage',
  appBg: 'cream',
  ratings: 'dustyLilac',
  notifications: 'apricot',
};

export const colors = {
  ink: '#3D3B4B',
  mist: '#8C8A9A',
  cloud: '#FFFFFF',
  shadow: 'rgba(61, 59, 75, 0.08)',
  overlay: 'rgba(61, 59, 75, 0.35)',
};

export const CATEGORY_TONE = {
  parenting: 'lavender',
  self_care: 'mint',
  relationships: 'butter',
  kids_behavior: 'sky',
  general: 'cream',
};

export const FORUM_CATEGORIES = [
  { key: 'parenting', label: 'Parenting' },
  { key: 'self_care', label: 'Self-Care' },
  { key: 'relationships', label: 'Relationships' },
  { key: 'kids_behavior', label: 'Kids Behavior' },
  { key: 'general', label: 'General' },
];
