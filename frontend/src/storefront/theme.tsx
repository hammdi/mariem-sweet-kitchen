import { ReactNode, useLayoutEffect } from 'react';
import { Box, GlobalStyles, ThemeProvider, createTheme } from '@mui/material';
import { BRAND } from '../brand/brand';
import { palettes } from '../theme/tokens';
import { createAppTheme } from '../theme/theme';

/**
 * SITE CLIENT — direction artistique du kit de marque (ivoire, terre cuite, chocolat ;
 * Elsie pour les grands titres, Alegreya Sans pour le reste).
 *
 * L'admin garde son propre système : ici, on redéfinit seulement, pour les pages
 * publiques, les variables de couleur (--mk-*) et le thème MUI. Le site client
 * reste toujours en clair, même si l'admin est en mode sombre.
 */
const P = BRAND.palette;

export const sf = {
  ...P,
  terracottaDark: '#8A3A20',
  ink: P.chocolate,
  inkSoft: '#6B4E3D', // texte secondaire : ≥ 7:1 sur ivoire
  inkMuted: '#7D6252', // légendes : ≥ 4.5:1 sur ivoire
  paper: '#FFFDF8',
  line: '#EADCC5',
  lineStrong: '#D9C4A3',
  sand: '#F6EBD7',
  success: '#1F7A49',
  display: BRAND.fonts.display,
  body: BRAND.fonts.body,
  ease: 'cubic-bezier(.2,.7,.2,1)',
  container: 1200,
};

/** Titres en Elsie (guide : ≥ 28 px). */
export const displaySx = {
  fontFamily: sf.display,
  fontWeight: 400,
  letterSpacing: '-0.005em',
  lineHeight: 1.08,
  color: sf.ink,
} as const;

/** Petite accroche en capitales espacées (Alegreya Sans 700). */
export const overlineSx = {
  fontFamily: sf.body,
  fontWeight: 700,
  fontSize: '0.8rem',
  letterSpacing: '0.24em',
  textTransform: 'uppercase',
  color: sf.terracotta,
} as const;

// Variables de couleur du site client (mêmes noms que l'admin : les composants
// partagés prennent automatiquement les couleurs de la marque).
const vars: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(palettes.light).map(([k, v]) => [
      `--mk-${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`,
      v,
    ])
  ),
  '--mk-bg': P.cream,
  '--mk-bg-subtle': sf.sand,
  '--mk-surface': sf.paper,
  '--mk-surface-muted': '#FDF8EE',
  '--mk-border': sf.line,
  '--mk-border-strong': sf.lineStrong,
  '--mk-ink': sf.ink,
  '--mk-ink-soft': sf.inkSoft,
  '--mk-ink-muted': sf.inkMuted,
  '--mk-primary': P.terracotta,
  '--mk-primary-dark': sf.terracottaDark,
  '--mk-primary-soft': '#F6E7D6',
  '--mk-primary-tint': P.semolina,
  '--mk-primary-border': '#E2BFA6',
  '--mk-cream': P.semolina,
  '--mk-success-dark': sf.success,
};

