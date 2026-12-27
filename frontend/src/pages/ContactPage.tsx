import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, CircularProgress, Link, TextField, Typography } from '@mui/material';
import {
  ArrowForward,
  EmailOutlined,
  LocationOnOutlined,
  PhoneOutlined,
  PlaceOutlined,
  ScheduleOutlined,
  WhatsApp,
} from '@mui/icons-material';
import api from '../services/api';
import { useBusiness, useContactForm } from '../hooks/useBusiness';
import { useSeo } from '../hooks/useSeo';
import { whatsappUrl } from '../components/catalog/catalog';
import { useSocials } from '../components/layout/Footer';
import Reveal from '../storefront/Reveal';
import { displaySx, overlineSx, sf } from '../storefront/theme';
import { Page, PageHeader, SentCheck } from '../storefront/ui';

type Channel = {
  key: string;
  icon: JSX.Element;
  label: string;
  value: string;
  href?: string;
  external?: boolean;
};

function ContactForm() {
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '', website: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const valid =
    form.name.trim().length >= 2 &&
    (form.phone.trim() || form.email.trim()) &&
    form.message.trim().length >= 5;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setState('sending');
    setError('');
    try {
      await api.post('/contact', form);
      setState('sent');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Le message n’a pas pu être envoyé.');
      setState('idle');
    }
  };
  if (state === 'sent') {
    return (
      <Box role="status" sx={{ textAlign: 'center', py: 6, animation: `sf-pop 500ms ${sf.ease}` }}>
        <SentCheck />
        <Typography sx={{ ...displaySx, fontSize: '2rem', mt: 2 }}>
          Merci {form.name.split(' ')[0]} !
        </Typography>
        <Typography sx={{ color: sf.inkSoft, mt: 1 }}>
          Votre message est envoyé. Nous vous répondons rapidement.
        </Typography>
      </Box>
    );
  }
  return (
    <Box component="form" onSubmit={send} noValidate sx={{ display: 'grid', gap: 2 }}>
      <TextField
        label="Votre nom"
        required
        autoComplete="name"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: '1fr 1fr' },
          gap: 2,
        }}
      >
        <TextField
          label="Téléphone"
          autoComplete="tel"
          inputProps={{ inputMode: 'tel' }}
          placeholder="+216 XX XXX XXX"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </Box>
      <Typography variant="body2" sx={{ color: sf.inkMuted, mt: -1 }}>
        Un téléphone ou un e-mail, pour pouvoir vous répondre.
      </Typography>
      <TextField
        label="Votre message"
        required
        multiline
        minRows={4}
        value={form.message}
        onChange={(e) => setForm({ ...form, message: e.target.value })}
      />
      {/* champ invisible : les robots le remplissent, pas les personnes */}
      <Box
        aria-hidden
        sx={{ position: 'absolute', left: -10000, width: 1, height: 1, overflow: 'hidden' }}
      >
        <label>
          Site web
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(e) => setForm({ ...form, website: e.target.value })}
          />
        </label>
      </Box>
      {error && (
        <Typography role="alert" sx={{ color: '#A12A1F', fontWeight: 700 }}>
          {error}
        </Typography>
      )}
      <Button
        type="submit"
        variant="contained"
        size="large"
        disabled={!valid || state === 'sending'}
        startIcon={
          state === 'sending' ? <CircularProgress size={18} sx={{ color: 'inherit' }} /> : undefined
        }
        sx={{ justifySelf: 'start' }}
      >
        {state === 'sending' ? 'Envoi…' : 'Envoyer le message'}
      </Button>
    </Box>
  );
}

