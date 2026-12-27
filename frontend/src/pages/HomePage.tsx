import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, IconButton, Skeleton, Typography } from '@mui/material';
import { Add, ArrowForward, Phone, WhatsApp } from '@mui/icons-material';
import CatalogCard from '../components/catalog/CatalogCard';
import { useCatalog } from '../components/catalog/useCatalog';
import { CatalogItem, whatsappUrl } from '../components/catalog/catalog';
import { useSocials } from '../components/layout/Footer';
import { BRAND } from '../brand/brand';
import { useBusiness } from '../hooks/useBusiness';
import { useSeo } from '../hooks/useSeo';
import Reveal from '../storefront/Reveal';
import {
  CRAFT_POINTS,
  HERO_PHOTO,
  ORDER_STEPS,
  STORY_DEFAULT,
  categoryLabel,
  faq,
  isPhoto,
  paragraphs,
} from '../storefront/content';
import { displaySx, overlineSx, sf } from '../storefront/theme';
import { BrandPattern, Diamond, Page, PatternBand, SectionTitle } from '../storefront/ui';

/** Miel éclairci du kit : la seconde ligne du titre reste lisible sur la photo. */
const HERO_ACCENT = '#F2CF8E';

const firstPhoto = (items: CatalogItem[] | null, skip = 0) =>
  (items || []).flatMap((i) => i.images.filter(isPhoto).map((src) => ({ src, item: i })))[skip];

