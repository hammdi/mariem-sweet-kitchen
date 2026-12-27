import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';
import { ArrowBack, ArrowForward } from '@mui/icons-material';
import { useSeo } from '../hooks/useSeo';
import { BRAND } from '../brand/brand';
import { displaySx, overlineSx, sf } from '../storefront/theme';
import { BrandPattern, Page } from '../storefront/ui';

/** Page introuvable (le serveur renvoie aussi le code 404). */
const NotFoundPage = () => {
  const navigate = useNavigate();
  useSeo({
    title: 'Page introuvable',
    description: 'Cette page n’existe pas ou plus.',
    canonicalPath: null,
    noindex: true,
  });
  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        bgcolor: sf.semolina,
        py: { xs: 10, md: 14 },
      }}
    >
      <BrandPattern opacity={0.08} />
      <Page
        sx={{
          position: 'relative',
          textAlign: 'center',
          animation: `sf-rise 900ms ${sf.ease} both`,
        }}
      >
        <Box component="img" src={BRAND.assets.symbol} alt="" width={88} height={88} />
        <Typography component="p" sx={{ ...overlineSx, mt: 3 }}>
          Erreur 404
        </Typography>
        <Typography
          component="h1"
          sx={{ ...displaySx, fontSize: { xs: '2.6rem', md: '3.8rem' }, mt: 1.5 }}
        >
          Cette page n’existe pas
        </Typography>
        <Typography sx={{ color: sf.inkSoft, mt: 2, maxWidth: 520, mx: 'auto' }}>
          Elle a peut-être été déplacée. Nos créations, elles, sont toujours au catalogue.
        </Typography>
        <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap', mt: 4 }}>
          <Button
            component={RouterLink}
            to="/catalogue"
            variant="contained"
            size="large"
            endIcon={<ArrowForward />}
          >
            Voir le catalogue
          </Button>
          <Button
            variant="outlined"
            size="large"
            startIcon={<ArrowBack />}
            onClick={() => navigate(-1)}
          >
            Page précédente
          </Button>
        </Box>
      </Page>
    </Box>
  );
};

export default NotFoundPage;
