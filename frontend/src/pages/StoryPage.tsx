import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';
import { ArrowForward } from '@mui/icons-material';
import { useBusiness } from '../hooks/useBusiness';
import { useSeo } from '../hooks/useSeo';
import Reveal from '../storefront/Reveal';
import { HERO_PHOTO, STORY_DEFAULT, paragraphs } from '../storefront/content';
import { displaySx, overlineSx, sf } from '../storefront/theme';
import { Diamond, Page, PageHeader } from '../storefront/ui';

/**
 * Notre histoire : le texte saisi par l'atelier (Paramètres → Commerce).
 * Sans texte saisi : seulement des faits sur le fonctionnement de l'atelier.
 */
const StoryPage = () => {
  const b = useBusiness();
  const story = b.story ? paragraphs(b.story) : STORY_DEFAULT;
  useSeo({
    title: `Notre histoire — ${b.name}`,
    description: story.join(' ').slice(0, 300),
    canonicalPath: '/notre-histoire',
    image: b.heroImage || undefined,
  });
  // photo de l'atelier si envoyée ; sinon la photo d'illustration (jamais une photo de produit)
  const photo = b.heroImage;
  const [lead, ...rest] = story;

  return (
    <>
      <PageHeader overline={b.name} title="Notre histoire" />
      <Page sx={{ py: { xs: 7, md: 11 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '1.1fr 1fr' },
            gap: { xs: 5, md: 9 },
            alignItems: 'start',
          }}
        >
          <Box>
            <Reveal>
              <Typography
                component="p"
                sx={{ ...displaySx, fontSize: { xs: '1.9rem', md: '2.5rem' }, lineHeight: 1.22 }}
              >
                {lead}
              </Typography>
            </Reveal>
            {rest.map((p, i) => (
              <Reveal key={i} delay={80}>
                <Typography
                  sx={{ mt: 3, fontSize: '1.15rem', color: sf.inkSoft, lineHeight: 1.75 }}
                >
                  {p}
                </Typography>
              </Reveal>
            ))}
            <Reveal sx={{ mt: 5, display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <Button
                component={RouterLink}
                to="/catalogue"
                variant="contained"
                size="large"
                endIcon={<ArrowForward />}
              >
                Découvrir nos créations
              </Button>
              <Button component={RouterLink} to="/savoir-faire" variant="outlined" size="large">
                Notre savoir-faire
              </Button>
            </Reveal>
          </Box>
          <Reveal sx={{ position: { md: 'sticky' }, top: { md: 110 } }}>
            <Box
              sx={{
                position: 'relative',
                aspectRatio: '4 / 5',
                borderRadius: '32px',
                overflow: 'hidden',
                bgcolor: sf.semolina,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {photo ? (
                <Box
                  component="img"
                  src={photo}
                  alt={`${b.name} — photo`}
                  loading="lazy"
                  decoding="async"
                  width={800}
                  height={1000}
                  sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <>
                  <Box
                    component="img"
                    src={HERO_PHOTO.portraitSrc}
                    srcSet={HERO_PHOTO.portrait}
                    sizes="(max-width: 900px) 100vw, 480px"
                    alt={HERO_PHOTO.alt}
                    loading="lazy"
                    decoding="async"
                    width={720}
                    height={1080}
                    sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <Typography
                    sx={{
                      position: 'absolute',
                      left: 14,
                      bottom: 14,
                      px: 1.25,
                      py: 0.25,
                      borderRadius: 999,
                      bgcolor: 'rgba(40,22,15,0.72)',
                      color: '#FBF4E6',
                      fontSize: '0.8rem',
                    }}
                  >
                    Photo d’illustration
                  </Typography>
                </>
              )}
            </Box>
          </Reveal>
        </Box>
      </Page>
      <Box sx={{ bgcolor: sf.paper, borderTop: `1px solid ${sf.line}`, py: { xs: 7, md: 9 } }}>
        <Page>
          <Box
            component="ul"
            sx={{
              listStyle: 'none',
              p: 0,
              m: 0,
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(3, minmax(0,1fr))' },
              gap: { xs: 3, md: 5 },
            }}
          >
            {[
              { t: 'Fait maison', d: 'Chaque création est préparée à l’atelier.' },
              { t: 'Sur commande', d: 'Pour la date que vous choisissez.' },
              { t: 'Paiement simple', d: 'En espèces, à la récupération.' },
            ].map((f, i) => (
              <Reveal component="li" key={f.t} delay={i * 90} sx={{ display: 'flex', gap: 2 }}>
                <Box sx={{ pt: 1.1 }}>
                  <Diamond />
                </Box>
                <Box>
                  <Typography
                    component="h2"
                    sx={{ ...overlineSx, color: sf.ink, fontSize: '0.85rem', mb: 0.75 }}
                  >
                    {f.t}
                  </Typography>
                  <Typography sx={{ color: sf.inkSoft }}>{f.d}</Typography>
                </Box>
              </Reveal>
            ))}
          </Box>
        </Page>
      </Box>
    </>
  );
};

export default StoryPage;