/** Grande ouverture : photo plein cadre (ou la marque), titre, deux actions. */
function Hero() {
  const b = useBusiness();
  // photo de l'atelier (Paramètres) ; sinon photo d'illustration fournie avec le site
  const custom = b.heroImage;
  const dark = true;
  const line = (delay: number) => ({ animation: `sf-rise 1000ms ${sf.ease} ${delay}ms both` });

  return (
    <Box
      component="section"
      aria-labelledby="hero-title"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        minHeight: { xs: 'min(calc(100svh - 68px), 720px)', md: 'min(calc(100vh - 80px), 820px)' },
        display: 'flex',
        alignItems: 'center',
        bgcolor: dark ? sf.chocolate : sf.semolina,
        color: dark ? sf.cream : sf.ink,
      }}
    >
      <Box component="picture" sx={{ position: 'absolute', inset: 0 }}>
        {!custom && (
          <>
            <source
              media="(max-width: 767px)"
              srcSet={HERO_PHOTO.portrait}
              sizes="100vw"
              type="image/webp"
            />
            <source srcSet={HERO_PHOTO.landscape} sizes="100vw" type="image/webp" />
          </>
        )}
        <Box
          component="img"
          src={custom || HERO_PHOTO.landscapeSrc}
          alt={custom ? '' : HERO_PHOTO.alt}
          width={1600}
          height={900}
          {...{ fetchpriority: 'high' }}
          decoding="async"
          sx={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: { xs: '50% 45%', md: '50% 50%' },
            animation: `sf-zoom 2400ms ${sf.ease} both`,
          }}
        />
      </Box>
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          // voile chocolat, renforcé au centre derrière le texte : contraste mesuré ≥ 4.5:1
          background: [
            'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(40,22,15,0.5) 0%, rgba(40,22,15,0) 100%)',
            'linear-gradient(180deg, rgba(40,22,15,0.66) 0%, rgba(40,22,15,0.56) 45%, rgba(40,22,15,0.84) 100%)',
          ].join(', '),
        }}
      />

      <Page sx={{ position: 'relative', py: { xs: 8, md: 10 }, width: '100%' }}>
        <Box sx={{ maxWidth: 820, mx: 'auto', textAlign: 'center' }}>
          <Typography
            component="p"
            sx={{
              ...overlineSx,
              color: dark ? sf.cream : sf.terracotta,
              textShadow: dark ? '0 1px 12px rgba(0,0,0,0.6)' : 'none',
              mb: 2.5,
              ...line(100),
            }}
          >
            {b.tagline || 'Pâtisserie artisanale · sur commande'}
          </Typography>
          <Typography
            id="hero-title"
            component="h1"
            sx={{
              ...displaySx,
              color: 'inherit',
              m: 0,
              fontSize: { xs: '3rem', sm: '4.2rem', md: '5.6rem' },
              lineHeight: 1.02,
              textShadow: dark ? '0 2px 24px rgba(0,0,0,0.25)' : 'none',
            }}
          >
            <Box component="span" sx={{ display: 'block', ...line(200) }}>
              L’art de la pâtisserie
            </Box>
            <Box
              component="span"
              sx={{ display: 'block', color: dark ? HERO_ACCENT : sf.terracotta, ...line(330) }}
            >
              faite maison
            </Box>
          </Typography>
          <Typography
            sx={{
              mt: 3,
              mx: 'auto',
              maxWidth: 600,
              fontSize: { xs: '1.1rem', md: '1.3rem' },
              color: dark ? '#F3E6D2' : sf.inkSoft,
              ...line(460),
            }}
          >
            {b.description || 'Des créations préparées sur commande, pour la date de votre choix.'}
          </Typography>
          <Box
            sx={{
              display: 'flex',
              gap: 1.5,
              justifyContent: 'center',
              flexWrap: 'wrap',
              mt: 4.5,
              ...line(580),
            }}
          >
            <Button
              component={RouterLink}
              to="/catalogue"
              variant="contained"
              size="large"
              endIcon={<ArrowForward />}
            >
              Découvrir le catalogue
            </Button>
            <Button
              component={RouterLink}
              to="/notre-histoire"
              size="large"
              variant="outlined"
              sx={
                dark
                  ? {
                      color: sf.cream,
                      borderColor: 'rgba(251,244,230,0.7)',
                      '&:hover': { borderColor: sf.cream, bgcolor: 'rgba(251,244,230,0.1)' },
                    }
                  : undefined
              }
            >
              Notre histoire
            </Button>
          </Box>
        </Box>
      </Page>

      {!custom && (
        <Typography
          sx={{
            position: 'absolute',
            left: { xs: 20, md: 40 },
            bottom: { xs: 18, md: 28 },
            color: '#F3E6D2',
            fontSize: '0.85rem',
            textShadow: '0 1px 8px rgba(0,0,0,0.6)',
          }}
        >
          Photo d’illustration
        </Typography>
      )}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: '50%',
          bottom: 0,
          width: '1px',
          height: 56,
          overflow: 'hidden',
          display: { xs: 'none', md: 'block' },
          bgcolor: dark ? 'rgba(251,244,230,0.25)' : 'rgba(62,35,24,0.2)',
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            bgcolor: dark ? sf.cream : sf.chocolate,
            animation: 'sf-scroll 2.2s ease-in-out infinite',
          },
        }}
      />
    </Box>
  );
}

/** Bandeau de faits (vrais) sur le fonctionnement de l'atelier. */
function Ribbon() {
  const facts = [
    'Fait maison',
    'Sur commande',
    'Recettes de la maison',
    'Paiement à la récupération',
  ];
  return (
    <Box sx={{ bgcolor: sf.chocolate, color: sf.cream, py: 2.25, overflow: 'hidden' }}>
      <Page>
        <Box
          component="ul"
          sx={{
            listStyle: 'none',
            m: 0,
            p: 0,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            columnGap: { xs: 2.5, md: 5 },
            rowGap: 1,
          }}
        >
          {facts.map((f) => (
            <Box
              component="li"
              key={f}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                fontWeight: 700,
                letterSpacing: '0.04em',
              }}
            >
              <Diamond size={8} color={sf.honey} />
              {f}
            </Box>
          ))}
        </Box>
      </Page>
    </Box>
  );
}

