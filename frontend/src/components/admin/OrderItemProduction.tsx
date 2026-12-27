import { useState } from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';
import { Inventory2Outlined } from '@mui/icons-material';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { color, radius } from '../../theme/tokens';

type Unit = 'whole' | 'portion' | 'piece';
const ONE: Record<Unit, string> = { whole: 'entier', portion: 'portion', piece: 'pièce' };
const MANY: Record<Unit, string> = { whole: 'entiers', portion: 'portions', piece: 'pièces' };
const count = (u: Unit, q: number) => `${q} ${q > 1 ? MANY[u] : ONE[u]}`;

export interface ItemProduction {
  ordered: number;
  fromStock: number;
  toProduce: number;
  batches: number;
  unitsPerBatch: number;
  leftover: number;
  stockTaken?: boolean;
  leftoverStored?: number;
}

/**
 * Production d'un article : portions déjà prêtes, fournées à produire, portions
 * restantes, et bouton pour ranger les restantes dans le stock de portions prêtes.
 * Rien n'est rangé tout seul : sans ce bouton, les restes ne sont pas comptés.
 */
export default function OrderItemProduction({
  orderId,
  index,
  unit,
  production,
  sizeName,
  onChanged,
}: {
  orderId: string;
  index: number;
  unit: Unit;
  production: ItemProduction;
  sizeName: string;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const p = production;
  const started = !!p.stockTaken;
  const stored = (p.leftoverStored || 0) > 0;
  const store = async () => {
    setBusy(true);
    try {
      await api.post(`/orders/${orderId}/items/${index}/store-leftover`);
      toast.success(`${count(unit, p.leftover)} rangée${p.leftover > 1 ? 's' : ''} dans le stock`);
      onChanged();
    } catch {
      /* message affiché par l'intercepteur */
    }
    setBusy(false);
  };
  return (
    <Box
      data-testid={`production-${index}`}
      sx={{
        p: 1.5,
        mb: 2,
        borderRadius: `${radius.md}px`,
        border: `1px solid ${color.border}`,
        bgcolor: color.surfaceMuted,
      }}
    >
      <Typography variant="subtitle2" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        <Inventory2Outlined sx={{ fontSize: 18 }} /> Production {started ? '' : '(prévision)'}
      </Typography>
      <Box
        component="ul"
        sx={{ m: 0, mt: 0.5, pl: 2.5, '& li': { mb: 0.25 }, color: color.ink, fontSize: '0.9rem' }}
      >
        <li>Commandé : {count(unit, p.ordered)}</li>
        {p.fromStock > 0 && (
          <li>
            Déjà prêtes : {count(unit, p.fromStock)}{' '}
            {started ? '(retirées du stock)' : '(seront retirées au lancement de la préparation)'}
          </li>
        )}
        <li>
          À produire : {count(unit, p.toProduce)} → {p.batches} fournée{p.batches > 1 ? 's' : ''}
          {unit !== 'whole' && ` de ${p.unitsPerBatch}`} ({sizeName})
        </li>
        <li>
          Il restera : {p.leftover ? count(unit, p.leftover) : 'rien'}
          {stored && ' — rangées dans le stock'}
        </li>
      </Box>
      {!started && p.fromStock > 0 && (
        <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: color.inkSoft }}>
          Si une autre commande utilise ces portions avant, la préparation produira ce qui manque.
        </Typography>
      )}
      {started && p.leftover > 0 && !stored && (
        <Alert
          severity="info"
          sx={{ mt: 1 }}
          action={
            <Button size="small" onClick={store} disabled={busy}>
              Ranger
            </Button>
          }
        >
          {count(unit, p.leftover)} en trop : rangez-les pour les proposer aux prochaines commandes.
        </Alert>
      )}
    </Box>
  );
}
