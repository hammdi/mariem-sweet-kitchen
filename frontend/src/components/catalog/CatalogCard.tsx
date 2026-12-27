import { Box, Card, CardActionArea, Typography } from '@mui/material';
import { ArrowForward, PhotoLibraryOutlined } from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';
import { BRAND } from '../../brand/brand';
import { categoryLabel, isPhoto } from '../../storefront/content';
import { overlineSx, sf } from '../../storefront/theme';
import {
  CatalogItem,
  discountText,
  fromPackagingText,
  fromPriceText,
  productPath,
  variantFacts,
} from './catalog';

/** Photo d'une création (ou le symbole de la marque si aucune photo). */
export function CatalogPhoto({
  src,
  alt,
  zoom = false,
  priority = false,
  fill = true,
}: {
  src?: string;
  alt: string;
  zoom?: boolean;
  priority?: boolean; // première image visible : chargée tout de suite (LCP)
  /** Illustrations (SVG 3:2) : remplir le cadre, sauf dans un cadre très haut où on les montre entières. */
  fill?: boolean;
}) {
  return src ? (
    <Box
      component="img"
      src={src}
      alt={alt}
      width={800}
      height={600}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      {...(priority ? { fetchpriority: 'high' } : {})}
      sx={{
        width: '100%',
        height: '100%',
        objectFit: isPhoto(src) || fill ? 'cover' : 'contain',
        display: 'block',
        transition: `transform 900ms ${sf.ease}`,
        ...(zoom && {
          '.MuiCardActionArea-root:hover &, .MuiCardActionArea-root.Mui-focusVisible &': {
            transform: 'scale(1.06)',
          },
        }),
      }}
    />
  ) : (
    <Box
      aria-hidden
      sx={{
        width: '100%',
        height: '100%',
        display: 'grid',
        placeItems: 'center',
        bgcolor: sf.semolina,
      }}
    >
      <Box component="img" src={BRAND.assets.symbol} alt="" sx={{ width: '34%', opacity: 0.85 }} />
    </Box>
  );
}

/** Carte d'une création : photo, catégorie, nom, description, format, prix d'appel. */
export default function CatalogCard({
  item,
  priority = false,
  headingLevel = 'h3',
  tall = false,
}: {
  item: CatalogItem;
  priority?: boolean;
  headingLevel?: 'h2' | 'h3';
  tall?: boolean; // grande carte (mise en avant)
}) {
  const price = fromPriceText(item);
  const discount = discountText(item);
  const packagingNote = fromPackagingText(item); // emballage obligatoire hors prix unitaire
  const facts = item.variants[0] ? variantFacts(item.variants[0]) : [];
  return (
    <Card
      sx={{
        height: '100%',
        overflow: 'hidden',
        borderRadius: '24px',
        transition: `box-shadow 350ms ${sf.ease}, transform 350ms ${sf.ease}, border-color 350ms ${sf.ease}`,
        '&:hover': {
          boxShadow: '0 22px 48px -24px rgba(62,35,24,0.35)',
          transform: 'translateY(-4px)',
          borderColor: sf.lineStrong,
        },
      }}
    >
      <CardActionArea
        component={RouterLink}
        to={productPath(item)}
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          '& .MuiCardActionArea-focusHighlight': { display: 'none' },
          '&.Mui-focusVisible': { outline: `3px solid ${sf.honey}`, outlineOffset: -3 },
        }}
      >
        <Box
          sx={{
            position: 'relative',
            aspectRatio: tall ? { xs: '4 / 3.4', md: 'auto' } : '4 / 3.4',
            ...(tall && { flex: { md: 1 }, minHeight: { md: 340 } }),
            overflow: 'hidden',
            bgcolor: sf.semolina,
          }}
        >
          <CatalogPhoto
            src={item.images[0]}
            alt={`${item.name} — photo`}
            zoom
            priority={priority}
            fill={!tall}
          />
          {discount && (
            <Box
              sx={{
                position: 'absolute',
                top: 14,
                left: 14,
                px: 1.25,
                py: 0.4,
                borderRadius: 999,
                bgcolor: sf.chocolate,
                color: sf.cream,
                fontSize: '0.78rem',
                fontWeight: 700,
                letterSpacing: '0.06em',
              }}
              aria-hidden
            >
              Prix dégressif
            </Box>
          )}
          {item.images.length > 1 && (
            <Box
              sx={{
                position: 'absolute',
                top: 14,
                right: 14,
                px: 1,
                py: 0.3,
                borderRadius: 999,
                bgcolor: 'rgba(62,35,24,0.66)',
                color: sf.cream,
                fontSize: '0.78rem',
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
              }}
            >
              <PhotoLibraryOutlined sx={{ fontSize: 14 }} aria-hidden />
              <span>
                {item.images.length}
                <Box
                  component="span"
                  sx={{
                    position: 'absolute',
                    width: 1,
                    height: 1,
                    overflow: 'hidden',
                    clip: 'rect(0 0 0 0)',
                  }}
                >
                  {' '}
                  photos
                </Box>
              </span>
            </Box>
          )}
        </Box>
        <Box
          sx={{
            p: { xs: 2.25, md: 2.75 },
            display: 'flex',
            flexDirection: 'column',
            flex: tall ? { xs: 1, md: '0 0 auto' } : 1,
          }}
        >
          {item.categories[0] && (
            <Typography component="p" sx={{ ...overlineSx, fontSize: '0.72rem', mb: 0.75 }}>
              {categoryLabel(item.categories[0])}
            </Typography>
          )}
          <Typography
            component={headingLevel}
            sx={{
              fontWeight: 700,
              fontSize: tall ? '1.45rem' : '1.28rem',
              lineHeight: 1.2,
              m: 0,
              color: sf.ink,
            }}
          >
            {item.name}
          </Typography>
          {(item.summary || item.description) && (
            <Typography
              variant="body2"
              sx={{
                color: sf.inkSoft,
                mt: 0.75,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {item.summary || item.description}
            </Typography>
          )}
          {facts.length > 0 && (
            <Typography variant="caption" sx={{ color: sf.inkMuted, mt: 1, fontSize: '0.85rem' }}>
              {facts.join(' · ')}
              {item.variants.length > 1 ? ` · ${item.variants.length} tailles` : ''}
            </Typography>
          )}
          <Box sx={{ flex: 1 }} />
          <Box
            sx={{
              mt: 2,
              pt: 1.75,
              borderTop: `1px solid ${sf.line}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 700, color: sf.terracottaDark, fontSize: '1.05rem' }}>
                {price ?? 'Prix sur demande'}
              </Typography>
              {price && packagingNote && (
                <Typography variant="body2" sx={{ color: sf.inkSoft }} data-testid="card-packaging">
                  {packagingNote}
                </Typography>
              )}
              {discount && (
                <Typography
                  variant="body2"
                  data-testid="card-discount"
                  sx={{ color: sf.success, fontWeight: 700 }}
                >
                  {discount}
                </Typography>
              )}
            </Box>
            <Box
              aria-hidden
              sx={{
                width: 40,
                height: 40,
                flexShrink: 0,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                border: `1px solid ${sf.lineStrong}`,
                color: sf.terracotta,
                transition: `background-color 300ms ${sf.ease}, color 300ms ${sf.ease}, transform 300ms ${sf.ease}`,
                '.MuiCardActionArea-root:hover &': {
                  bgcolor: sf.terracotta,
                  color: sf.cream,
                  transform: 'translateX(3px)',
                },
              }}
            >
              <ArrowForward fontSize="small" />
            </Box>
          </Box>
        </Box>
      </CardActionArea>
    </Card>
  );
}
