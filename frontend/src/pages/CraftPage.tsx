import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';
import {
  ArrowForward,
  EventAvailableOutlined,
  LockOutlined,
  ScaleOutlined,
  ScheduleOutlined,
  SellOutlined,
} from '@mui/icons-material';
import { useBusiness } from '../hooks/useBusiness';
import { useSeo } from '../hooks/useSeo';
import { useCatalog } from '../components/catalog/useCatalog';
import Reveal from '../storefront/Reveal';
import { CRAFT_POINTS, ORDER_STEPS, isPhoto } from '../storefront/content';
import { displaySx, sf } from '../storefront/theme';
import { Page, PageHeader, SectionTitle } from '../storefront/ui';

const ICONS: Record<string, JSX.Element> = {
  order: <EventAvailableOutlined />,
  secret: <LockOutlined />,
  size: <ScaleOutlined />,
  time: <ScheduleOutlined />,
  price: <SellOutlined />,
};

/** Savoir-faire : comment l'atelier travaille (faits vérifiables uniquement). */
const CraftPage = () => {
  const b = useBusiness();
  const { items } = useCatalog();
  useSeo({
    title: `Savoir-faire — pâtisserie artisanale faite maison | ${b.name}`,
    description: `${CRAFT_POINTS.map((c) => c.title).join(', ')}.`,
    canonicalPath: '/savoir-faire',
  });
  // photos réelles, sans doublon (une même image peut servir à plusieurs créations)
  const photos = [
    ...new Map(
      (items || []).flatMap((i) =>
        i.images.filter(isPhoto).map((src) => [src, { src, name: i.name }] as const)
      )
    ).values(),
  ].slice(0, 3);

  return (
    <>
      <PageHeader
        overline="Savoir-faire"
        title="Le fait maison, dans le détail"
        intro="Ce qui se passe entre votre commande et le jour où vous récupérez votre création."
      />
      <Page sx={{ py: { xs: 7, md: 11 } }}>
        <Box
          component="ol"
          sx={{
            listStyle: 'none',
            p: 0,
            m: 0,
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0,1fr)',
              sm: 'repeat(2, minmax(0,1fr))',
              md: 'repeat(3, minmax(0,1fr))',
            },
            gap: { xs: 2.5, md: 3 },
          }}
        >
          {CRAFT_POINTS.map((c, i) => (
            <Reveal
              component="li"
              key={c.key}
              delay={(i % 3) * 90}
              sx={{
                p: { xs: 3, md: 4 },
                borderRadius: '24px',
                border: `1px solid ${sf.line}`,
                bgcolor: sf.paper,
                transition: `transform 350ms ${sf.ease}, box-shadow 350ms ${sf.ease}`,
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: '0 22px 48px -28px rgba(62,35,24,0.35)',
                },
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  mb: 3,
                }}
              >
                <Box
                  sx={{
                    width: 52,
                    height: 52,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: sf.semolina,
                    color: sf.terracotta,
                  }}
                >
                  {ICONS[c.key]}
                </Box>
                <Typography
                  aria-hidden
                  sx={{ ...displaySx, fontSize: '2.4rem', color: sf.caramel }}
                >
                  {String(i + 1).padStart(2, '0')}
                </Typography>
              </Box>
              <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.3rem', m: 0, mb: 1 }}>
                {c.title}
              </Typography>
              <Typography sx={{ color: sf.inkSoft }}>{c.text}</Typography>
            </Reveal>
          ))}
        </Box>
      </Page>

      {photos.length > 0 && (
        <Box sx={{ bgcolor: sf.semolina, py: { xs: 7, md: 10 } }}>
          <Page>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0,1fr)',
                  sm: `repeat(${photos.length}, minmax(0,1fr))`,
                },
                gap: 2,
              }}
            >
              {photos.map((p, i) => (
                <Reveal key={p.src} delay={i * 100}>
                  <Box
                    sx={{
                      aspectRatio: i === 1 ? '4 / 5' : '4 / 4.4',
                      borderRadius: '24px',
                      overflow: 'hidden',
                      mt: { sm: i === 1 ? 0 : 5 },
                    }}
                  >
                    <Box
                      component="img"
                      src={p.src}
                      alt={`${p.name} — photo`}
                      loading="lazy"
                      decoding="async"
                      width={600}
                      height={700}
                      sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </Box>
                </Reveal>
              ))}
            </Box>
          </Page>
        </Box>
      )}

      <Page sx={{ py: { xs: 7, md: 11 } }}>
        <SectionTitle overline="De la commande à la récupération" title="Comment ça se passe" />
        <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, mt: 5, display: 'grid', gap: 0 }}>
          {ORDER_STEPS.map((s, i) => (
            <Reveal
              component="li"
              key={s.title}
              delay={i * 70}
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '64px minmax(0,1fr)', md: '120px 280px minmax(0,1fr)' },
                gap: { xs: 1, md: 3 },
                py: 3,
                borderTop: `1px solid ${sf.line}`,
                alignItems: 'baseline',
              }}
            >
              <Typography
                aria-hidden
                sx={{
                  ...displaySx,
                  fontSize: '2.4rem',
                  color: sf.terracotta,
                  gridRow: { xs: 'span 2', md: 'auto' },
                }}
              >
                {String(i + 1).padStart(2, '0')}
              </Typography>
              <Typography component="h3" sx={{ fontWeight: 700, fontSize: '1.25rem', m: 0 }}>
                {s.title}
              </Typography>
              <Typography sx={{ color: sf.inkSoft }}>{s.text}</Typography>
            </Reveal>
          ))}
        </Box>
        <Reveal sx={{ mt: 5 }}>
          <Button
            component={RouterLink}
            to="/catalogue"
            variant="contained"
            size="large"
            endIcon={<ArrowForward />}
          >
            Choisir ma création
          </Button>
        </Reveal>
      </Page>
    </>
  );
};

export default CraftPage;
