import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { Add, DeleteOutline } from '@mui/icons-material';
import { color, radius } from '../../theme/tokens';
import { formatDT } from '../../utils/format';
import { PackagingOption, packagingTypeOf } from '../../utils/packaging';
import { PublicPackaging, packagingCount, roundMoney } from '../catalog/catalog';
import type { SaleDraft } from './VariantSaleEditor';

/**
 * Les emballages du brouillon tels que le client les verra (prix = coût + marge),
 * même formule que le serveur : coût arrondi au 1/10 000, puis × (1 + marge).
 */
export function packagingAsPublic(
  drafts: PackagingDraft[],
  options: PackagingOption[] | null,
  marginPercent: number | null
): PublicPackaging[] {
  return drafts.flatMap((r) => {
    const o = (options || []).find((x) => x._id === r.packagingId);
    const quantity = Number(r.quantity);
    if (!o || !(quantity > 0)) return [];
    const unitCost = Math.round(o.pricePerUnit * 10000) / 10000;
    return [
      {
        id: o._id,
        name: o.name,
        rule: r.rule,
        quantity,
        lotSize: r.rule === 'per_lot' ? Number(r.lotSize) || 1 : null,
        appliesTo: r.appliesTo,
        required: r.required,
        unitSalePrice: marginPercent === null ? null : unitCost * (1 + marginPercent / 100),
      },
    ];
  });
}

/**
 * EMBALLAGES ASSOCIÉS à une taille de recette (module Emballages).
 * Obligatoires : comptés dans le prix de revient, puis la marge de l'atelier.
 * Facultatifs : proposés au client en supplément, comptés seulement s'il les choisit.
 * Mêmes règles que le serveur (backend/src/services/recipePackaging.ts).
 */
export type PackagingRule = 'per_order' | 'per_unit' | 'per_lot' | 'per_size';
export type PackagingScope = 'all' | 'whole' | 'retail';

export interface PackagingDraft {
  packagingId: string;
  quantity: number | '';
  rule: PackagingRule;
  lotSize: number | '';
  appliesTo: PackagingScope;
  required: boolean;
}

export const PACKAGING_RULES: { value: PackagingRule; label: string; help: string }[] = [
  {
    value: 'per_unit',
    label: 'Par unité vendue',
    help: 'Pour chaque portion, pièce ou gâteau vendu (ex : 1 caissette par portion)',
  },
  {
    value: 'per_lot',
    label: 'Par lot',
    help: 'Pour chaque lot de N unités (ex : 1 boîte de 6 → 12 muffins = 2 boîtes)',
  },
  {
    value: 'per_size',
    label: 'Par taille préparée',
    help: 'Pour chaque gâteau ou plateau préparé (ex : 1 semelle par gâteau)',
  },
  {
    value: 'per_order',
    label: 'Par commande',
    help: 'Une seule fois par commande, partagé si plusieurs produits l’utilisent (ex : 1 sac)',
  },
];

const SCOPES: { value: PackagingScope; label: string }[] = [
  { value: 'all', label: 'Tous les formats' },
  { value: 'whole', label: 'Format entier seulement' },
  { value: 'retail', label: 'Portions / pièces seulement' },
];

export const packagingDraftFrom = (lines: any[] | undefined): PackagingDraft[] =>
  (lines || []).map((l) => ({
    packagingId: typeof l.packagingId === 'object' ? l.packagingId?._id : l.packagingId,
    quantity: l.quantity ?? 1,
    rule: (['per_order', 'per_unit', 'per_lot', 'per_size'] as const).includes(l.rule)
      ? l.rule
      : 'per_unit',
    lotSize: l.lotSize ?? '',
    appliesTo: l.appliesTo === 'whole' || l.appliesTo === 'retail' ? l.appliesTo : 'all',
    required: l.required !== false,
  }));

export const packagingToBody = (rows: PackagingDraft[]) =>
  rows
    .filter((r) => r.packagingId)
    .map((r) => ({
      packagingId: r.packagingId,
      quantity: Number(r.quantity),
      rule: r.rule,
      lotSize: r.rule === 'per_lot' ? Number(r.lotSize) : null,
      appliesTo: r.appliesTo,
      required: r.required,
    }));

/** Message d'erreur (ou null) avant l'enregistrement — mêmes règles que le serveur. */
export function packagingDraftError(rows: PackagingDraft[], sizeName: string) {
  const where = `Taille « ${sizeName || '?'} » — emballages`;
  if (rows.length > 10) return `${where} : 10 au maximum`;
  for (const r of rows) {
    if (!r.packagingId) return `${where} : choisissez l’emballage de chaque ligne`;
    const q = Number(r.quantity);
    if (!(q > 0 && q <= 1000)) return `${where} : quantité entre 0 et 1000`;
    if (r.rule === 'per_lot' && !(Number.isInteger(Number(r.lotSize)) && Number(r.lotSize) >= 1))
      return `${where} : indiquez combien d’unités contient un lot`;
  }
  const overlap = rows.some((a, i) =>
    rows.some(
      (b, j) =>
        j > i &&
        a.packagingId === b.packagingId &&
        (a.appliesTo === 'all' || b.appliesTo === 'all' || a.appliesTo === b.appliesTo)
    )
  );
  return overlap ? `${where} : le même emballage est associé deux fois au même format` : null;
}