function Featured({ items }: { items: CatalogItem[] | null }) {
  const list = (items || [])
    .slice()
    .sort((a, b) => Number(b.images.some(isPhoto)) - Number(a.images.some(isPhoto)))
    .slice(0, 5);
  return (
    <Box component="section" aria-labelledby="creations" sx={{ py: { xs: 8, md: 12 } }}>
      <Page>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 3,
            flexWrap: 'wrap',
            mb: { xs: 4, md: 6 },
          }}
        >
          <SectionTitle
            id="creations"
            overline="Nos créations"
            title="Préparées pour vos moments"
            intro="Choisissez une création, son format et la date : nous la préparons pour ce jour-là."
          />
          <Reveal>
            <Button
              component={RouterLink}
              to="/catalogue"
              variant="outlined"
              endIcon={<ArrowForward />}
            >
              Tout le catalogue
            </Button>
          </Reveal>
        </Box>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0,1fr)',
              sm: 'repeat(2, minmax(0,1fr))',
              md: '1.25fr 1fr 1fr',
            },
            gap: { xs: 2.5, md: 3 },
          }}
        >
          {items === null
            ? [0, 1, 2].map((i) => (
                <Skeleton key={i} variant="rounded" sx={{ height: 420, borderRadius: '24px' }} />
              ))
            : list.map((item, i) => (
                <Reveal
                  key={item._id}
                  delay={(i % 3) * 90}
                  sx={
                    i === 0 && list.length >= 3
                      ? { gridRow: { md: 'span 2' }, gridColumn: { sm: 'span 2', md: 'auto' } }
                      : undefined
                  }
                >
                  <CatalogCard item={item} tall={i === 0 && list.length >= 3} />
                </Reveal>
              ))}
        </Box>
      </Page>
    </Box>
  );
}

