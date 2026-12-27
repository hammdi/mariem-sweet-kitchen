import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Divider,
  FormControlLabel,
  IconButton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Add, DeleteOutline } from '@mui/icons-material';
import { color, radius } from '../../theme/tokens';
import { roundForDisplay } from '../../utils/format';
import {
  TierDraft,
  MAX_TIERS,
  effectiveTiers,
  priceQuantity,
  productionPlan,
  tierErrors,
  tierWarnings,
} from '../../utils/salePricing';
import {
  PublicPackaging,
  SaleUnit as CatalogUnit,
  packagingForQuantity,
  perUnitPackaging,
  roundMoney,
} from '../catalog/catalog';

/**
 * VENTE (information commerciale) d'une taille : ce que le client achète.
 * Distincte de la RECETTE (portions, ingrédients, machines) qui reste la base
 * des quantités et du coût : vendre à la portion ne change pas la recette.
 */
export type SaleUnit = 'whole' | 'portion' | 'piece';

export interface SaleDraft {
  unit: SaleUnit;
  unitsPerRecipe: number | '';
  minQuantity: number | '';
  step: number | '';
  allowWhole: boolean;
  wholeLabel: string;
  customQuantity: boolean;
  tiers: TierDraft[]; // prix dégressifs
}

export const saleDraftFrom = (sale: any, portions: number): SaleDraft => ({
  unit: sale?.unit === 'portion' || sale?.unit === 'piece' ? sale.unit : 'whole',
  unitsPerRecipe: sale?.unitsPerRecipe ?? portions ?? '',
  minQuantity: sale?.minQuantity ?? 1,
  step: sale?.step ?? 1,
  allowWhole: sale?.allowWhole !== false,
  wholeLabel: sale?.wholeLabel || '',
  customQuantity: sale?.customQuantity === true,
  tiers: Array.isArray(sale?.tiers)
    ? sale.tiers.map((t: any) => ({
        minQuantity: t.minQuantity ?? '',
        maxQuantity: t.maxQuantity ?? '',
        type: t.type === 'unitPrice' ? 'unitPrice' : 'percent',
        value: t.value ?? '',
        enabled: t.enabled !== false,
      }))
    : [],
});

/** Ce qui part au serveur (champs vides → valeurs par défaut du serveur). */
export const saleToBody = (d: SaleDraft, portions: number) => ({
  unit: d.unit,
  ...(d.unit !== 'whole'
    ? {
        unitsPerRecipe: Number(d.unitsPerRecipe) || portions || 1,
        minQuantity: Number(d.minQuantity) || 1,
        step: Number(d.step) || 1,
        allowWhole: d.allowWhole,
      }
    : {}),
  wholeLabel: d.wholeLabel.trim(),
  customQuantity: d.customQuantity,
  tiers: d.tiers.map((t) => ({
    minQuantity: Number(t.minQuantity),
    maxQuantity: t.maxQuantity === '' ? null : Number(t.maxQuantity),
    type: t.type,
    value: Number(t.value),
    enabled: t.enabled,
  })),
});

/** Prix de revient et marge d'une taille (recette enregistrée), pour l'explication du prix. */
export interface VariantCost {
  total: number;
  cost: number;
  margin: number;
  marginPercent: number;
}

/** Portions déjà prêtes (stock de produits finis) d'une taille enregistrée. */
export interface FinishedInfo {
  units: number;
  updatedAt: string | null;
  onSave: (units: number) => Promise<void>;
}

/** Problème bloquant pour l'enregistrement de la recette (paliers invalides). */
export const saleDraftError = (d: SaleDraft, sizeName: string) => {
  const e = tierErrors(d.tiers)[0];
  return e ? `Taille « ${sizeName} » — prix dégressifs : ${e}` : null;
};

