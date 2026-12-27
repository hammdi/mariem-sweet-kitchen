import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, ButtonBase, InputAdornment, Skeleton, TextField, Typography } from '@mui/material';
import { Search } from '@mui/icons-material';
import CatalogCard from '../components/catalog/CatalogCard';
import { useCatalog } from '../components/catalog/useCatalog';
import { useBusiness } from '../hooks/useBusiness';
import { useSeo } from '../hooks/useSeo';
import { BRAND } from '../brand/brand';
import Reveal from '../storefront/Reveal';
import { categoryLabel } from '../storefront/content';
import { displaySx, sf } from '../storefront/theme';
import { Page, PageHeader } from '../storefront/ui';

/** Catalogue client : photos, descriptions, formats et prix — sans composition. */
const RecipesPage = () => {
  const [params, setParams] = useSearchParams();
  const category = params.get('categorie') || '';
  const [search, setSearch] = useState('');
  const { items, categories } = useCatalog({ search, category });
  const business = useBusiness();
  useSeo({
    title: `Catalogue — gâteaux et pâtisseries faits maison | ${business.name}`,
    description:
      'Toutes nos créations faites maison : photos, formats et prix. Commandez en ligne, paiement en espèces à la récupération.',
    canonicalPath: '/catalogue',
  });
  const setCategory = (c: string) => {
    const next = new URLSearchParams(params);
    if (c) next.set('categorie', c);
    else next.delete('categorie');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        overline="Fait maison, sur commande"
        title="Notre catalogue"
        intro="Choisissez votre création, son format et la date : nous vous rappelons pour confirmer."
      >
        <TextField
          placeholder="Rechercher une création…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          inputProps={{ 'aria-label': 'Rechercher une création' }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search sx={{ color: sf.terracotta }} />
              </InputAdornment>
            ),
          }}
          sx={{
            mt: 4,
            width: { xs: '100%', sm: 460 },
            '& .MuiOutlinedInput-root': { borderRadius: 999, pl: 1 },
          }}
        />
      </PageHeader>

      <Page sx={{ py: { xs: 5, md: 8 } }}>
        {/* Pendant le chargement : place réservée pour les filtres et le compteur (pas de décalage) */}
        {items === null && categories.length === 0 && (
          <Box aria-hidden>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: { xs: 3.5, md: 5 } }}>
              {[64, 96, 110, 88].map((w) => (
                <Skeleton
                  key={w}
                  variant="rounded"
                  sx={{ width: w, height: 42, borderRadius: 999 }}
                />
              ))}
            </Box>
            <Skeleton variant="text" sx={{ width: 110, mb: 2.5, fontSize: '0.95rem' }} />
          </Box>
        )}

        {categories.length > 1 && (
          <Box
            role="group"
            aria-label="Catégories"
            sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: { xs: 3.5, md: 5 } }}
          >
            {['', ...categories].map((c) => {
              const active = category === c;
              return (
                <ButtonBase
                  key={c || 'all'}
                  aria-pressed={active}
                  onClick={() => setCategory(c)}
                  sx={{
                    px: 2.25,
                    py: 1,
                    borderRadius: 999,
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    border: `1px solid ${active ? sf.chocolate : sf.lineStrong}`,
                    bgcolor: active ? sf.chocolate : sf.paper,
                    color: active ? sf.cream : sf.ink,
                    transition: `background-color 250ms ${sf.ease}, border-color 250ms ${sf.ease}, color 250ms ${sf.ease}`,
                    '&:hover': { borderColor: sf.chocolate },
                    '&.Mui-focusVisible': { outline: `3px solid ${sf.honey}`, outlineOffset: 2 },
                  }}
                >
                  {c ? categoryLabel(c) : 'Tout'}
                </ButtonBase>
              );
            })}
          </Box>
        )}

        {items !== null && items.length > 0 && (
          <Typography aria-live="polite" sx={{ color: sf.inkMuted, mb: 2.5, fontSize: '0.95rem' }}>
            {items.length} création{items.length > 1 ? 's' : ''}
            {category ? ` · ${categoryLabel(category)}` : ''}
          </Typography>
        )}

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(3, minmax(0, 1fr))',
            },
            gap: { xs: 2.5, md: 3 },
          }}
        >
          {items === null
            ? [0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} variant="rounded" sx={{ height: 440, borderRadius: '24px' }} />
              ))
            : items.map((item, i) =>
                i < 3 ? (
                  <CatalogCard key={item._id} item={item} headingLevel="h2" priority />
                ) : (
                  <Reveal key={item._id} delay={(i % 3) * 80}>
                    <CatalogCard item={item} headingLevel="h2" />
                  </Reveal>
                )
              )}
        </Box>

        {items !== null && items.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 8 }}>
            <Box
              component="img"
              src={BRAND.assets.symbol}
              alt=""
              sx={{ width: 72, opacity: 0.8 }}
            />
            <Typography sx={{ ...displaySx, fontSize: '2rem', mt: 2 }}>
              {search || category ? 'Aucune création ne correspond' : 'Le catalogue arrive bientôt'}
            </Typography>
            <Typography sx={{ color: sf.inkSoft, mt: 1 }}>
              {search || category
                ? 'Essayez un autre mot ou une autre catégorie.'
                : 'Revenez très vite !'}
            </Typography>
          </Box>
        )}
      </Page>
    </>
  );
};

export default RecipesPage;
