import { Box, Checkbox, FormControlLabel, Typography } from '@mui/material';
import { Inventory2Outlined } from '@mui/icons-material';
import { color, radius } from '../../theme/tokens';
import { formatDT } from '../../utils/format';
import type { RecipePackagingLine } from '../../types/admin';

const RULE_TEXT: Record<RecipePackagingLine['rule'], string> = {
  per_order: 'par commande',
  per_unit: 'par unité',
  per_lot: 'par lot',
  per_size: 'par taille',
};

/**
 * Emballages ASSOCIÉS À LA RECETTE pour un article (calculateur, nouvelle commande) :
 * obligatoires (comptés, marge comprise) et options proposées au client (cases à cocher).
 * Les prix viennent du serveur (devis) ; ici on ne fait qu'afficher et choisir.
 */
export default function RecipePackagingLines({
  counted,
  offers,
  selected,
  onChange,
}: {
  counted: RecipePackagingLine[];
  offers: RecipePackagingLine[];
  selected: string[];
  onChange?: (next: string[]) => void;
}) {
  const required = counted.filter((l) => l.required);
  if (required.length === 0 && offers.length === 0) return null;
  return (
    <Box
      data-testid="recipe-packaging"
      sx={{ mt: 1.5, p: 1.25, borderRadius: `${radius.sm}px`, bgcolor: color.bgSubtle }}
    >
      <Typography
        variant="caption"
        sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: color.inkSoft, mb: 0.5 }}
      >
        <Inventory2Outlined sx={{ fontSize: 16 }} /> Emballages de la recette (marge comprise)
      </Typography>
      {required.map((l) => (
        <Typography
          key={l.packagingId}
          variant="body2"
          sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}
        >
          <span>
            ✓ {l.name} × {l.quantity}{' '}
            <Box component="span" sx={{ color: color.inkMuted }}>
              ({RULE_TEXT[l.rule]}
              {l.sharedWithItem !== null && l.sharedWithItem !== undefined
                ? `, déjà compté sur l’article ${l.sharedWithItem + 1}`
                : ''}
              )
            </Box>
          </span>
          <span>{formatDT(l.total, 3)}</span>
        </Typography>
      ))}
      {offers.map((o) => {
        const chosen = counted.find((c) => c.packagingId === o.packagingId);
        return (
          <FormControlLabel
            key={o.packagingId}
            sx={{ display: 'flex', mr: 0, my: -0.25 }}
            control={
              <Checkbox
                size="small"
                checked={selected.includes(o.packagingId)}
                disabled={!onChange}
                onChange={(e) =>
                  onChange?.(
                    e.target.checked
                      ? [...selected, o.packagingId]
                      : selected.filter((x) => x !== o.packagingId)
                  )
                }
              />
            }
            label={
              <Typography variant="body2">
                {o.name} × {o.quantity} — option client +{formatDT((chosen || o).total, 3)}
              </Typography>
            }
          />
        );
      })}
    </Box>
  );
}