function Categories({ items, categories }: { items: CatalogItem[] | null; categories: string[] }) {
  if (!items || categories.length < 2) return null;
  const tiles = categories
    .map((c) => {
      const inCat = items.filter((i) => i.categories.includes(c));
      const withPhoto = inCat.find((i) => i.images.some(isPhoto)) || inCat.find((i) => i.images[0]);
      return {
        code: c,
        count: inCat.length,
        image: withPhoto?.images.find(isPhoto) || withPhoto?.images[0],
      };
    })
    .filter((t) => t.count > 0)
    .slice(0, 6);
  if (tiles.length < 2) return null;
  return (
    <Box
      component="section"
      aria-labelledby="categories"
      sx={{ py: { xs: 8, md: 11 }, bgcolor: sf.paper, borderBlock: `1px solid ${sf.line}` }}
    >
      <Page>
        <SectionTitle id="categories" overline="Par envie" title="Explorer par catégorie" />
        <Reveal>
          <Box
            component="ul"
            sx={{
              listStyle: 'none',
              p: 0,
              m: 0,
              mt: { xs: 4, md: 5 },
              display: 'grid',
              gridAutoFlow: { xs: 'column', md: 'row' },
              gridAutoColumns: { xs: '68%', sm: '40%' },
              gridTemplateColumns: {
                md: `repeat(${tiles.length <= 5 ? tiles.length : 3}, minmax(0,1fr))`,
              },
              gap: 2,
              overflowX: { xs: 'auto', md: 'visible' },
              scrollSnapType: 'x mandatory',
              pb: { xs: 1, md: 0 },
            }}
          >
            {tiles.map((t) => (
              <Box component="li" key={t.code} sx={{ scrollSnapAlign: 'start' }}>
                <Box
                  component={RouterLink}
                  to={`/catalogue?categorie=${encodeURIComponent(t.code)}`}
                  sx={{
                    position: 'relative',
                    display: 'block',
                    aspectRatio: '3 / 4',
                    borderRadius: '22px',
                    overflow: 'hidden',
                    bgcolor: sf.semolina,
                    color: sf.cream,
                    textDecoration: 'none',
                    '&:focus-visible': { outline: `3px solid ${sf.honey}`, outlineOffset: 2 },
                    '& img': { transition: `transform 900ms ${sf.ease}` },
                    '&:hover img': { transform: 'scale(1.07)' },
                  }}
                >
                  {t.image && (
                    <Box
                      component="img"
                      src={t.image}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width={600}
                      height={800}
                      sx={{
                        width: '100%',
                        height: '100%',
                        objectFit: isPhoto(t.image) ? 'cover' : 'contain',
                      }}
                    />
                  )}
                  <Box
                    aria-hidden
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      background:
                        'linear-gradient(180deg, rgba(40,22,15,0) 40%, rgba(40,22,15,0.82) 100%)',
                    }}
                  />
                  <Box sx={{ position: 'absolute', left: 20, right: 20, bottom: 18 }}>
                    <Typography sx={{ ...displaySx, color: sf.cream, fontSize: '1.9rem' }}>
                      {categoryLabel(t.code)}
                    </Typography>
                    <Typography sx={{ fontSize: '0.92rem', color: '#F0E2CC' }}>
                      {t.count} création{t.count > 1 ? 's' : ''}
                    </Typography>
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
        </Reveal>
      </Page>
    </Box>
  );
}

function Craft({ items }: { items: CatalogItem[] | null }) {
  const pic = firstPhoto(items, 1) || firstPhoto(items, 0);
  return (
    <Box component="section" aria-labelledby="savoir-faire" sx={{ py: { xs: 8, md: 12 } }}>
      <Page>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '1fr 1fr' },
            gap: { xs: 5, md: 9 },
            alignItems: 'center',
          }}
        >
          <Reveal sx={{ position: 'relative', order: { xs: 2, md: 1 } }}>
            <Box
              aria-hidden
              sx={{
                position: 'absolute',
                inset: 0,
                transform: 'translate(18px, 18px)',
                border: `1px solid ${sf.caramel}`,
                borderRadius: '32px',
              }}
            />
            <Box
              sx={{
                position: 'relative',
                aspectRatio: '4 / 4.6',
                borderRadius: '32px',
                overflow: 'hidden',
                bgcolor: sf.semolina,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {pic ? (
                <Box
                  component="img"
                  src={pic.src}
                  alt={`${pic.item.name} — photo`}
                  loading="lazy"
                  decoding="async"
                  width={800}
                  height={920}
                  sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <>
                  <BrandPattern opacity={0.1} />
                  <Box
                    component="img"
                    src={BRAND.assets.symbol}
                    alt=""
                    sx={{ width: '42%', position: 'relative' }}
                  />
                </>
              )}
            </Box>
          </Reveal>
          <Box sx={{ order: { xs: 1, md: 2 } }}>
            <SectionTitle
              id="savoir-faire"
              overline="Savoir-faire"
              title="Le fait maison, dans le détail"
            />
            <Box
              component="ul"
              sx={{ listStyle: 'none', p: 0, m: 0, mt: 4, display: 'grid', gap: 2.75 }}
            >
              {CRAFT_POINTS.slice(0, 3).map((c, i) => (
                <Reveal component="li" key={c.key} delay={i * 90} sx={{ display: 'flex', gap: 2 }}>
                  <Box sx={{ pt: 1 }}>
                    <Diamond />
                  </Box>
                  <Box>
                    <Typography component="h3" sx={{ fontWeight: 700, fontSize: '1.2rem', m: 0 }}>
                      {c.title}
                    </Typography>
                    <Typography sx={{ color: sf.inkSoft }}>{c.text}</Typography>
                  </Box>
                </Reveal>
              ))}
            </Box>
            <Reveal sx={{ mt: 4 }}>
              <Button
                component={RouterLink}
                to="/savoir-faire"
                variant="outlined"
                endIcon={<ArrowForward />}
              >
                Notre savoir-faire
              </Button>
            </Reveal>
          </Box>
        </Box>
      </Page>
    </Box>
  );
}

