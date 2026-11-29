import { Box, ButtonBase, Typography } from '@mui/material';
import { ChevronRight } from '@mui/icons-material';
import { ResponsiveDialog } from '../ui';
import { color, radius, transition } from '../../theme/tokens';

export type CashChoice =
  | 'order_payment'
  | 'other_income'
  | 'owner_deposit'
  | 'purchase'
  | 'expense'
  | 'owner_withdrawal';

interface Option {
  value: CashChoice;
  emoji: string;
  title: string;
  text: string;
}

/**
 * Une seule question selon le cas : « d'où vient l'argent ? » ou « c'était
 * pour quoi ? ». L'application range ensuite l'argent au bon endroit
 * (vente, achat de stock, frais de l'atelier, argent personnel).
 */
const OPTIONS: Record<'in' | 'out', { title: string; subtitle: string; options: Option[] }> = {
  in: {
    title: 'Entrée d’argent',
    subtitle: 'D’où vient cet argent ?',
    options: [
      {
        value: 'order_payment',
        emoji: '🧾',
        title: 'Un client paie sa commande',
        text: 'Choisissez la commande à encaisser : elle passe en « payée ».',
      },
      {
        value: 'other_income',
        emoji: '🎁',
        title: 'Pourboire ou vente sans commande',
        text: 'Argent gagné par l’atelier en dehors d’une commande. Compte dans les recettes.',
      },
      {
        value: 'owner_deposit',
        emoji: '👛',
        title: 'Mon argent personnel',
        text: 'Pour faire la monnaie ou dépanner la caisse. Ce n’est pas une vente.',
      },
    ],
  },
  out: {
    title: 'Sortie d’argent',
    subtitle: 'C’était pour quoi ?',
    options: [
      {
        value: 'purchase',
        emoji: '🛒',
        title: 'Ingrédients ou emballages',
        text: 'Le stock augmente. Recopiez le ticket ou la facture.',
      },
      {
        value: 'expense',
        emoji: '🔧',
        title: 'Frais de l’atelier',
        text: 'Gaz, électricité, réparation, nouvelle machine, ustensiles, transport…',
      },
      {
        value: 'owner_withdrawal',
        emoji: '🏦',
        title: 'Pour moi ou pour la banque',
        text: 'Argent retiré de la caisse. Ce n’est pas un frais de l’atelier.',
      },
    ],
  },
};

export default function CashChoiceDialog({
  direction,
  onClose,
  onPick,
}: {
  direction: 'in' | 'out' | null;
  onClose: () => void;
  onPick: (choice: CashChoice) => void;
}) {
  const conf = OPTIONS[direction || 'in'];
  const accent = direction === 'out' ? color.danger : color.success;
  return (
    <ResponsiveDialog
      open={!!direction}
      onClose={onClose}
      maxWidth="xs"
      title={conf.title}
      subtitle={conf.subtitle}
    >
      <Box sx={{ display: 'grid', gap: 1.25, pb: 1 }} data-testid="cash-choice">
        {conf.options.map((o) => (
          <ButtonBase
            key={o.value}
            onClick={() => onPick(o.value)}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              p: 1.5,
              textAlign: 'left',
              borderRadius: `${radius.lg}px`,
              border: `1px solid ${color.border}`,
              bgcolor: color.surface,
              transition: transition(['border-color', 'background-color']),
              '&:hover, &.Mui-focusVisible': { borderColor: accent, bgcolor: color.surfaceMuted },
            }}
          >
            <Box
              aria-hidden
              sx={{
                width: 44,
                height: 44,
                flexShrink: 0,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                fontSize: 22,
                bgcolor: direction === 'out' ? color.dangerSoft : color.successSoft,
              }}
            >
              {o.emoji}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontWeight: 700 }}>{o.title}</Typography>
              <Typography variant="body2" sx={{ color: color.inkSoft }}>
                {o.text}
              </Typography>
            </Box>
            <ChevronRight sx={{ color: color.inkMuted }} />
          </ButtonBase>
        ))}
      </Box>
    </ResponsiveDialog>
  );
}
