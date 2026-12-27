import { useRef, useState } from 'react';
import { Box, ButtonBase, IconButton } from '@mui/material';
import { ChevronLeft, ChevronRight } from '@mui/icons-material';
import { BRAND } from '../brand/brand';
import { isPhoto } from './content';
import { sf } from './theme';

/**
 * Galerie d'une création : grande photo (fondu entre les images), miniatures,
 * flèches, glisser du doigt et touches ← →. Première photo chargée en priorité.
 */
export default function Gallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const n = images.length;
  const go = (i: number) => setIndex((i + n) % n);

  if (n === 0) {
    return (
      <Box
        sx={{
          aspectRatio: '1 / 1',
          borderRadius: '28px',
          bgcolor: sf.semolina,
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <Box component="img" src={BRAND.assets.symbol} alt="" sx={{ width: '38%', opacity: 0.9 }} />
      </Box>
    );
  }

  return (
    <Box>
      <Box
        role="region"
        aria-roledescription="galerie"
        aria-label={`Photos de ${name}`}
        tabIndex={0}
        onKeyDown={(e) => {
          if (n < 2) return;
          if (e.key === 'ArrowRight') go(index + 1);
          if (e.key === 'ArrowLeft') go(index - 1);
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null || n < 2) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
          touchX.current = null;
        }}
        sx={{
          position: 'relative',
          aspectRatio: { xs: '1 / 1', md: '4 / 4.2' },
          borderRadius: '28px',
          overflow: 'hidden',
          bgcolor: sf.semolina,
          outline: 'none',
          '&:focus-visible': { boxShadow: `0 0 0 3px ${sf.honey}` },
        }}
      >
        {images.map((src, i) => (
          <Box
            key={src}
            component="img"
            src={src}
            alt={`${name} — photo ${i + 1} sur ${n}`}
            aria-hidden={i !== index}
            width={900}
            height={900}
            decoding="async"
            loading={i === 0 ? 'eager' : 'lazy'}
            {...(i === 0 ? { fetchpriority: 'high' } : {})}
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: isPhoto(src) ? 'cover' : 'contain',
              opacity: i === index ? 1 : 0,
              transform: i === index ? 'scale(1)' : 'scale(1.03)',
              transition: `opacity 600ms ${sf.ease}, transform 900ms ${sf.ease}`,
            }}
          />
        ))}
        {n > 1 && (
          <>
            {[
              { dir: -1, label: 'Photo précédente', icon: <ChevronLeft />, side: { left: 12 } },
              { dir: 1, label: 'Photo suivante', icon: <ChevronRight />, side: { right: 12 } },
            ].map((b) => (
              <IconButton
                key={b.dir}
                aria-label={b.label}
                onClick={() => go(index + b.dir)}
                sx={{
                  position: 'absolute',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  ...b.side,
                  bgcolor: 'rgba(251,244,230,0.88)',
                  color: sf.ink,
                  width: 44,
                  height: 44,
                  '&:hover': { bgcolor: sf.cream },
                }}
              >
                {b.icon}
              </IconButton>
            ))}
            <Box
              aria-live="polite"
              sx={{
                position: 'absolute',
                bottom: 14,
                right: 14,
                px: 1.25,
                py: 0.25,
                borderRadius: 999,
                bgcolor: 'rgba(62,35,24,0.72)',
                color: sf.cream,
                fontSize: '0.85rem',
                fontWeight: 700,
              }}
            >
              {index + 1} / {n}
            </Box>
          </>
        )}
      </Box>
      {n > 1 && (
        <Box
          role="group"
          aria-label="Choisir une photo"
          sx={{
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.min(n, 5)}, minmax(0, 1fr))`,
            gap: 1.25,
            mt: 1.5,
          }}
        >
          {images.slice(0, 5).map((src, i) => (
            <ButtonBase
              key={src}
              aria-label={`Afficher la photo ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => setIndex(i)}
              sx={{
                aspectRatio: '1 / 1',
                borderRadius: '16px',
                overflow: 'hidden',
                bgcolor: sf.semolina,
                border: `2px solid ${i === index ? sf.terracotta : 'transparent'}`,
                opacity: i === index ? 1 : 0.72,
                transition: `opacity 250ms ${sf.ease}, border-color 250ms ${sf.ease}`,
                '&:hover': { opacity: 1 },
                '&.Mui-focusVisible': { outline: `3px solid ${sf.honey}`, outlineOffset: 2 },
              }}
            >
              <Box
                component="img"
                src={src}
                alt=""
                loading="lazy"
                decoding="async"
                width={160}
                height={160}
                sx={{
                  width: '100%',
                  height: '100%',
                  objectFit: isPhoto(src) ? 'cover' : 'contain',
                }}
              />
            </ButtonBase>
          ))}
        </Box>
      )}
    </Box>
  );
}