const unitWord = (unit: SaleDraft['unit'], n: number) =>
  unit === 'portion'
    ? `portion${n > 1 ? 's' : ''}`
    : unit === 'piece'
      ? `pièce${n > 1 ? 's' : ''}`
      : `gâteau${n > 1 ? 'x' : ''} entier${n > 1 ? 's' : ''}`;

export default function VariantPackagingEditor({
  value,
  onChange,
  options,
  sale,
  portions,
  marginPercent,
}: {
  value: PackagingDraft[];
  onChange: (next: PackagingDraft[]) => void;
  options: PackagingOption[] | null;
  sale: SaleDraft;
  portions: number;
  marginPercent: number | null;
}) {
  const navigate = useNavigate();
  const list = options || [];
  const per = sale.unit === 'whole' ? 1 : Number(sale.unitsPerRecipe) || portions || 1;
  const [previewQty, setPreviewQty] = useState<number>(Math.max(1, Number(sale.minQuantity) || 1));
  const bothFormats = sale.unit !== 'whole' && sale.allowWhole;
  const factor = marginPercent === null ? null : 1 + marginPercent / 100;

  const update = (i: number, patch: Partial<PackagingDraft>) =>
    onChange(value.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const add = () =>
    onChange([
      ...value,
      {
        packagingId: '',
        quantity: 1,
        rule: sale.unit === 'whole' ? 'per_unit' : 'per_lot',
        lotSize: sale.unit === 'whole' ? '' : per,
        appliesTo: 'all',
        required: true,
      },
    ]);

  // Aperçu : format principal, quantité choisie
  const recipeQuantity = sale.unit === 'whole' ? previewQty : Math.ceil(previewQty / per);
  const preview = value
    .filter((r) => r.packagingId && Number(r.quantity) > 0)
    .filter((r) => r.appliesTo === 'all' || (r.appliesTo === 'whole') === (sale.unit === 'whole'))
    .map((r) => {
      const o = list.find((x) => x._id === r.packagingId);
      const count = packagingCount(
        { quantity: Number(r.quantity), rule: r.rule, lotSize: Number(r.lotSize) || 1 },
        previewQty,
        recipeQuantity
      );
      const unitCost = o ? Math.round(o.pricePerUnit * 10000) / 10000 : 0;
      return {
        r,
        name: o?.name || '?',
        count,
        cost: roundMoney(count * unitCost),
        price: factor === null ? null : roundMoney(count * unitCost * factor),
      };
    });
  const required = preview.filter((p) => p.r.required);
  const sum = (rows: typeof preview, k: 'cost' | 'price') =>
    roundMoney(rows.reduce((s, p) => s + (p[k] || 0), 0));

  return (
    <Box
      sx={{ p: 2, borderRadius: `${radius.md}px`, border: `1px solid ${color.border}` }}
      data-testid="variant-packaging"
    >
      <Typography variant="overline" sx={{ color: color.inkSoft, display: 'block' }}>
        Emballages associés
      </Typography>
      <Typography variant="body2" sx={{ color: color.inkSoft, mb: 1.5 }}>
        Obligatoires : comptés dans le prix de revient puis la marge
        {marginPercent !== null ? ` (${marginPercent} %)` : ''}. Facultatifs : proposés au client en
        supplément.
      </Typography>

      {options && options.length === 0 && (
        <Alert
          severity="info"
          action={
            <Button size="small" onClick={() => navigate('/admin/packaging')}>
              Emballages
            </Button>
          }
          sx={{ mb: 1.5 }}
        >
          Aucun emballage enregistré. Ajoutez d’abord vos boîtes, supports, sacs…
        </Alert>
      )}

      <Box sx={{ display: 'grid', gap: 1.5 }}>
        {value.map((r, i) => {
          const o = list.find((x) => x._id === r.packagingId);
          const missing = r.packagingId && options && !o;
          const rule = PACKAGING_RULES.find((x) => x.value === r.rule);
          return (
            <Box
              key={i}
              sx={{
                p: 1.5,
                borderRadius: `${radius.sm}px`,
                bgcolor: color.bgSubtle,
                display: 'grid',
                gap: 1.25,
              }}
            >
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <FormControl size="small" sx={{ minWidth: 200, flex: '1 1 200px' }}>
                  <InputLabel>Emballage</InputLabel>
                  <Select
                    label="Emballage"
                    value={o ? r.packagingId : ''}
                    onChange={(e) => update(i, { packagingId: String(e.target.value) })}
                  >
                    {list.map((x) => (
                      <MenuItem key={x._id} value={x._id}>
                        {packagingTypeOf(x.packagingType).emoji} {x.name} —{' '}
                        {formatDT(x.pricePerUnit, 3)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  size="small"
                  label="Quantité"
                  value={r.quantity}
                  inputProps={{ inputMode: 'decimal' }}
                  onChange={(e) => {
                    const n = parseFloat(e.target.value.replace(',', '.'));
                    update(i, { quantity: Number.isFinite(n) ? n : '' });
                  }}
                  sx={{ width: 100 }}
                />
                <FormControl size="small" sx={{ minWidth: 190 }}>
                  <InputLabel>Règle</InputLabel>
                  <Select
                    label="Règle"
                    value={r.rule}
                    onChange={(e) =>
                      update(i, {
                        rule: e.target.value as PackagingRule,
                        lotSize: e.target.value === 'per_lot' && r.lotSize === '' ? per : r.lotSize,
                      })
                    }
                  >
                    {PACKAGING_RULES.map((x) => (
                      <MenuItem key={x.value} value={x.value}>
                        {x.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                {r.rule === 'per_lot' && (
                  <TextField
                    size="small"
                    label="Unités par lot"
                    value={r.lotSize}
                    inputProps={{ inputMode: 'numeric' }}
                    onChange={(e) => {
                      const n = parseInt(e.target.value.replace(/\D/g, ''));
                      update(i, { lotSize: Number.isFinite(n) ? n : '' });
                    }}
                    sx={{ width: 130 }}
                  />
                )}
                {bothFormats && (
                  <FormControl size="small" sx={{ minWidth: 170 }}>
                    <InputLabel>Format</InputLabel>
                    <Select
                      label="Format"
                      value={r.appliesTo}
                      onChange={(e) => update(i, { appliesTo: e.target.value as PackagingScope })}
                    >
                      {SCOPES.map((x) => (
                        <MenuItem key={x.value} value={x.value}>
                          {x.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
                <FormControlLabel
                  control={
                    <Switch
                      checked={r.required}
                      onChange={(e) => update(i, { required: e.target.checked })}
                    />
                  }
                  label={r.required ? 'Obligatoire' : 'Option client'}
                />
                <IconButton
                  aria-label="Retirer cet emballage"
                  onClick={() => onChange(value.filter((_, j) => j !== i))}
                >
                  <DeleteOutline />
                </IconButton>
              </Box>
              <Typography variant="caption" sx={{ color: color.inkSoft }}>
                {rule?.help}
                {o && factor !== null
                  ? ` · ${formatDT(o.pricePerUnit, 3)} l’unité → ${formatDT(o.pricePerUnit * factor, 3)} pour le client`
                  : ''}
              </Typography>
              {bothFormats && r.appliesTo !== 'all' && (
                <Typography
                  variant="caption"
                  sx={{ color: color.warningDark, fontWeight: 600 }}
                  data-testid={`packaging-scope-note-${i}`}
                >
                  {r.appliesTo === 'whole'
                    ? `Compté seulement quand le client prend le format entier, pas pour chaque ${sale.unit === 'piece' ? 'pièce' : 'portion'}.`
                    : 'Compté seulement pour la vente au détail, pas pour le format entier.'}
                </Typography>
              )}
              {missing && (
                <Alert severity="warning">
                  Cet emballage n’existe plus dans la page Emballages : retirez-le ou choisissez-en
                  un autre.
                </Alert>
              )}
            </Box>
          );
        })}
      </Box>

      <Button startIcon={<Add />} size="small" onClick={add} sx={{ mt: 1.5 }}>
        Ajouter un emballage
      </Button>

      {preview.length > 0 && (
        <Box
          sx={{ mt: 2, p: 1.5, borderRadius: `${radius.sm}px`, bgcolor: color.primarySoft }}
          data-testid="packaging-preview"
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1 }}>
            <Typography sx={{ fontWeight: 700 }}>Aperçu pour</Typography>
            <TextField
              size="small"
              value={previewQty}
              inputProps={{ inputMode: 'numeric', 'aria-label': 'Quantité de l’aperçu' }}
              onChange={(e) => setPreviewQty(Math.max(1, parseInt(e.target.value) || 1))}
              sx={{ width: 80 }}
            />
            <Typography>{unitWord(sale.unit, previewQty)}</Typography>
          </Box>
          {preview.map((p, i) => (
            <Typography
              key={i}
              variant="body2"
              sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}
            >
              <span>
                {p.name} × {p.count}
                {p.r.required ? '' : ' (option)'}
              </span>
              <span>
                coût {formatDT(p.cost, 3)}
                {p.price !== null ? ` → client ${formatDT(p.price, 3)}` : ''}
              </span>
            </Typography>
          ))}
          <Typography variant="body2" sx={{ mt: 0.75, fontWeight: 700 }}>
            Obligatoires : coût {formatDT(sum(required, 'cost'), 3)}
            {factor !== null
              ? ` · ajouté au prix client ${formatDT(sum(required, 'price'), 3)}`
              : ''}
          </Typography>
        </Box>
      )}
    </Box>
  );
}
