/**
 * PRIX DÉGRESSIFS (paliers de quantité) d'une taille.
 *
 * Un palier s'applique à TOUTE la quantité commandée quand elle tombe dans
 * [minQuantity ; maxQuantity] (maxQuantity vide = « et plus ») :
 *   - percent   : prix unitaire normal × (1 − value / 100)
 *   - unitPrice : prix unitaire fixé (value DT), seulement s'il est INFÉRIEUR au prix normal
 * Le prix de la recette (coût + marge) n'est jamais modifié : la remise s'applique
 * après le calcul du prix unitaire normal.
 *
 * Aucune dépendance vers les modèles : utilisé par le modèle Recipe (validation)
 * et par commercialPricing (calcul).
 */

export const TIER_TYPES = ['percent', 'unitPrice'] as const;
export type TierType = (typeof TIER_TYPES)[number];

export interface SaleTier {
  minQuantity: number;
  maxQuantity?: number | null; // null / absent = sans limite
  type: TierType;
  value: number;
  enabled?: boolean; // absent = actif
}

export const MAX_TIERS = 8;
export const MAX_PERCENT = 90; // garde-fou : jamais 100 % (prix nul)

const isInt = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 1000;

/** Problèmes de structure (bloquants). Liste vide = paliers valides. */
export function tierProblems(tiers: unknown): string[] {
  if (tiers === undefined || tiers === null) {
    return [];
  }
  if (!Array.isArray(tiers)) {
    return ['Paliers de prix invalides'];
  }
  if (tiers.length > MAX_TIERS) {
    return [`${MAX_TIERS} paliers maximum`];
  }
  const problems: string[] = [];
  tiers.forEach((t: any, i) => {
    const n = `Palier ${i + 1}`;
    if (!t || typeof t !== 'object') {
      problems.push(`${n} : invalide`);
      return;
    }
    if (!isInt(t.minQuantity)) {
      problems.push(`${n} : quantité minimum invalide (nombre entier de 1 à 1000)`);
    }
    const max = t.maxQuantity;
    if (max !== undefined && max !== null && (!isInt(max) || max < t.minQuantity)) {
      problems.push(`${n} : la quantité maximum doit être supérieure ou égale au minimum`);
    }
    if (!TIER_TYPES.includes(t.type)) {
      problems.push(`${n} : choisissez « remise en % » ou « prix unitaire »`);
    }
    const v = t.value;
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
      problems.push(`${n} : la valeur doit être supérieure à 0`);
    } else if (t.type === 'percent' && v > MAX_PERCENT) {
      problems.push(`${n} : remise de ${MAX_PERCENT} % maximum`);
    } else if (t.type === 'unitPrice' && v > 100000) {
      problems.push(`${n} : prix unitaire trop élevé`);
    }
  });
  if (problems.length) {
    return problems;
  }
  // Paliers actifs : ni chevauchement, ni deux paliers « sans limite »
  const active = (tiers as SaleTier[])
    .filter((t) => t.enabled !== false)
    .sort((a, b) => a.minQuantity - b.minQuantity);
  for (let i = 1; i < active.length; i++) {
    const prev = active[i - 1];
    const prevMax = prev.maxQuantity ?? Infinity;
    if (active[i].minQuantity <= prevMax) {
      const range = (t: SaleTier) =>
        t.maxQuantity ? `${t.minQuantity} à ${t.maxQuantity}` : `${t.minQuantity} et plus`;
      problems.push(`Les paliers « ${range(prev)} » et « ${range(active[i])} » se chevauchent`);
    }
  }
  // Remises en % : un palier plus grand ne doit pas être moins avantageux
  const percents = active.filter((t) => t.type === 'percent');
  for (let i = 1; i < percents.length; i++) {
    if (percents[i].value < percents[i - 1].value) {
      problems.push(
        `Le palier dès ${percents[i].minQuantity} donne moins de remise (${percents[i].value} %) que le palier dès ${percents[i - 1].minQuantity} (${percents[i - 1].value} %)`
      );
    }
  }
  const fixed = active.filter((t) => t.type === 'unitPrice');
  for (let i = 1; i < fixed.length; i++) {
    if (fixed[i].value > fixed[i - 1].value) {
      problems.push(
        `Le palier dès ${fixed[i].minQuantity} a un prix unitaire (${fixed[i].value} DT) plus cher que le palier dès ${fixed[i - 1].minQuantity} (${fixed[i - 1].value} DT)`
      );
    }
  }
  return problems;
}

/** Nettoie les paliers enregistrés (copie triée, valeurs numériques). */
export function cleanTiers(tiers: unknown): SaleTier[] {
  if (!Array.isArray(tiers)) {
    return [];
  }
  return (tiers as SaleTier[])
    .map((t) => ({
      minQuantity: t.minQuantity,
      maxQuantity: t.maxQuantity ?? null,
      type: t.type,
      value: t.value,
      enabled: t.enabled !== false,
    }))
    .sort((a, b) => a.minQuantity - b.minQuantity);
}

/** Prix unitaire remisé (précis) d'un palier ; null si le palier ne fait pas baisser le prix. */
export function tierUnitPrice(tier: SaleTier, normalUnit: number): number | null {
  const price = tier.type === 'percent' ? normalUnit * (1 - tier.value / 100) : tier.value;
  return price > 0 && price < normalUnit ? price : null;
}

export interface EffectiveTier {
  minQuantity: number;
  maxQuantity: number | null;
  type: TierType;
  value: number;
  unitPrice: number; // précis
  factor: number; // prix remisé ÷ prix normal
}

/** Paliers actifs qui baissent réellement le prix, triés. */
export function effectiveTiers(tiers: unknown, normalUnit: number): EffectiveTier[] {
  if (!(normalUnit > 0)) {
    return [];
  }
  const out: EffectiveTier[] = [];
  for (const t of cleanTiers(tiers)) {
    if (!t.enabled) {
      continue;
    }
    const unitPrice = tierUnitPrice(t, normalUnit);
    if (unitPrice === null) {
      continue; // ex. prix fixé ≥ prix normal : ce n'est pas une remise, on ne l'affiche pas
    }
    out.push({
      minQuantity: t.minQuantity,
      maxQuantity: t.maxQuantity ?? null,
      type: t.type,
      value: t.value,
      unitPrice,
      factor: unitPrice / normalUnit,
    });
  }
  return out;
}

/** Palier applicable à une quantité (ou null : prix normal). */
export const tierForQuantity = (tiers: EffectiveTier[], quantity: number) =>
  tiers.find(
    (t) => quantity >= t.minQuantity && (t.maxQuantity === null || quantity <= t.maxQuantity)
  ) || null;