function StoryTeaser() {
  const b = useBusiness();
  const text = (b.story ? paragraphs(b.story) : STORY_DEFAULT)[0];
  return (
    <Box
      component="section"
      aria-labelledby="histoire"
      sx={{ position: 'relative', overflow: 'hidden', bgcolor: sf.semolina }}
    >
      <PatternBand height={{ xs: 56, md: 72 }} size={72} />
      <Page sx={{ position: 'relative', py: { xs: 8, md: 12 } }}>
        <Reveal sx={{ maxWidth: 900, mx: 'auto', textAlign: 'center' }}>
          <Typography id="histoire" component="h2" sx={{ ...overlineSx, mb: 3 }}>
            Notre histoire
          </Typography>
          <Typography
            component="p"
            sx={{ ...displaySx, fontSize: { xs: '1.9rem', md: '2.8rem' }, lineHeight: 1.2 }}
          >
            {text.length > 220 ? `${text.slice(0, 217).replace(/\s+\S*$/, '')}…` : text}
          </Typography>
          <Button
            component={RouterLink}
            to="/notre-histoire"
            endIcon={<ArrowForward />}
            sx={{ mt: 4, color: sf.terracottaDark }}
          >
            Lire notre histoire
          </Button>
        </Reveal>
      </Page>
      <PatternBand height={{ xs: 56, md: 72 }} size={72} />
    </Box>
  );
}

function Steps() {
  return (
    <Box component="section" aria-labelledby="commander" sx={{ py: { xs: 8, md: 12 } }}>
      <Page>
        <SectionTitle
          id="commander"
          overline="Commander"
          title="Simple, en quatre étapes"
          align="center"
        />
        <Box
          component="ol"
          sx={{
            listStyle: 'none',
            p: 0,
            m: 0,
            mt: { xs: 5, md: 7 },
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0,1fr)',
              sm: 'repeat(2, minmax(0,1fr))',
              md: 'repeat(4, minmax(0,1fr))',
            },
            gap: { xs: 3.5, md: 3 },
          }}
        >
          {ORDER_STEPS.map((s, i) => (
            <Reveal
              component="li"
              key={s.title}
              delay={i * 100}
              sx={{ borderTop: `2px solid ${i === 0 ? sf.terracotta : sf.line}`, pt: 2.5 }}
            >
              <Typography
                aria-hidden
                sx={{ ...displaySx, fontSize: '3rem', color: sf.terracotta, lineHeight: 1 }}
              >
                {String(i + 1).padStart(2, '0')}
              </Typography>
              <Typography
                component="h3"
                sx={{ fontWeight: 700, fontSize: '1.2rem', mt: 1.5, mb: 0.5 }}
              >
                {s.title}
              </Typography>
              <Typography sx={{ color: sf.inkSoft }}>{s.text}</Typography>
            </Reveal>
          ))}
        </Box>
        <Reveal sx={{ textAlign: 'center', mt: 6 }}>
          <Button
            component={RouterLink}
            to="/catalogue"
            variant="contained"
            size="large"
            endIcon={<ArrowForward />}
          >
            Commencer ma commande
          </Button>
        </Reveal>
      </Page>
    </Box>
  );
}

function Faq({ lead }: { lead: number | null }) {
  return (
    <Box component="section" aria-labelledby="faq" sx={{ pb: { xs: 8, md: 12 } }}>
      <Page>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '1fr 1.6fr' },
            gap: { xs: 3, md: 8 },
          }}
        >
          <SectionTitle id="faq" overline="Questions" title="Questions fréquentes" />
          <Reveal>
            {faq(lead).map((f) => (
              <Box
                component="details"
                key={f.q}
                sx={{
                  borderBottom: `1px solid ${sf.line}`,
                  '& summary': {
                    listStyle: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 2,
                    py: 2.25,
                    fontWeight: 700,
                    fontSize: '1.15rem',
                    color: sf.ink,
                    '&::-webkit-details-marker': { display: 'none' },
                    '&:focus-visible': { outline: `3px solid ${sf.honey}`, outlineOffset: 2 },
                  },
                  '& summary svg': {
                    transition: `transform 300ms ${sf.ease}`,
                    color: sf.terracotta,
                  },
                  '&[open] summary svg': { transform: 'rotate(45deg)' },
                }}
              >
                <summary>
                  {f.q}
                  <Add aria-hidden />
                </summary>
                <Typography
                  sx={{ pb: 2.5, color: sf.inkSoft, animation: `sf-pop 400ms ${sf.ease}` }}
                >
                  {f.a}
                </Typography>
              </Box>
            ))}
          </Reveal>
        </Box>
      </Page>
    </Box>
  );
}