// Construit sur le thème CLAIR de l'admin (jamais sur le thème actif, qui peut être sombre)
const storefrontTheme = createTheme(createAppTheme('light'), {
  palette: {
    mode: 'light',
    primary: {
      main: P.terracotta,
      dark: sf.terracottaDark,
      light: P.caramel,
      contrastText: P.cream,
    },
    secondary: { main: P.chocolate, contrastText: P.cream },
    text: { primary: sf.ink, secondary: sf.inkSoft },
    background: { default: P.cream, paper: sf.paper },
    divider: sf.line,
  },
  // chaque style reçoit la police (le thème admin la fixe style par style)
  typography: {
    fontFamily: sf.body,
    ...Object.fromEntries(
      ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'subtitle1', 'subtitle2', 'caption'].map((v) => [
        v,
        { fontFamily: sf.body },
      ])
    ),
    body1: { fontFamily: sf.body, fontSize: '1.05rem', lineHeight: 1.65 },
    body2: { fontFamily: sf.body, fontSize: '0.95rem', lineHeight: 1.6 },
    button: {
      fontFamily: sf.body,
      fontWeight: 700,
      textTransform: 'none',
      letterSpacing: '0.01em',
    },
    overline: { fontFamily: sf.body, fontWeight: 700, letterSpacing: '0.22em' },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontSize: '1rem',
          paddingInline: 22,
          boxShadow: 'none',
          transition: `background-color 220ms ${sf.ease}, color 220ms ${sf.ease}, border-color 220ms ${sf.ease}, transform 220ms ${sf.ease}, box-shadow 220ms ${sf.ease}`,
          '&:hover': { boxShadow: 'none', transform: 'translateY(-1px)' },
          '&:active': { transform: 'translateY(0) scale(0.98)' },
          '&.Mui-focusVisible': { outline: `3px solid ${P.honey}`, outlineOffset: 2 },
        },
        containedPrimary: {
          backgroundColor: P.terracotta,
          color: P.cream,
          '&:hover': { backgroundColor: sf.terracottaDark },
        },
        outlined: { backgroundColor: 'transparent' },
        text: { backgroundColor: 'transparent' },
        outlinedPrimary: {
          backgroundColor: 'transparent',
          borderColor: P.terracotta,
          color: sf.terracottaDark,
          '&:hover': { borderColor: sf.terracottaDark, backgroundColor: 'rgba(168,72,42,0.06)' },
        },
        sizeLarge: { fontSize: '1.05rem', paddingBlock: 12, paddingInline: 28 },
      },
    },
    MuiDialogTitle: { styleOverrides: { root: { fontFamily: sf.display, fontWeight: 400 } } },
    MuiInputBase: { styleOverrides: { root: { fontFamily: sf.body } } },
    MuiInputLabel: { styleOverrides: { root: { fontFamily: sf.body } } },
    MuiCard: {
      styleOverrides: {
        root: { boxShadow: 'none', border: `1px solid ${sf.line}`, backgroundColor: sf.paper },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: sf.paper,
          borderRadius: 14,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: sf.lineStrong },
        },
      },
    },
  },
});

const globalCss = {
  // Fenêtres, menus et calendriers sont rendus hors de .sf-root (à la fin de <body>) :
  // les mêmes couleurs sont posées sur <html> tant qu'une page publique est affichée,
  // plus fort que le mode sombre de l'admin (:root[data-mk-theme="dark"]).
  'html:root[data-mk-sf]': { ...vars, colorScheme: 'light' },
  // chiffres alignés (prix, quantités) : Alegreya a des chiffres elzéviriens par défaut
  '.sf-root': {
    fontFamily: sf.body,
    color: sf.ink,
    backgroundColor: P.cream,
    fontVariantNumeric: 'lining-nums',
  },
  '.sf-root ::selection': { background: P.semolina },
  '.sf-skip': {
    position: 'absolute',
    left: 12,
    top: -60,
    zIndex: 2000,
    padding: '10px 16px',
    borderRadius: 999,
    background: P.chocolate,
    color: P.cream,
    fontWeight: 700,
    textDecoration: 'none',
    transition: 'top 200ms ease',
  },
  '.sf-skip:focus': { top: 12 },
  '.sf-reveal': {
    opacity: 0,
    transform: 'translateY(26px)',
    transition: `opacity 900ms ${sf.ease}, transform 900ms ${sf.ease}`,
    willChange: 'opacity, transform',
  },
  '.sf-reveal.sf-in': { opacity: 1, transform: 'none' },
  '@keyframes sf-rise': {
    from: { opacity: 0, transform: 'translateY(30px)' },
    to: { opacity: 1, transform: 'none' },
  },
  '@keyframes sf-zoom': { from: { transform: 'scale(1.08)' }, to: { transform: 'scale(1)' } },
  '@keyframes sf-pop': {
    '0%': { opacity: 0.35, transform: 'translateY(5px)' },
    '100%': { opacity: 1, transform: 'none' },
  },
  '@keyframes sf-draw': { from: { strokeDashoffset: 48 }, to: { strokeDashoffset: 0 } },
  '@keyframes sf-scroll': {
    '0%': { transform: 'translateY(-100%)' },
    '100%': { transform: 'translateY(100%)' },
  },
  '@media (prefers-reduced-motion: reduce)': {
    '.sf-root *, .sf-root *::before, .sf-root *::after': {
      animationDuration: '0.01ms !important',
      animationIterationCount: '1 !important',
      transitionDuration: '0.01ms !important',
      scrollBehavior: 'auto !important',
    },
    '.sf-reveal': { opacity: 1, transform: 'none' },
  },
};

/** Enveloppe de toutes les pages publiques. */
export function StorefrontScope({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-mk-sf', '');
    return () => root.removeAttribute('data-mk-sf');
  }, []);
  return (
    <ThemeProvider theme={storefrontTheme}>
      <GlobalStyles styles={globalCss} />
      <Box
        className="sf-root"
        style={vars as React.CSSProperties}
        sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}
      >
        {children}
      </Box>
    </ThemeProvider>
  );
}