const num = (v: string) => {
  const n = parseInt(v.replace(/\D/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : '';
};

const dec = (v: string): number | '' => {
  const cleaned = v.replace(',', '.').replace(/[^\d.]/g, '');
  if (cleaned === '') return '';
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : '';
};

const dt = (n: number) => `${roundForDisplay(n).toFixed(2)} DT`;

export default function VariantSaleEditor({
  value,
  onChange,
  sizeName,
  portions,
  variantPrice,
  variantCost = null,
  finished = null,
  packaging = [],
}: {
  value: SaleDraft;
  onChange: (next: SaleDraft) => void;
  sizeName: string;
  portions: number;
  variantPrice: number | null; // prix calculé de la taille (recette enregistrée)
  variantCost?: VariantCost | null;
  finished?: FinishedInfo | null; // null : nouvelle taille (enregistrer d'abord)
  packaging?: PublicPackaging[]; // emballages associés (brouillon), au prix client
}) {
  const set = (patch: Partial<SaleDraft>) => onChange({ ...value, ...patch });
  const unitWord = value.unit === 'piece' ? 'pièces' : 'portions';
  const units = Number(value.unitsPerRecipe) || portions || 1;
  const size = sizeName.trim() || 'cette taille';
  // Emballages obligatoires du format principal (mêmes règles que le catalogue et le serveur)
  const mainPack = packaging.filter((p) => packagingApplies(p, value.unit));
  const packPerUnit = perUnitPackaging({ packaging: mainPack });
  const packOnce = mainPack.some((p) => p.required && p.rule !== 'per_unit');
  const excluded = packaging.filter((p) => p.required && !packagingApplies(p, value.unit));
  const unitLabel = value.unit === 'piece' ? 'pièce' : 'portion';
  return (
    <Box
      data-testid="sale-editor"
      sx={{
        p: 2,
        borderRadius: `${radius.md}px`,
        border: `1px solid ${color.primaryBorder}`,
        bgcolor: color.primarySoft,
      }}
    >
      <Typography variant="subtitle2" sx={{ mb: 0.25 }}>
        Vente — ce que le client achète
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', color: color.inkSoft, mb: 1.5 }}>
        La recette (portions, ingrédients) ne change pas : seul le prix affiché au client est
        découpé.
      </Typography>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={value.unit}
        onChange={(_, v) => v && set({ unit: v })}
        sx={{ mb: 1.5, flexWrap: 'wrap' }}
        aria-label="Unité de vente"
      >
        <ToggleButton value="whole">Entier</ToggleButton>
        <ToggleButton value="portion">À la portion</ToggleButton>
        <ToggleButton value="piece">À la pièce</ToggleButton>
      </ToggleButtonGroup>

      {value.unit !== 'whole' && (
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(3, minmax(0,1fr))' },
            mb: 1.5,
          }}
        >
          <TextField
            size="small"
            label={`${unitWord[0].toUpperCase()}${unitWord.slice(1)} vendues par ${size}`}
            value={value.unitsPerRecipe}
            onChange={(e) => set({ unitsPerRecipe: num(e.target.value) })}
            inputProps={{ inputMode: 'numeric' }}
            helperText={`Recette : ${portions} portion${portions > 1 ? 's' : ''}`}
          />
          <TextField
            size="small"
            label="Minimum"
            value={value.minQuantity}
            onChange={(e) => set({ minQuantity: num(e.target.value) })}
            inputProps={{ inputMode: 'numeric' }}
          />
          <TextField
            size="small"
            label="Par (pas)"
            value={value.step}
            onChange={(e) => set({ step: num(e.target.value) })}
            inputProps={{ inputMode: 'numeric' }}
            helperText="ex : par 6"
          />
        </Box>
      )}

      {value.unit !== 'whole' && (
        <FormControlLabel
          control={
            <Switch
              checked={value.allowWhole}
              onChange={(e) => set({ allowWhole: e.target.checked })}
            />
          }
          label={`Le client peut aussi commander ${size} en entier`}
        />
      )}
      {(value.unit === 'whole' || value.allowWhole) && (
        <TextField
          fullWidth
          size="small"
          label="Nom du format entier (facultatif)"
          placeholder="Gâteau entier, Plateau, Boîte de 6…"
          value={value.wholeLabel}
          onChange={(e) => set({ wholeLabel: e.target.value.slice(0, 40) })}
          sx={{ my: 1 }}
        />
      )}
      <FormControlLabel
        control={
          <Switch
            checked={value.customQuantity}
            onChange={(e) => set({ customQuantity: e.target.checked })}
          />
        }
        label="Le client peut taper la quantité (sinon : boutons − / +)"
      />

      {variantPrice !== null && (
        <Typography
          variant="body2"
          sx={{ mt: 1, fontWeight: 700, color: color.primaryDark }}
          data-testid="sale-client-price"
        >
          {value.unit === 'whole'
            ? packPerUnit > 0
              ? `Prix client : ${dt(variantPrice)} + emballage ${dt(packPerUnit)} = ${dt(variantPrice + packPerUnit)}`
              : `Prix client : ${dt(variantPrice)}`
            : packPerUnit > 0
              ? `Prix client : ${dt(variantPrice)} ÷ ${units} = ${dt(variantPrice / units)} + emballage ${dt(packPerUnit)} = ${dt(variantPrice / units + packPerUnit)} / ${unitLabel}`
              : `Prix client : ${dt(variantPrice)} ÷ ${units} = ${dt(variantPrice / units)} / ${unitLabel}`}
        </Typography>
      )}
      {variantPrice !== null && packOnce && (
        <Typography variant="caption" sx={{ display: 'block', color: color.inkSoft }}>
          + emballages comptés par commande, par lot ou par recette : ajoutés une fois au total
          (voir l'aperçu).
        </Typography>
      )}
      {excluded.length > 0 && (
        <Alert severity="info" sx={{ mt: 1, py: 0 }} data-testid="packaging-excluded">
          {excluded.map((p) => `« ${p.name} »`).join(', ')}{' '}
          {excluded.length > 1 ? 'ne sont comptés' : 'n’est compté'}{' '}
          {value.unit === 'whole'
            ? 'que pour la vente au détail, qui n’est pas proposée'
            : `que pour ${value.wholeLabel || `${size} entier`}, pas pour chaque ${unitLabel}`}
          . Pour l'inclure ici, choisissez « Tous les formats » dans Emballages associés.
        </Alert>
      )}
      {variantCost && (
        <MarginExplanation
          cost={variantCost}
          units={value.unit === 'whole' ? 1 : units}
          unit={value.unit}
        />
      )}
      {variantCost && packPerUnit > 0 && (
        <Typography variant="body2" sx={{ color: color.ink }} data-testid="packaging-cost-line">
          Emballage obligatoire par {value.unit === 'whole' ? 'entier' : unitLabel} : coût{' '}
          {dt(packPerUnit / (1 + variantCost.marginPercent / 100))} + marge{' '}
          {variantCost.marginPercent} % = <b>{dt(packPerUnit)}</b> (sans remise de palier)
        </Typography>
      )}

      <CommercialPricing
        value={value}
        onChange={onChange}
        unitsPerBatch={value.unit === 'whole' ? 1 : units}
        normalUnit={
          variantPrice === null
            ? null
            : value.unit === 'whole'
              ? variantPrice
              : variantPrice / units
        }
        unitCost={
          variantCost
            ? value.unit === 'whole'
              ? variantCost.cost
              : variantCost.cost / units
            : null
        }
        finished={finished}
        size={size}
        packaging={mainPack}
      />
    </Box>
  );
}

/** Un emballage concerne-t-il ce format (« Tous les formats », entier, au détail) ? */
const packagingApplies = (p: PublicPackaging, unit: SaleUnit) =>
  p.appliesTo === 'all' || (p.appliesTo === 'whole') === (unit === 'whole');

const ONE: Record<SaleUnit, string> = { whole: 'entier', portion: 'portion', piece: 'pièce' };
const MANY: Record<SaleUnit, string> = { whole: 'entiers', portion: 'portions', piece: 'pièces' };
const count = (unit: SaleUnit, q: number) => `${q} ${q > 1 ? MANY[unit] : ONE[unit]}`;

/**
 * Le prix normal expliqué : coût de revient + marge (réglage général, non modifié ici).
 * La marge s'AJOUTE au coût : prix = coût × (1 + marge %). Sur le prix de vente,
 * cela représente marge ÷ (100 + marge).
 */
function MarginExplanation({
  cost,
  units,
  unit,
}: {
  cost: VariantCost;
  units: number;
  unit: SaleUnit;
}) {
  const onSale = Math.round((cost.marginPercent / (100 + cost.marginPercent)) * 1000) / 10;
  return (
    <Box sx={{ mt: 1 }} data-testid="margin-explanation">
      <Typography variant="body2" sx={{ color: color.ink }}>
        Recette : coût de revient {dt(cost.cost)} + marge {cost.marginPercent} % ({dt(cost.margin)})
        = <b>{dt(cost.total)}</b>
        {unit !== 'whole' && (
          <>
            {' '}
            · par {ONE[unit]} : coût {dt(cost.cost / units)}, prix {dt(cost.total / units)}
          </>
        )}
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', color: color.inkSoft }}>
        La marge de {cost.marginPercent} % s'ajoute au coût (coût ×{' '}
        {(1 + cost.marginPercent / 100).toFixed(2).replace('.', ',')}
        ). Sur le prix de vente, elle représente {String(onSale).replace('.', ',')} %. Réglage
        général : Paramètres → Calcul et alertes → Marge.
      </Typography>
    </Box>
  );
}