function ContactBand() {
  const b = useBusiness();
  const wa = whatsappUrl(b.whatsapp, 'Bonjour, j’ai une question.');
  const tel = b.phone ? `tel:${b.phone.replace(/[^\d+]/g, '')}` : null;
  const socials = useSocials();
  const light = {
    color: sf.cream,
    borderColor: 'rgba(251,244,230,0.7)',
    '&:hover': { borderColor: sf.cream, bgcolor: 'rgba(251,244,230,0.1)' },
  };
  return (
    <Box
      component="section"
      aria-labelledby="contact-band"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        bgcolor: sf.terracotta,
        color: sf.cream,
        py: { xs: 8, md: 10 },
      }}
    >
      <BrandPattern light opacity={0.08} />
      <Page sx={{ position: 'relative' }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '1.4fr 1fr' },
            gap: 4,
            alignItems: 'center',
          }}
        >
          <SectionTitle
            id="contact-band"
            light
            overline="Contact"
            title="Une question, une commande spéciale ?"
            intro="Écrivez-nous ou appelez : nous vous répondons pour préparer votre commande."
          />
          <Reveal
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
              alignItems: { xs: 'stretch', sm: 'flex-start', md: 'flex-end' },
            }}
          >
            {wa && (
              <Button
                href={wa}
                target="_blank"
                rel="noopener"
                size="large"
                startIcon={<WhatsApp />}
                sx={{ bgcolor: sf.cream, color: sf.chocolate, '&:hover': { bgcolor: sf.semolina } }}
              >
                Écrire sur WhatsApp
              </Button>
            )}
            {tel && (
              <Button href={tel} size="large" variant="outlined" startIcon={<Phone />} sx={light}>
                Appeler
              </Button>
            )}
            <Button
              component={RouterLink}
              to="/contact"
              size="large"
              variant={wa || tel ? 'text' : 'outlined'}
              endIcon={<ArrowForward />}
              sx={wa || tel ? { color: sf.cream } : { ...light }}
            >
              Page contact
            </Button>
            {socials.length > 0 && (
              <Box sx={{ display: 'flex', gap: 1 }}>
                {socials.map((s) => (
                  <IconButton
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener"
                    aria-label={`${b.name} sur ${s.label}`}
                    sx={{ color: sf.cream, border: '1px solid rgba(251,244,230,0.5)' }}
                  >
                    {s.icon}
                  </IconButton>
                ))}
              </Box>
            )}
          </Reveal>
        </Box>
      </Page>
    </Box>
  );
}

const HomePage = () => {
  const { items, categories, defaultLeadTimeHours } = useCatalog();
  const business = useBusiness();
  useSeo({
    title: `${business.name} — Pâtisserie artisanale faite maison sur commande`,
    description:
      business.description ||
      'Pâtisserie artisanale faite maison, sur commande. Choisissez votre création et la date, puis réglez en espèces à la récupération.',
    canonicalPath: '/',
    image: business.heroImage || undefined,
  });
  return (
    <>
      <Hero />
      <Ribbon />
      <Featured items={items} />
      <Categories items={items} categories={categories} />
      <Craft items={items} />
      <StoryTeaser />
      <Steps />
      <Faq lead={defaultLeadTimeHours} />
      <ContactBand />
    </>
  );
};

export default HomePage;
