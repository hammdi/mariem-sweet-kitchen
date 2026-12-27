import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Box, Button, Drawer, IconButton, Typography } from '@mui/material';
import { Close, Menu as MenuIcon, Phone, ShoppingBagOutlined, WhatsApp } from '@mui/icons-material';
import BrandLogo from '../../brand/BrandLogo';
import { useBusiness } from '../../hooks/useBusiness';
import { whatsappUrl } from '../catalog/catalog';
import { displaySx, overlineSx, sf } from '../../storefront/theme';
import { Page } from '../../storefront/ui';

/** Navigation du site client : chaque entrée mène à une vraie page. */
export const NAV_ITEMS = [
  { label: 'Accueil', path: '/' },
  { label: 'Catalogue', path: '/catalogue' },
  { label: 'Notre histoire', path: '/notre-histoire' },
  { label: 'Savoir-faire', path: '/savoir-faire' },
  { label: 'Contact', path: '/contact' },
];

const Header = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const business = useBusiness();
  const { pathname } = useLocation();
  const wa = whatsappUrl(business.whatsapp);
  const tel = business.phone ? `tel:${business.phone.replace(/[^\d+]/g, '')}` : null;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 1100,
          bgcolor: scrolled ? 'rgba(251,244,230,0.92)' : sf.cream,
          backdropFilter: scrolled ? 'saturate(1.4) blur(12px)' : 'none',
          borderBottom: `1px solid ${scrolled ? sf.line : 'transparent'}`,
          boxShadow: scrolled ? '0 10px 30px -22px rgba(62,35,24,0.45)' : 'none',
          transition: `background-color 300ms ${sf.ease}, box-shadow 300ms ${sf.ease}, border-color 300ms ${sf.ease}`,
        }}
      >
        <Page>
          <Box
            component="nav"
            aria-label="Navigation principale"
            sx={{ display: 'flex', alignItems: 'center', gap: 2, height: { xs: 68, md: 80 } }}
          >
            <Box
              component={Link}
              to="/"
              aria-label={`${business.name} — accueil`}
              sx={{
                textDecoration: 'none',
                display: 'flex',
                minWidth: 0,
                borderRadius: 2,
                '&:focus-visible': { outline: `3px solid ${sf.honey}` },
              }}
            >
              <BrandLogo name={business.name} size={44} mobileSize={30} showTagline />
            </Box>
            <Box sx={{ flex: 1 }} />
            <Box
              component="ul"
              sx={{ display: { xs: 'none', lg: 'flex' }, gap: 0.5, listStyle: 'none', m: 0, p: 0 }}
            >
              {NAV_ITEMS.map((item) => (
                <li key={item.path}>
                  <Box
                    component={NavLink}
                    to={item.path}
                    end={item.path === '/'}
                    sx={{
                      position: 'relative',
                      display: 'block',
                      px: 1.5,
                      py: 1,
                      color: sf.ink,
                      fontWeight: 700,
                      fontSize: '1rem',
                      textDecoration: 'none',
                      borderRadius: 1,
                      '&::after': {
                        content: '""',
                        position: 'absolute',
                        left: 12,
                        right: 12,
                        bottom: 4,
                        height: 2,
                        bgcolor: sf.terracotta,
                        transform: 'scaleX(0)',
                        transformOrigin: 'left',
                        transition: `transform 350ms ${sf.ease}`,
                      },
                      '&:hover::after, &.active::after': { transform: 'scaleX(1)' },
                      '&.active': { color: sf.terracottaDark },
                      '&:focus-visible': { outline: `3px solid ${sf.honey}` },
                    }}
                  >
                    {item.label}
                  </Box>
                </li>
              ))}
            </Box>
            <Button
              component={Link}
              to="/catalogue"
              variant="contained"
              startIcon={<ShoppingBagOutlined />}
              sx={{ display: { xs: 'none', sm: 'inline-flex' }, ml: { lg: 1.5 } }}
            >
              Commander
            </Button>
            <IconButton
              aria-label="Ouvrir le menu"
              aria-expanded={open}
              aria-controls="menu-mobile"
              onClick={() => setOpen(true)}
              sx={{
                display: { lg: 'none' },
                color: sf.ink,
                border: `1px solid ${sf.lineStrong}`,
                width: 46,
                height: 46,
              }}
            >
              <MenuIcon />
            </IconButton>
          </Box>
        </Page>
      </Box>

      <Drawer
        anchor="right"
        open={open}
        onClose={() => setOpen(false)}
        PaperProps={{
          id: 'menu-mobile',
          sx: { width: { xs: '100%', sm: 420 }, bgcolor: sf.cream, backgroundImage: 'none' },
        }}
        transitionDuration={{ enter: 420, exit: 260 }}
      >
        <Box
          component="nav"
          aria-label="Menu"
          sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%', p: 3 }}
        >
          <Box
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 5 }}
          >
            <BrandLogo name={business.name} size={40} />
            <IconButton
              aria-label="Fermer le menu"
              onClick={() => setOpen(false)}
              sx={{ color: sf.ink, border: `1px solid ${sf.lineStrong}` }}
            >
              <Close />
            </IconButton>
          </Box>
          <Typography component="p" sx={{ ...overlineSx, mb: 2 }}>
            Menu
          </Typography>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {NAV_ITEMS.map((item, i) => (
              <Box
                component="li"
                key={item.path}
                sx={{
                  borderBottom: `1px solid ${sf.line}`,
                  animation: open ? `sf-rise 600ms ${sf.ease} both` : 'none',
                  animationDelay: `${80 + i * 60}ms`,
                }}
              >
                <Box
                  component={NavLink}
                  to={item.path}
                  end={item.path === '/'}
                  sx={{
                    ...displaySx,
                    display: 'block',
                    py: 1.6,
                    fontSize: '2rem',
                    textDecoration: 'none',
                    transition: `color 250ms ${sf.ease}, padding 250ms ${sf.ease}`,
                    '&.active': { color: sf.terracotta },
                    '&:hover': { color: sf.terracotta, pl: 1 },
                  }}
                >
                  {item.label}
                </Box>
              </Box>
            ))}
          </Box>
          <Box sx={{ flex: 1, minHeight: 32 }} />
          <Box
            sx={{
              display: 'grid',
              gap: 1.25,
              animation: open ? `sf-rise 700ms ${sf.ease} 420ms both` : 'none',
            }}
          >
            <Button
              component={Link}
              to="/catalogue"
              variant="contained"
              size="large"
              startIcon={<ShoppingBagOutlined />}
            >
              Commander
            </Button>
            {wa && (
              <Button
                href={wa}
                target="_blank"
                rel="noopener"
                variant="outlined"
                size="large"
                startIcon={<WhatsApp />}
              >
                WhatsApp
              </Button>
            )}
            {tel && (
              <Button href={tel} variant="outlined" size="large" startIcon={<Phone />}>
                Appeler
              </Button>
            )}
          </Box>
        </Box>
      </Drawer>
    </>
  );
};

export default Header;
