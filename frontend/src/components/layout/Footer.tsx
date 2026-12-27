import { Box, Container, Typography, Link, Grid, IconButton } from '@mui/material';
import {
  Facebook,
  Instagram,
  Email,
  Phone,
  LocationOn,
  LockOutlined,
  WhatsApp,
  Schedule,
  Place,
} from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';
import { useBusiness } from '../../hooks/useBusiness';
import BrandLogo from '../../brand/BrandLogo';
import { whatsappUrl } from '../catalog/catalog';
import { pub } from '../catalog/publicTheme';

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

const Footer = () => {
  const b = useBusiness();
  const wa = whatsappUrl(b.whatsapp);
  const socials = [
    { url: b.facebookUrl, label: 'Facebook', icon: <Facebook /> },
    { url: b.instagramUrl, label: 'Instagram', icon: <Instagram /> },
    { url: b.tiktokUrl, label: 'TikTok', icon: <TikTok /> },
  ].filter((s) => s.url);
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
      sx={{ bgcolor: pub.footerBg, color: pub.footerText, py: 4, mt: 'auto' }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={{ xs: 3, md: 4 }}>
          <Grid item xs={12} md={5}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <BrandLogo name={b.name} size={44} tone="light" showTagline />
            </Box>
            <Typography variant="body2" sx={{ mb: 2, color: pub.footerMuted }}>
              {b.description ||
                'Pâtisserie artisanale faite maison, sur commande. Découvrez nos créations et commandez en quelques clics.'}
            </Typography>
            {socials.length > 0 && (
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                {socials.map((s) => (
                  <IconButton
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener"
                    aria-label={`${b.name} sur ${s.label}`}
                    sx={{ color: pub.footerText }}
                  >
                    {s.icon}
                  </IconButton>
                ))}
              </Box>
            )}
          </Grid>

          <Grid item xs={12} sm={6} md={3}>
            <Typography component="h2" sx={{ mb: 1.5, fontWeight: 700, fontSize: '1.05rem' }}>
              Liens rapides
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link component={RouterLink} to="/" color="inherit" underline="hover">
                Accueil
              </Link>
              <Link component={RouterLink} to="/catalogue" color="inherit" underline="hover">
                Catalogue
              </Link>
              {/* Accès gestion : connexion si besoin, sinon tableau de bord */}
              <Link
                href="/admin"
                rel="nofollow"
                color="inherit"
                underline="hover"
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
              >
                <LockOutlined sx={{ fontSize: 16 }} /> Espace de gestion
              </Link>
            </Box>
          </Grid>

          {contacts.length > 0 && (
            <Grid item xs={12} sm={6} md={4}>
              <Typography component="h2" sx={{ mb: 1.5, fontWeight: 700, fontSize: '1.05rem' }}>
                Contact
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {contacts.map((c) => (
                  <Box key={c.text} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {c.icon}
                    {c.href ? (
                      <Link
                        href={c.href}
                        color="inherit"
                        underline="hover"
                        {...(c.href.startsWith('http')
                          ? { target: '_blank', rel: 'noopener' }
                          : {})}
                      >
                        {c.text}
                      </Link>
                    ) : (
                      <Typography variant="body2">{c.text}</Typography>
                    )}
                  </Box>
                ))}
              </Box>
            </Grid>
          )}
        </Grid>

        <Box
          sx={{ borderTop: '1px solid rgba(251,241,230,0.25)', mt: 3, pt: 3, textAlign: 'center' }}
        >
          <Typography variant="body2" sx={{ color: pub.footerMuted }}>
            © {new Date().getFullYear()} {b.name}. Tous droits réservés.
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;