/** Quantités montrées dans l'aperçu : minimum, limites de chaque palier, une fournée. */
function previewQuantities(d: SaleDraft, unitsPerBatch: number) {
  const min = Number(d.minQuantity) || 1;
  const step = d.unit === 'whole' ? 1 : Number(d.step) || 1;
  const valid = (q: number) => q >= min && (q - min) % step === 0 && q <= 1000;
  const snap = (q: number) => (q <= min ? min : min + Math.ceil((q - min) / step) * step);
  const wanted = [min, unitsPerBatch];
  for (const t of d.tiers.filter((x) => x.enabled)) {
    if (t.minQuantity !== '') wanted.push(Number(t.minQuantity) - 1, Number(t.minQuantity));
    if (t.maxQuantity !== '') wanted.push(Number(t.maxQuantity));
    else if (t.minQuantity !== '') wanted.push(Number(t.minQuantity) + 2 * step);
  }
  return Array.from(new Set(wanted.map(snap).filter(valid)))
    .sort((a, b) => a - b)
    .slice(0, 8);
}

function CommercialPricing({
  value,
  onChange,
  unitsPerBatch,
  normalUnit,
  unitCost,
  finished,
  size,
  packaging,
}: {
  value: SaleDraft;
  onChange: (next: SaleDraft) => void;
  unitsPerBatch: number;
  normalUnit: number | null;
  unitCost: number | null;
  finished: FinishedInfo | null;
  size: string;
  packaging: PublicPackaging[]; // emballages du format principal
}) {
  const unit = value.unit;
  const packPerUnit = perUnitPackaging({ packaging });
  const withPack = packaging.some((p) => p.required);
  const setTiers = (tiers: TierDraft[]) => onChange({ ...value, tiers });
  const setTier = (i: number, patch: Partial<TierDraft>) =>
    setTiers(value.tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const addTier = () => {
    const last = value.tiers[value.tiers.length - 1];
    const start =
      last && last.maxQuantity !== ''
        ? Number(last.maxQuantity) + 1
        : last && last.minQuantity !== ''
          ? Number(last.minQuantity) + 5
          : Math.max(2, (Number(value.minQuantity) || 1) + 4);
    setTiers([
      ...value.tiers,
      { minQuantity: start, maxQuantity: '', type: 'percent', value: '', enabled: true },
    ]);
  };
  const errors = tierErrors(value.tiers);
  const warnings = tierWarnings(value.tiers, normalUnit, unitCost, ONE[unit]);
  const eff = effectiveTiers(value.tiers, normalUnit);
  const quantities = previewQuantities(value, unitsPerBatch);
  const stock = finished?.units ?? 0;

  return (
    <Box sx={{ mt: 2 }}>
      <Divider sx={{ mb: 1.5 }} />
      <Typography variant="subtitle2">Prix dégressifs (facultatif)</Typography>
      <Typography variant="caption" sx={{ display: 'block', color: color.inkSoft, mb: 1 }}>
        Un palier s'applique à toute la quantité commandée. Le coût et la marge de la recette ne
        changent pas : la remise est faite sur le prix{' '}
        {unit === 'whole' ? 'de vente' : `par ${ONE[unit]}`}.
        {unit !== 'whole' && ' Le format « entier » proposé en plus n’a pas de remise.'}
      </Typography>

      <Box sx={{ display: 'grid', gap: 1 }} data-testid="tier-editor">
        {value.tiers.map((t, i) => {
          const one = eff.find((e) => e.minQuantity === Number(t.minQuantity));
          return (
            <Box
              key={i}
              data-testid={`tier-${i}`}
              sx={{
                display: 'grid',
                gap: 1,
                alignItems: 'center',
                gridTemplateColumns: {
                  xs: 'repeat(2, minmax(0,1fr))',
                  md: 'auto minmax(0,1fr) minmax(0,1fr) auto minmax(0,1fr) minmax(0,1.3fr) auto',
                },
                p: 1,
                borderRadius: `${radius.sm}px`,
                bgcolor: 'background.paper',
                opacity: t.enabled ? 1 : 0.6,
              }}
            >
              <FormControlLabel
                sx={{ m: 0 }}
                control={
                  <Switch
                    size="small"
                    checked={t.enabled}
                    onChange={(e) => setTier(i, { enabled: e.target.checked })}
                  />
                }
                label={t.enabled ? 'Actif' : 'Désactivé'}
              />
              <TextField
                size="small"
                label="Dès (quantité)"
                value={t.minQuantity}
                onChange={(e) => setTier(i, { minQuantity: num(e.target.value) })}
                inputProps={{ inputMode: 'numeric' }}
              />
              <TextField
                size="small"
                label="Jusqu'à"
                placeholder="et plus"
                value={t.maxQuantity}
                onChange={(e) => setTier(i, { maxQuantity: num(e.target.value) })}
                inputProps={{ inputMode: 'numeric' }}
                InputLabelProps={{ shrink: true }}
              />
              <ToggleButtonGroup
                exclusive
                size="small"
                value={t.type}
                onChange={(_, v) => v && setTier(i, { type: v })}
                aria-label="Type de remise"
              >
                <ToggleButton value="percent">%</ToggleButton>
                <ToggleButton value="unitPrice">Prix fixe</ToggleButton>
              </ToggleButtonGroup>
              <TextField
                size="small"
                label={t.type === 'percent' ? 'Remise (%)' : `DT / ${ONE[unit]}`}
                value={t.value}
                onChange={(e) => setTier(i, { value: dec(e.target.value) })}
                inputProps={{ inputMode: 'decimal' }}
              />
              <Typography
                variant="body2"
                sx={{ fontWeight: 700, color: one ? color.successDark : color.inkSoft }}
              >
                {one && normalUnit !== null
                  ? `${dt(one.unitPrice)} / ${ONE[unit]} (−${String(Math.round((1 - one.factor) * 1000) / 10).replace('.', ',')} %)`
                  : t.enabled
                    ? '—'
                    : 'Non appliqué'}
              </Typography>
              <IconButton
                aria-label={`Supprimer le palier ${i + 1}`}
                onClick={() => setTiers(value.tiers.filter((_, j) => j !== i))}
              >
                <DeleteOutline />
              </IconButton>
            </Box>
          );
        })}
        {value.tiers.length < MAX_TIERS && (
          <Box>
            <Button size="small" startIcon={<Add />} onClick={addTier}>
              Ajouter un palier
            </Button>
          </Box>
        )}
        {errors.map((e) => (
          <Alert key={e} severity="error" sx={{ py: 0 }}>
            {e}
          </Alert>
        ))}
        {warnings.map((w) => (
          <Alert key={w} severity="warning" sx={{ py: 0 }}>
            {w}
          </Alert>
        ))}
        {normalUnit === null && value.tiers.length > 0 && (
          <Typography variant="caption" sx={{ color: color.inkSoft }}>
            L'aperçu des prix s'affiche une fois la recette enregistrée (prix calculé).
          </Typography>
        )}
      </Box>

      <Divider sx={{ my: 1.5 }} />
      <Typography variant="subtitle2">Production</Typography>
      <Typography variant="caption" sx={{ display: 'block', color: color.inkSoft, mb: 1 }}>
        Une fournée de {size} = {count(unit, unitsPerBatch)}. On produit toujours des fournées
        entières ; ce qui reste n'est disponible que si vous le rangez dans les {MANY[unit]} prêtes.
      </Typography>
      <FinishedStockField finished={finished} unit={unit} />

      {normalUnit !== null && quantities.length > 0 && (
        <Box sx={{ mt: 1.5, overflowX: 'auto' }}>
          <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
            Aperçu : ce que voit le client et ce qu'il faut produire
          </Typography>
          <Table
            size="small"
            data-testid="sale-preview"
            sx={{ bgcolor: 'background.paper', minWidth: withPack ? 660 : 560 }}
          >
            <TableHead>
              <TableRow>
                <TableCell>Quantité</TableCell>
                <TableCell align="right">Prix / {ONE[unit]}</TableCell>
                <TableCell align="right">Total client</TableCell>
                {withPack && <TableCell align="right">dont emballage</TableCell>}
                <TableCell align="right">Économie</TableCell>
                <TableCell align="right">Fournées</TableCell>
                <TableCell align="right">Il restera</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {quantities.map((q) => {
                const p = priceQuantity(normalUnit, q, eff);
                const plan = productionPlan(q, unitsPerBatch, stock);
                // Emballage : jamais remisé ; « par commande / lot » compté une seule fois
                const pack = packagingForQuantity(
                  { packaging, unit: unit as CatalogUnit, unitsPerRecipe: unitsPerBatch },
                  q
                );
                const total = roundMoney(p.total + pack.total);
                return (
                  <TableRow key={q}>
                    <TableCell>{count(unit, q)}</TableCell>
                    <TableCell align="right">
                      {p.tier && (
                        <Box component="s" sx={{ color: color.inkSoft, mr: 0.5 }}>
                          {roundForDisplay(normalUnit + packPerUnit).toFixed(2)}
                        </Box>
                      )}
                      {dt(p.unitPrice + packPerUnit)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>
                      {dt(total)}
                    </TableCell>
                    {withPack && (
                      <TableCell align="right" sx={{ color: color.inkSoft }}>
                        {pack.total > 0 ? dt(pack.total) : '—'}
                      </TableCell>
                    )}
                    <TableCell
                      align="right"
                      sx={{ color: p.savings > 0 ? color.successDark : color.inkSoft }}
                    >
                      {p.savings > 0 ? `−${dt(p.savings)}` : '—'}
                    </TableCell>
                    <TableCell align="right">
                      {plan.batches}
                      {plan.fromStock > 0 && (
                        <Typography
                          component="span"
                          variant="caption"
                          sx={{ display: 'block', color: color.inkSoft }}
                        >
                          + {plan.fromStock} prête{plan.fromStock > 1 ? 's' : ''}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {plan.leftover ? count(unit, plan.leftover) : '—'}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {packaging.length > 0 && (
            <Typography variant="caption" sx={{ display: 'block', color: color.inkSoft, mt: 0.5 }}>
              {withPack ? 'Emballages obligatoires compris (sans remise de palier). ' : ''}
              {packaging.some((x) => !x.required)
                ? 'Les options d’emballage ne sont comptées que si le client les choisit.'
                : ''}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}

/** « Portions déjà prêtes » : Rahma compte ce qui reste (enregistré à part de la recette). */
function FinishedStockField({ finished, unit }: { finished: FinishedInfo | null; unit: SaleUnit }) {
  const [draft, setDraft] = useState<number | ''>(finished?.units ?? 0);
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(finished?.units ?? 0), [finished?.units]);
  if (!finished) {
    return (
      <Typography variant="body2" sx={{ color: color.inkSoft }}>
        {MANY[unit][0].toUpperCase() + MANY[unit].slice(1)} déjà prêtes : enregistrez d'abord la
        recette (ou cette taille) pour les compter.
      </Typography>
    );
  }
  const changed = draft !== '' && draft !== finished.units;
  return (
    <Box
      sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}
      data-testid="finished-stock"
    >
      <TextField
        size="small"
        label={`${MANY[unit][0].toUpperCase() + MANY[unit].slice(1)} déjà prêtes`}
        value={draft}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
          setDraft(Number.isFinite(n) ? n : '');
        }}
        inputProps={{ inputMode: 'numeric' }}
        sx={{ width: 190 }}
      />
      <Button
        size="small"
        variant="outlined"
        disabled={!changed || saving}
        onClick={async () => {
          setSaving(true);
          try {
            await finished.onSave(Number(draft));
          } finally {
            setSaving(false);
          }
        }}
      >
        Enregistrer le comptage
      </Button>
      <Typography variant="caption" sx={{ color: color.inkSoft }}>
        {finished.updatedAt
          ? `Compté le ${new Date(finished.updatedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' })}`
          : 'Jamais compté'}
        {' · '}utilisées en premier par les prochaines commandes
      </Typography>
    </Box>
  );
}
