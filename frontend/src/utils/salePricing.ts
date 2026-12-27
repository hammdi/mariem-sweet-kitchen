import { formatDT } from './format';

/**
 * Prix dégressifs et production — mêmes règles que le serveur
 * (backend/src/services/saleTiers.ts et commercialPricing.ts), pour l'aperçu admin.
 * Le serveur reste la référence : il valide et calcule chaque commande.
 */

export type TierType = 'percent' | 'unitPrice';

export interface TierDraft {
  minQuantity: number | '';
  maxQuantity: number | ''; // vide = « et plus »
  type: TierType;
  value: number | '';
  enabled: boolean;
}

export interface EffectiveTier {
  minQuantity: number;
  maxQuantity: number | null;
  type: TierType;
  value: number;
  unitPrice: number;
  factor: number;
}

export const MAX_TIERS = 8;
export const MAX_PERCENT = 90;

export const roundMoney = (n: number) => Math.round(n * 1000) / 1000;

const isInt = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 1000;

const range = (t: { minQuantity: number | ''; maxQuantity: number | '' }) =>
  t.maxQuantity === '' ? `${t.minQuantity} et plus` : `${t.minQuantity} à ${t.maxQuantity}`;

/** Erreurs bloquantes (les mêmes que le serveur). */
export function tierErrors(tiers: TierDraft[]): string[] {
  const out: string[] = [];
  if (tiers.length > MAX_TIERS) out.push(`${MAX_TIERS} paliers maximum`);
  tiers.forEach((t, i) => {
    const n = `Palier ${i + 1}`;
    if (!isInt(t.minQuantity)) out.push(`${n} : indiquez la quantité minimum`);
    if (t.maxQuantity !== '' && (!isInt(t.maxQuantity) || t.maxQuantity < Number(t.minQuantity)))
      out.push(`${n} : la quantité maximum doit être supérieure ou égale au minimum`);
    if (t.value === '' || !(Number(t.value) > 0))
      out.push(`${n} : la valeur doit être supérieure à 0`);
    else if (t.type === 'percent' && Number(t.value) > MAX_PERCENT)
      out.push(`${n} : remise de ${MAX_PERCENT} % maximum`);
  });
  if (out.length) return out;
  const active = tiers
    .filter((t) => t.enabled)
    .sort((a, b) => Number(a.minQuantity) - Number(b.minQuantity));
  for (let i = 1; i < active.length; i++) {
    const prevMax = active[i - 1].maxQuantity === '' ? Infinity : Number(active[i - 1].maxQuantity);
    if (Number(active[i].minQuantity) <= prevMax)
      out.push(`Les paliers « ${range(active[i - 1])} » et « ${range(active[i])} » se chevauchent`);
  }
  const pct = active.filter((t) => t.type === 'percent');
  for (let i = 1; i < pct.length; i++)
    if (Number(pct[i].value) < Number(pct[i - 1].value))
      out.push(
        `Le palier dès ${pct[i].minQuantity} donne moins de remise que le palier dès ${pct[i - 1].minQuantity}`
      );
  const fixed = active.filter((t) => t.type === 'unitPrice');
  for (let i = 1; i < fixed.length; i++)
    if (Number(fixed[i].value) > Number(fixed[i - 1].value))
      out.push(
        `Le palier dès ${fixed[i].minQuantity} est plus cher que le palier dès ${fixed[i - 1].minQuantity}`
      );
  return out;
}

/** Paliers actifs qui baissent vraiment le prix (comme le serveur). */
export function effectiveTiers(tiers: TierDraft[], normalUnit: number | null): EffectiveTier[] {
  if (normalUnit === null || !(normalUnit > 0) || tierErrors(tiers).length) return [];
  return tiers
    .filter((t) => t.enabled)
    .map((t) => {
      const value = Number(t.value);
      const unitPrice = t.type === 'percent' ? normalUnit * (1 - value / 100) : value;
      return {
        minQuantity: Number(t.minQuantity),
        maxQuantity: t.maxQuantity === '' ? null : Number(t.maxQuantity),
        type: t.type,
        value,
        unitPrice,
        factor: unitPrice / normalUnit,
      };
    })
    .filter((t) => t.unitPrice > 0 && t.unitPrice < normalUnit)
    .sort((a, b) => a.minQuantity - b.minQuantity);
}