/** Contact : seulement les coordonnées saisies (Paramètres → Commerce). */
const ContactPage = () => {
  const b = useBusiness();
  const formEnabled = useContactForm();
  const socials = useSocials();
  const wa = whatsappUrl(b.whatsapp, 'Bonjour, j’ai une question.');
  useSeo({
    title: `Contact et commandes — ${b.name}`,
    description: `Contactez ${b.name} pour une commande ou une question.`,
    canonicalPath: '/contact',
  });
  const channels = [
    b.phone && {
      key: 'phone',
      icon: <PhoneOutlined />,
      label: 'Téléphone',
      value: b.phone,
      href: `tel:${b.phone.replace(/[^\d+]/g, '')}`,
    },
    wa && {
      key: 'wa',
      icon: <WhatsApp />,
      label: 'WhatsApp',
      value: b.whatsapp,
      href: wa,
      external: true,
    },
    b.email && {
      key: 'email',
      icon: <EmailOutlined />,
      label: 'E-mail',
      value: b.email,
      href: `mailto:${b.email}`,
    },
    b.address && {
      key: 'address',
      icon: <LocationOnOutlined />,
      label: 'Adresse',
      value: b.address,
      href: `https://www.openstreetmap.org/search?query=${encodeURIComponent(b.address)}`,
      external: true,
    },
    b.serviceArea && { key: 'area', icon: <PlaceOutlined />, label: 'Zone', value: b.serviceArea },
    b.openingHours && {
      key: 'hours',
      icon: <ScheduleOutlined />,
      label: 'Horaires',
      value: b.openingHours,
    },
  ].filter(Boolean) as Channel[];

  return (
    <>
      <PageHeader
        overline="Contact"
        title="Parlons de votre commande"
        intro="Une question, une date, une commande spéciale : voici comment nous joindre."
      />
      <Page sx={{ py: { xs: 7, md: 10 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '1fr 1.15fr' },
            gap: { xs: 5, md: 8 },
            alignItems: 'start',
          }}
        >
          <Box>
            {channels.length > 0 ? (
              <Box
                component="ul"
                sx={{
                  listStyle: 'none',
                  p: 0,
                  m: 0,
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'minmax(0,1fr)',
                    sm: channels.length > 1 ? '1fr 1fr' : 'minmax(0,1fr)',
                  },
                  gap: 2,
                }}
              >
                {channels.map((c, i) => (
                  <Reveal component="li" key={c.key} delay={i * 70}>
                    <Box
                      component={c.href ? 'a' : 'div'}
                      {...(c.href
                        ? {
                            href: c.href,
                            ...(c.external ? { target: '_blank', rel: 'noopener' } : {}),
                          }
                        : {})}
                      sx={{
                        display: 'block',
                        height: '100%',
                        p: 3,
                        borderRadius: '22px',
                        border: `1px solid ${sf.line}`,
                        bgcolor: sf.paper,
                        color: sf.ink,
                        textDecoration: 'none',
                        transition: `transform 300ms ${sf.ease}, border-color 300ms ${sf.ease}`,
                        ...(c.href && {
                          '&:hover': { transform: 'translateY(-3px)', borderColor: sf.terracotta },
                        }),
                        '&:focus-visible': { outline: `3px solid ${sf.honey}`, outlineOffset: 2 },
                      }}
                    >
                      <Box
                        sx={{
                          width: 46,
                          height: 46,
                          borderRadius: '50%',
                          display: 'grid',
                          placeItems: 'center',
                          bgcolor: sf.semolina,
                          color: sf.terracotta,
                          mb: 2,
                        }}
                      >
                        {c.icon}
                      </Box>
                      <Typography
                        component="h2"
                        sx={{ ...overlineSx, fontSize: '0.75rem', color: sf.inkMuted, mb: 0.5 }}
                      >
                        {c.label}
                      </Typography>
                      <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                        {c.value}
                      </Typography>
                    </Box>
                  </Reveal>
                ))}
              </Box>
            ) : (
              <Reveal>
                <Typography sx={{ ...displaySx, fontSize: '2rem' }}>Commandez en ligne</Typography>
                <Typography sx={{ color: sf.inkSoft, mt: 1.5 }}>
                  Choisissez votre création dans le catalogue et indiquez votre numéro : nous vous
                  rappelons pour confirmer.
                </Typography>
              </Reveal>
            )}
            {socials.length > 0 && (
              <Reveal sx={{ mt: 4 }}>
                <Typography component="h2" sx={{ ...overlineSx, mb: 1.5 }}>
                  Nous suivre
                </Typography>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                  {socials.map((s) => (
                    <Link
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noopener"
                      underline="hover"
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.75,
                        color: sf.ink,
                        fontWeight: 700,
                      }}
                    >
                      {s.icon} {s.label}
                    </Link>
                  ))}
                </Box>
              </Reveal>
            )}
          </Box>

          <Reveal
            sx={{
              p: { xs: 3, md: 5 },
              borderRadius: '28px',
              bgcolor: sf.paper,
              border: `1px solid ${sf.line}`,
              position: 'relative',
            }}
          >
            {formEnabled ? (
              <>
                <Typography
                  component="h2"
                  sx={{ ...displaySx, fontSize: { xs: '2rem', md: '2.4rem' }, mb: 1 }}
                >
                  Écrivez-nous
                </Typography>
                <Typography sx={{ color: sf.inkSoft, mb: 3 }}>
                  Votre message nous parvient directement.
                </Typography>
                <ContactForm />
              </>
            ) : (
              <>
                <Typography
                  component="h2"
                  sx={{ ...displaySx, fontSize: { xs: '2rem', md: '2.4rem' }, mb: 1 }}
                >
                  Envie de commander&nbsp;?
                </Typography>
                <Typography sx={{ color: sf.inkSoft, mb: 3 }}>
                  Choisissez une création, son format et la date dans le catalogue. Nous vous
                  rappelons pour confirmer, et vous payez en espèces à la récupération.
                </Typography>
                <Button
                  component={RouterLink}
                  to="/catalogue"
                  variant="contained"
                  size="large"
                  endIcon={<ArrowForward />}
                >
                  Voir le catalogue
                </Button>
              </>
            )}
          </Reveal>
        </Box>
      </Page>
    </>
  );
};

export default ContactPage;
