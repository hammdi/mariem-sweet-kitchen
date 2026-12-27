import { Box, Typography } from '@mui/material';
import { BRAND } from './brand';

/** Apostrophe typographique : l'apostrophe droite est mal dessinée en Elsie. */
export const displayName = (name: string) => name.replace(/'/g, '\u2019');

/**
 * Logo du site : icône + nom du commerce (fiche du commerce) en typographie de marque.
 * Le nom est du texte (lisible, traduisible, toujours à jour), l'icône une image.
 */
export default function BrandLogo({
  name,
  size = 36,
  tone = 'dark',
  showName = true,
  showTagline = false,
  hideNameOnMobile = false,
}: {
  name: string;
  size?: number;
  tone?: 'dark' | 'light'; // light : sur fond sombre (pied de page)
  showName?: boolean;
  showTagline?: boolean;
  hideNameOnMobile?: boolean;
}) {
  const ink = tone === 'light' ? BRAND.palette.cream : BRAND.palette.chocolate;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.1, minWidth: 0 }}>
      <img
        src={tone === 'light' ? BRAND.assets.iconLight : BRAND.assets.icon}
        alt=""
        width={size}
        height={size}
        style={{ flexShrink: 0 }}
      />
      {showName && (
        <Box
          sx={{ minWidth: 0, display: hideNameOnMobile ? { xs: 'none', sm: 'block' } : 'block' }}
        >
          <Typography
            component="span"
            sx={{
              display: 'block',
              fontFamily: BRAND.fonts.display,
              fontWeight: 400,
              fontSize: size * 0.56,
              lineHeight: 1.1,
              color: ink,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {displayName(name)}
          </Typography>
          {showTagline && (
            <Typography
              component="span"
              sx={{
                display: 'block',
                mt: 0.25,
                fontSize: Math.max(10, size * 0.24),
                fontFamily: BRAND.fonts.body,
                fontWeight: 700,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                color: tone === 'light' ? BRAND.palette.honey : BRAND.palette.terracotta,
              }}
            >
              {BRAND.tagline}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}
