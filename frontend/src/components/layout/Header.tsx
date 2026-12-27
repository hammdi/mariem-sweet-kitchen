import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Button,
  IconButton,
  Box,
  useTheme,
  useMediaQuery,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
} from '@mui/material';
import { Menu as MenuIcon, Home, Cake, WhatsApp, Phone } from '@mui/icons-material';
import { useBusiness } from '../../hooks/useBusiness';
import BrandLogo from '../../brand/BrandLogo';
import { whatsappUrl } from '../catalog/catalog';
import { pub } from '../catalog/publicTheme';

const Header = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const business = useBusiness();
  // contact : seulement avec un numéro configuré (Paramètres → Commerce)
  const wa = whatsappUrl(business.whatsapp);
  const tel = business.phone ? `tel:${business.phone.replace(/[^\d+]/g, '')}` : null;

  const navigationItems = [
    { label: 'Accueil', path: '/', icon: <Home /> },
    { label: 'Catalogue', path: '/catalogue', icon: <Cake /> },
  ];

  return (
    <>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: 'white', color: 'text.primary' }}>
        <Toolbar component="nav" aria-label="Navigation principale">
          <Link
            to="/"
            aria-label={`${business.name} — accueil`}
            style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none' }}
          >
            <BrandLogo name={business.name} size={40} showTagline hideNameOnMobile />
          </Link>

          <Box sx={{ flexGrow: 1 }} />

          {!isMobile && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {navigationItems.map((item) => (
                <Button
                  key={item.path}
                  component={Link}
                  to={item.path}
                  startIcon={item.icon}
                  sx={{ color: 'text.primary' }}
                >
                  {item.label}
                </Button>
              ))}
            </Box>
          )}

          <Box sx={{ flexGrow: 1 }} />

          {(wa || tel) && (
            <Button
              variant="outlined"
              size="small"
              href={wa || tel!}
              target={wa ? '_blank' : undefined}
              rel={wa ? 'noopener' : undefined}
              startIcon={wa ? <WhatsApp /> : <Phone />}
              sx={{
                mr: 1,
                fontSize: { xs: '0.8rem', sm: '0.875rem' },
                color: pub.accent,
                borderColor: pub.accent,
              }}
            >
              Nous contacter
            </Button>
          )}

          {isMobile && (
            <IconButton
              color="inherit"
              onClick={() => setMobileMenuOpen(true)}
              sx={{ ml: 1 }}
              aria-label="Ouvrir le menu"
            >
              <MenuIcon />
            </IconButton>
          )}
        </Toolbar>
      </AppBar>

      <Drawer anchor="right" open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)}>
        <Box component="nav" aria-label="Menu" sx={{ width: 250, pt: 2 }}>
          <List>
            {navigationItems.map((item) => (
              <ListItemButton
                key={item.path}
                component={Link}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
              >
                <ListItemText primary={item.label} />
              </ListItemButton>
            ))}
          </List>
        </Box>
      </Drawer>
    </>
  );
};

export default Header;
