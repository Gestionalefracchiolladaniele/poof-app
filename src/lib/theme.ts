/**
 * POOF theme — single source of truth for colors, radii, typography.
 *
 * Every value here is extracted VERBATIM from the design mockups:
 *   - design siga/mascotte-cig.html
 *   - design siga/paywall-cig.html
 *
 * Do not invent or approximate values. If a color isn't in the mockups,
 * derive it explicitly and leave a comment.
 *
 * Direction: dark amber / speakeasy. Internal content cards stay WHITE.
 */

/** Raw palette — exact hex/rgba from the HTML mockups. */
export const palette = {
  // ── Backgrounds (dark amber) ──
  bgOuter: '#08050A', // paywall body (deepest)
  bgPrimary: '#16100A', // phone gradient mid
  bgMid: '#241A0C', // phone gradient start
  bgDeep: '#0E0906', // phone gradient end
  bgMascot: '#0F0A06', // mascotte-cig page bg
  cardDarkStart: '#1E1810', // bottom card gradient start
  cardDarkEnd: '#161108', // bottom card gradient end
  island: '#060402', // notch / island

  // ── Gold (primary accent) ──
  gold: '#D4AF5A',
  goldLight: '#F8E898',
  goldDark: '#A88828',
  goldCtaStart: '#E0BC60', // CTA button gradient
  goldCtaEnd: '#B89030',
  onGold: '#100A02', // text/icon on gold surfaces

  // ── Ember (lit tip / danger) ──
  emberDark: '#CC1800',
  ember: '#FF4E0C',
  emberLight: '#FFBE50',
  emberTop: 'rgba(255,210,80,0.45)', // bright top of ember

  // ── Filter / cork ──
  filterLight: '#E8A865',
  filter: '#CC8038',
  filterDark: '#8C5018',

  // ── Cigarette body (white cylinder gradient) ──
  bodyWhite: '#FFFFFF',
  bodyWhite2: '#F9F5EF',
  bodyWhite3: '#EDE5D8',
  bodyWhite4: '#D4C8B4',

  // ── Text ──
  textOnDark: '#F5EED8',
  textOnDarkMuted: 'rgba(245,238,216,0.55)', // POOF_PLAN canonical muted
  textOnCard: '#2C1E0C', // text on white cards

  // ── Intensity scale (craving 1-5) ──
  intensityLow: '#7FB069',
  intensityMid: '#E8B04A',
  intensityHigh: '#E05C5C',

  // ── Pure white card surface (internal content cards) ──
  card: 'rgba(255,255,255,0.95)',
} as const;

/** Gold glow tints used across hero auras, labels, perk dots, borders. */
export const goldGlow = {
  a22: 'rgba(212,175,90,0.22)', // hero aura inner
  a20: 'rgba(212,175,90,0.20)', // card top border
  a14: 'rgba(212,175,90,0.14)', // label bg
  a12: 'rgba(212,175,90,0.12)', // perk dot bg
  a09: 'rgba(212,175,90,0.09)', // selected plan bg
  a32: 'rgba(212,175,90,0.32)', // label border
  a25: 'rgba(212,175,90,0.25)', // perk dot border
  a30: 'rgba(212,175,90,0.30)', // CTA shadow
  a95: 'rgba(212,175,90,0.95)', // label text
} as const;

/** Muted text-on-dark opacities used in the mockups. */
export const textMuted = {
  m68: 'rgba(245,238,216,0.68)', // perk text
  m55: 'rgba(245,238,216,0.55)', // canonical muted
  m45: 'rgba(245,238,216,0.45)', // card sub
  m42: 'rgba(245,238,216,0.42)', // plan desc
  m30: 'rgba(245,238,216,0.30)', // legal
} as const;

/** Multi-stop gradients (top → bottom or left → right as noted). */
export const gradients = {
  /** Phone/page background, 160°. */
  bg: {
    colors: ['#241A0C', '#16100A', '#0E0906'] as const,
    locations: [0, 0.5, 1] as const,
  },
  /** Bottom content card, 160°. */
  cardDark: {
    colors: ['#1E1810', '#161108'] as const,
    locations: [0, 1] as const,
  },
  /** Hero aura — radial, gold → transparent. */
  heroAura: {
    colors: ['rgba(212,175,90,0.22)', 'rgba(180,110,20,0.10)', 'transparent'] as const,
    locations: [0, 0.4, 1] as const,
  },
  /** CTA button, 135°. */
  cta: {
    colors: ['#E0BC60', '#B89030'] as const,
    locations: [0, 1] as const,
  },
  /** Gold band / badge, 135°. */
  goldBand: {
    colors: ['#F8E898', '#D4AF5A', '#A88828'] as const,
    locations: [0, 0.5, 1] as const,
  },
  /** Cigarette body cylinder (left → right). */
  body: {
    colors: ['#FFFFFF', '#F9F5EF', '#EDE5D8', '#D4C8B4'] as const,
    locations: [0, 0.1, 0.55, 1] as const,
  },
  /** Ember (bottom → top). */
  ember: {
    colors: ['#CC1800', '#FF4E0C', '#FFBE50'] as const,
    locations: [0, 0.5, 1] as const,
  },
  /** Filter cork (left → right). */
  filter: {
    colors: ['#E8A865', '#CC8038', '#8C5018'] as const,
    locations: [0, 0.4, 1] as const,
  },
} as const;

/** Corner radii. */
export const radii = {
  card: 26,
  cardSm: 20,
  cardTop: 30, // modal sheet borderTopLeftRadius
  button: 22,
  buttonSm: 18,
  plan: 18,
  label: 20,
  tag: 12,
  chip: 14,
} as const;

/** Typography — DM Sans family (matches mockups). */
export const typography = {
  family: 'DM Sans',
  weight: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
} as const;

/** Flat convenience accessor for the most-used tokens. */
export const theme = {
  bg: palette.bgPrimary,
  accent: palette.gold,
  accentDark: palette.goldDark,
  ember: palette.ember,
  text: palette.textOnDark,
  muted: palette.textOnDarkMuted,
  textOnCard: palette.textOnCard,
  card: palette.card,
  palette,
  goldGlow,
  textMuted,
  gradients,
  radii,
  typography,
} as const;

export type Theme = typeof theme;