export const tierForQuantity = (tiers: EffectiveTier[], q: number) =>
  tiers.find((t) => q >= t.minQuantity && (t.maxQuantity === null || q <= t.maxQuantity)) || null;

export function priceQuantity(normalUnit: number, q: number, tiers: EffectiveTier[]) {
  const tier = tierForQuantity(tiers, q);
  const unit = tier ? normalUnit * tier.factor : normalUnit;
  const normalTotal = roundMoney(normalUnit * q);
  const total = roundMoney(unit * q);
  return { tier, unitPrice: unit, normalTotal, total, savings: roundMoney(normalTotal - total) };
}

/** Avertissements (non bloquants côté serveur, mais à corriger) : vente à perte, prix sans effet… */
export function tierWarnings(
  tiers: TierDraft[],
  normalUnit: number | null,
  unitCost: number | null,
  unitWord: string
): string[] {
  if (normalUnit === null || tierErrors(tiers).length) return [];
  const out: string[] = [];
  for (const t of tiers.filter((x) => x.enabled)) {
    const v = Number(t.value);
    const price = t.type === 'percent' ? normalUnit * (1 - v / 100) : v;
    if (t.type === 'unitPrice' && price >= normalUnit)
      out.push(
        `Dès ${t.minQuantity} : ${formatDT(price)} n'est pas moins cher que le prix normal (${formatDT(normalUnit)}) — palier ignoré`
      );
    else if (unitCost !== null && price < unitCost)
      out.push(
        `Dès ${t.minQuantity} : ${formatDT(price)} / ${unitWord} est sous le coût de revient (${formatDT(unitCost)}) — vente à perte`
      );
  }
  // un palier qui rend une plus grande quantité moins chère au total que la précédente
  const eff = effectiveTiers(tiers, normalUnit);
  for (const t of eff) {
    if (t.minQuantity <= 1) continue;
    const before = priceQuantity(normalUnit, t.minQuantity - 1, eff).total;
    const at = priceQuantity(normalUnit, t.minQuantity, eff).total;
    if (at < before)
      out.push(
        `${t.minQuantity} ${unitWord}s coûtent moins cher au total (${formatDT(at)}) que ${t.minQuantity - 1} (${formatDT(before)})`
      );
  }
  return out;
}

/** Vente à perte : bloque l'enregistrement du formulaire. */
export const belowCost = (tiers: TierDraft[], normalUnit: number | null, unitCost: number | null) =>
  normalUnit !== null &&
  unitCost !== null &&
  effectiveTiers(tiers, normalUnit).some((t) => t.unitPrice < unitCost);

export interface ProductionPlan {
  ordered: number;
  fromStock: number;
  toProduce: number;
  batches: number;
  unitsPerBatch: number;
  leftover: number;
}

export function productionPlan(
  ordered: number,
  unitsPerBatch: number,
  available: number
): ProductionPlan {
  const per = Math.max(1, Math.floor(unitsPerBatch) || 1);
  const fromStock = Math.max(0, Math.min(Math.floor(available) || 0, ordered));
  const toProduce = ordered - fromStock;
  const batches = Math.ceil(toProduce / per);
  return {
    ordered,
    fromStock,
    toProduce,
    batches,
    unitsPerBatch: per,
    leftover: batches * per - toProduce,
  };
}

/** Prix des produits d'un article de commande — même formule que le serveur (Order.itemProductTotal). */
export function orderItemProductTotal(item: {
  quantity: number;
  calculatedPrice?: { total?: number };
  sale?: {
    unit: string;
    quantity: number;
    unitsPerRecipe: number;
    discount?: { factor?: number } | null;
  } | null;
}) {
  const total = item.calculatedPrice?.total || 0;
  const s = item.sale;
  const factor = s?.discount?.factor;
  const hasDiscount = typeof factor === 'number' && factor > 0 && factor < 1;
  if (s && s.unitsPerRecipe > 0 && (s.unit !== 'whole' || hasDiscount)) {
    const unit = (total / s.unitsPerRecipe) * (hasDiscount ? (factor as number) : 1);
    return Math.round(unit * s.quantity * 1000) / 1000;
  }
  return total * item.quantity;
}
