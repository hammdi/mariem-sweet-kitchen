import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  Alert,
  Box,
  Button,
  IconButton,
  InputAdornment,
  LinearProgress,
  TextField,
  Typography,
} from '@mui/material';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import api from '../../services/api';
import { ResponsiveDialog } from '../ui';
import { color } from '../../theme/tokens';

/** Signalé par le serveur à la connexion : mot de passe d'exemple ou trop simple. */
export const WEAK_PASSWORD_KEY = 'mk.weakPassword';
/** Ouvre la fenêtre « Changer mon mot de passe » depuis n'importe où. */
export const openChangePassword = () => window.dispatchEvent(new Event('mk:change-password'));

const readWeak = () => {
  try {
    return localStorage.getItem(WEAK_PASSWORD_KEY) === '1';
  } catch {
    return false;
  }
};

/** Force indicative : longueur + variété (minuscules, majuscules, chiffres, symboles). */
export function passwordStrength(pwd: string): { score: number; label: string } {
  if (!pwd) return { score: 0, label: '' };
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pwd)).length;
  const score = Math.min(
    4,
    (pwd.length >= 8 ? 1 : 0) + (pwd.length >= 12 ? 1 : 0) + Math.max(0, variety - 1)
  );
  return { score, label: ['Trop court', 'Faible', 'Moyen', 'Bon', 'Très bon'][score] };
}

/**
 * Bandeau « mot de passe trop simple » + fenêtre de changement du mot de passe.
 * Le changement exige l'ancien mot de passe ; le serveur refuse les mots de
 * passe trop courts ou connus.
 */
export default function PasswordGuard() {
  const [weak, setWeak] = useState(readWeak);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => {
      setForm({ current: '', next: '', confirm: '' });
      setOpen(true);
    };
    window.addEventListener('mk:change-password', onOpen);
    return () => window.removeEventListener('mk:change-password', onOpen);
  }, []);

  const strength = passwordStrength(form.next);
  const issue = !form.current
    ? 'Saisissez votre mot de passe actuel'
    : form.next.length < 8
      ? 'Le nouveau mot de passe doit contenir au moins 8 caractères'
      : form.next === form.current
        ? 'Le nouveau mot de passe doit être différent de l’ancien'
        : form.confirm !== form.next
          ? 'La confirmation ne correspond pas'
          : null;

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/auth/password', { currentPassword: form.current, newPassword: form.next });
      try {
        localStorage.removeItem(WEAK_PASSWORD_KEY);
      } catch {
        /* stockage indisponible : sans conséquence */
      }
      setWeak(false);
      setOpen(false);
      toast.success('Mot de passe changé. Utilisez-le à la prochaine connexion.');
    } catch {
      /* message du serveur affiché par l'intercepteur */
    }
    setSaving(false);
  };

  const field = (key: 'current' | 'next' | 'confirm', label: string, autoComplete: string) => (
    <TextField
      fullWidth
      label={label}
      type={show ? 'text' : 'password'}
      autoComplete={autoComplete}
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      InputProps={{
        endAdornment: (
          <InputAdornment position="end">
            <IconButton
              aria-label={show ? 'Masquer les mots de passe' : 'Afficher les mots de passe'}
              onClick={() => setShow(!show)}
              edge="end"
            >
              {show ? <VisibilityOff /> : <Visibility />}
            </IconButton>
          </InputAdornment>
        ),
      }}
    />
  );

  return (
    <>
      {weak && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          data-testid="weak-password-banner"
          action={
            <Button color="inherit" size="small" onClick={openChangePassword}>
              Changer maintenant
            </Button>
          }
        >
          Votre mot de passe est trop simple (ou c’est celui d’exemple). Changez-le pour protéger la
          caisse, les clients et les prix.
        </Alert>
      )}
      <ResponsiveDialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="xs"
        title="Changer mon mot de passe"
        subtitle="Au moins 8 caractères. Une phrase facile à retenir est un bon choix (ex : Gateau-Fraise-Dimanche)."
        actions={
          <>
            <Button onClick={() => setOpen(false)}>Annuler</Button>
            <Button variant="contained" disabled={!!issue || saving} onClick={save}>
              {saving ? 'Enregistrement…' : 'Changer le mot de passe'}
            </Button>
          </>
        }
      >
        <Box sx={{ display: 'grid', gap: 2, mt: 0.5 }}>
          {field('current', 'Mot de passe actuel', 'current-password')}
          {field('next', 'Nouveau mot de passe', 'new-password')}
          {form.next && (
            <Box sx={{ mt: -1 }}>
              <LinearProgress
                variant="determinate"
                value={(strength.score / 4) * 100}
                color={strength.score >= 3 ? 'success' : strength.score >= 2 ? 'warning' : 'error'}
                sx={{ height: 6 }}
              />
              <Typography variant="caption" sx={{ color: color.inkSoft }}>
                Force : {strength.label}
              </Typography>
            </Box>
          )}
          {field('confirm', 'Confirmer le nouveau mot de passe', 'new-password')}
          {issue && (form.next || form.confirm) && (
            <Typography variant="body2" sx={{ color: color.warningDark }}>
              {issue}
            </Typography>
          )}
        </Box>
      </ResponsiveDialog>
    </>
  );
}
