import { Box, Button, IconButton, Link, Typography } from '@mui/material';
import {
  ArrowForward,
  Email,
  Facebook,
  Instagram,
  LocationOn,
  LockOutlined,
  Phone,
  Place,
  Schedule,
  WhatsApp,
} from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';
import { useBusiness } from '../../hooks/useBusiness';
import BrandLogo from '../../brand/BrandLogo';
import { whatsappUrl } from '../catalog/catalog';
import { pub } from '../catalog/publicTheme';
import { displaySx, overlineSx, sf } from '../../storefront/theme';
import { BrandPattern, Page, PatternBand } from '../../storefront/ui';
import { NAV_ITEMS } from './Header';

/**
 * Pied de page du site client. Coordonnées et réseaux sociaux affichés
 * seulement s'ils sont saisis dans Paramètres → Commerce (rien d'inventé).
 */
const TikTok = () => (
  <Box
    component="svg"
    viewBox="0 0 24 24"
    sx={{ width: 22, height: 22, fill: 'currentColor' }}
    aria-hidden
  >
    <path d="M16.6 5.8a4.3 4.3 0 0 1-1-2.8h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.8 5.8 0 1 0 4.9 5.7V9.1a7.4 7.4 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.3-1.6Z" />
  </Box>
);

export function useSocials() {
  const b = useBusiness();
  return [
    { url: b.facebookUrl, label: 'Facebook', icon: <Facebook /> },
    { url: b.instagramUrl, label: 'Instagram', icon: <Instagram /> },
    { url: b.tiktokUrl, label: 'TikTok', icon: <TikTok /> },
  ].filter((s) => s.url);
}

const heading = { ...overlineSx, color: sf.honey, fontSize: '0.76rem', mb: 2 } as const;

const Footer = () => {
  const b = useBusiness();
  const wa = whatsappUrl(b.whatsapp);
  const socials = useSocials();
  const contacts = [
    b.phone && {
      icon: <Phone fontSize="small" />,
      text: b.phone,
      href: `tel:${b.phone.replace(/[^\d+]/g, '')}`,
    },
    wa && { icon: <WhatsApp fontSize="small" />, text: 'WhatsApp', href: wa },
    b.email && { icon: <Email fontSize="small" />, text: b.email, href: `mailto:${b.email}` },
    b.address && { icon: <LocationOn fontSize="small" />, text: b.address },
    b.serviceArea && { icon: <Place fontSize="small" />, text: b.serviceArea },
    b.openingHours && { icon: <Schedule fontSize="small" />, text: b.openingHours },
  ].filter(Boolean) as { icon: JSX.Element; text: string; href?: string }[];

  return (
    <Box
      component="footer"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        bgcolor: pub.footerBg,
        color: pub.footerText,
        mt: 'auto',
      }}
    >
      <PatternBand height={28} size={56} />
      <BrandPattern light opacity={0.05} />
      <Page sx={{ position: 'relative', pt: { xs: 7, md: 9 }, pb: 4 }}>
        {/* Appel à commander */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            alignItems: { md: 'center' },
            justifyContent: 'space-between',
            gap: 3,
            pb: { xs: 5, md: 7 },
            mb: { xs: 5, md: 7 },
            borderBottom: '1px solid rgba(251,244,230,0.16)',
          }}
        >
          <Typography
            component="p"
            sx={{
              ...displaySx,
              color: sf.cream,
              fontSize: { xs: '2rem', md: '2.8rem' },
              maxWidth: 640,
            }}
          >
            Une envie, une date&nbsp;? Commandez votre prochaine création.
          </Typography>
          <Button
            component={RouterLink}
            to="/catalogue"
            size="large"
            endIcon={<ArrowForward />}
            sx={{
              bgcolor: sf.cream,
              color: sf.chocolate,
              alignSelf: { xs: 'flex-start', md: 'center' },
              '&:hover': { bgcolor: sf.semolina },
            }}
          >
            Voir le catalogue
          </Button>
        </Box>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0,1fr)',
              sm: 'repeat(2, minmax(0,1fr))',
              md: '1.4fr 1fr 1.2fr',
            },
            gap: { xs: 4, md: 6 },
          }}
        >
          <Box>
            <BrandLogo name={b.name} size={48} tone="light" showTagline wrap />
            <Typography
              variant="body2"
              sx={{ mt: 2, mb: 2.5, color: pub.footerMuted, maxWidth: 380 }}
            >
              {b.description ||
                'Pâtisserie artisanale faite maison, sur commande. Découvrez nos créations et commandez en quelques clics.'}
            </Typography>
            {socials.length > 0 && (
              <Box sx={{ display: 'flex', gap: 1 }}>
                {socials.map((s) => (
                  <IconButton
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener"
                    aria-label={`${b.name} sur ${s.label}`}
                    sx={{
                      color: pub.footerText,
                      border: '1px solid rgba(251,244,230,0.3)',
                      transition: `background-color 250ms ${sf.ease}, color 250ms ${sf.ease}`,
                      '&:hover': { bgcolor: sf.cream, color: sf.chocolate },
                    }}
                  >
                    {s.icon}
                  </IconButton>
                ))}
              </Box>
            )}
          </Box>

          <Box component="nav" aria-label="Pied de page">
            <Typography component="h2" sx={heading}>
              Le site
            </Typography>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.1 }}>
              {NAV_ITEMS.map((item) => (
                <li key={item.path}>
                  <Link component={RouterLink} to={item.path} color="inherit" underline="hover">
                    {item.label}
                  </Link>
                </li>
              ))}
            </Box>
          </Box>

          <Box>
            <Typography component="h2" sx={heading}>
              Contact
            </Typography>
            <Box sx={{ display: 'grid', gap: 1.1 }}>
              {contacts.map((c) => (
                <Box key={c.text} sx={{ display: 'flex', alignItems: 'center', gap: 1.1 }}>
                  <Box sx={{ color: sf.honey, display: 'flex' }}>{c.icon}</Box>
                  {c.href ? (
                    <Link
                      href={c.href}
                      color="inherit"
                      underline="hover"
                      {...(c.href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})}
                    >
                      {c.text}
                    </Link>
                  ) : (
                    <Typography variant="body2">{c.text}</Typography>
                  )}
                </Box>
              ))}
              <Link
                component={RouterLink}
                to="/contact"
                color="inherit"
                underline="hover"
                sx={{ fontWeight: 700 }}
              >
                {contacts.length ? 'Toutes les façons de nous joindre' : 'Nous contacter'}
              </Link>
            </Box>
          </Box>
        </Box>

        <Box
          sx={{
            borderTop: '1px solid rgba(251,244,230,0.16)',
            mt: { xs: 5, md: 7 },
            pt: 3,
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            justifyContent: 'space-between',
            alignItems: { sm: 'center' },
            gap: 1.5,
          }}
        >
          <Typography variant="body2" sx={{ color: pub.footerMuted }}>
            © {new Date().getFullYear()} {b.name}. Tous droits réservés.
          </Typography>
          {/* Accès gestion : connexion si besoin, sinon tableau de bord */}
          <Link
            href="/admin"
            rel="nofollow"
            color="inherit"
            underline="hover"
            variant="body2"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color: pub.footerMuted }}
          >
            <LockOutlined sx={{ fontSize: 16 }} /> Espace de gestion
          </Link>
        </Box>
      </Page>
    </Box>
  );
};

export default Footer;
