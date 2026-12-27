import { ReactNode } from 'react';
import { Box, Container, Typography } from '@mui/material';
import { BRAND } from '../brand/brand';
import Reveal from './Reveal';
import { displaySx, overlineSx, sf } from './theme';

/** Largeur de page du site client. */
export function Page({ children, sx }: { children: ReactNode; sx?: object }) {
  return (
    <Container
      maxWidth={false}
      sx={{ maxWidth: sf.container, px: { xs: 2.5, sm: 4, md: 5 }, ...sx }}
    >
      {children}
    </Container>
  );
}

/** Titre de section : accroche + grand titre + texte. */
export function SectionTitle({
  overline,
  title,
  intro,
  align = 'left',
  as = 'h2',
  id,
  light = false,
}: {
  overline?: string;
  title: ReactNode;
  intro?: ReactNode;
  align?: 'left' | 'center';
  as?: 'h1' | 'h2';
  id?: string;
  light?: boolean;
}) {
  return (
    <Reveal
      sx={{
        textAlign: align,
        maxWidth: align === 'center' ? 720 : 760,
        mx: align === 'center' ? 'auto' : 0,
      }}
    >
      {overline && (
        <Typography
          component="p"
          sx={{ ...overlineSx, mb: 1.5, color: light ? sf.honey : sf.terracotta }}
        >
          {overline}
        </Typography>
      )}
      <Typography
        component={as}
        id={id}
        sx={{
          ...displaySx,
          color: light ? sf.cream : sf.ink,
          fontSize:
            as === 'h1'
              ? { xs: '2.6rem', sm: '3.2rem', md: '4rem' }
              : { xs: '2.1rem', md: '2.9rem' },
          m: 0,
        }}
      >
        {title}
      </Typography>
      {intro && (
        <Typography
          sx={{
            mt: 2,
            fontSize: { xs: '1.05rem', md: '1.15rem' },
            color: light ? '#EBDCC6' : sf.inkSoft,
          }}
        >
          {intro}
        </Typography>
      )}
    </Reveal>
  );
}

/** Motif discret du symbole de la marque, en fond. */
export function BrandPattern({
  opacity = 0.06,
  light = false,
}: {
  opacity?: number;
  light?: boolean;
}) {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity,
        backgroundImage: `url(${light ? BRAND.assets.iconLight : BRAND.assets.icon})`,
        backgroundSize: '64px 64px',
        backgroundRepeat: 'repeat',
        maskImage: 'radial-gradient(ellipse at center, #000 0%, transparent 75%)',
        WebkitMaskImage: 'radial-gradient(ellipse at center, #000 0%, transparent 75%)',
      }}
    />
  );
}

/** En-tête des pages intérieures (Catalogue, Notre histoire, Savoir-faire, Contact). */
export function PageHeader({
  overline,
  title,
  intro,
  children,
}: {
  overline: string;
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Box
      component="header"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        bgcolor: sf.semolina,
        borderBottom: `1px solid ${sf.line}`,
        py: { xs: 6, md: 9 },
      }}
    >
      <BrandPattern opacity={0.08} />
      <Page sx={{ position: 'relative' }}>
        <Box sx={{ animation: `sf-rise 900ms ${sf.ease} both` }}>
          <Typography component="p" sx={{ ...overlineSx, mb: 1.5 }}>
            {overline}
          </Typography>
          <Typography
            component="h1"
            sx={{ ...displaySx, m: 0, fontSize: { xs: '2.6rem', sm: '3.2rem', md: '4rem' } }}
          >
            {title}
          </Typography>
          {intro && (
            <Typography
              sx={{
                mt: 2,
                maxWidth: 620,
                fontSize: { xs: '1.05rem', md: '1.2rem' },
                color: sf.inkSoft,
              }}
            >
              {intro}
            </Typography>
          )}
        </Box>
        {children}
      </Page>
      <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <PatternBand height={14} size={28} />
      </Box>
    </Box>
  );
}

/** Petite icône de marque (losange) pour les listes. */
export function Diamond({ size = 14, color = sf.terracotta }: { size?: number; color?: string }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        bgcolor: color,
        transform: 'rotate(45deg)',
        borderRadius: '2px',
      }}
    />
  );
}

/** Coche dessinée (message ou commande envoyés). */
export function SentCheck({ size = 72 }: { size?: number }) {
  return (
    <Box component="svg" viewBox="0 0 52 52" aria-hidden sx={{ width: size, height: size }}>
      <circle cx="26" cy="26" r="24" fill={sf.semolina} />
      <path
        d="M15 27l7 7 15-16"
        fill="none"
        stroke={sf.terracotta}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ strokeDasharray: 48, animation: `sf-draw 700ms ${sf.ease} 150ms both` }}
      />
    </Box>
  );
}

/** Bande du motif de la marque (losanges et amandes du kit). Décorative. */
export function PatternBand({
  height = 24,
  size = 48,
}: {
  height?: number | object;
  size?: number;
}) {
  return (
    <Box
      aria-hidden
      sx={{
        height,
        backgroundImage: `url(${BRAND.assets.pattern})`,
        backgroundSize: `${size}px ${size}px`,
        backgroundRepeat: 'repeat',
        backgroundPosition: 'center',
      }}
    />
  );
}
