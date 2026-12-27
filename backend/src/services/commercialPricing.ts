import { IRecipeVariant, SaleUnit } from '../models/Recipe';
import { createError } from '../middleware/errorHandler';
import { EffectiveTier, SaleTier, cleanTiers, effectiveTiers, tierForQuantity } from './saleTiers';

/**
 * PRIX DE VENTE (information commerciale) à partir du prix calculé d'une taille.
 *
 * La recette garde ses portions pour les ingrédients et la production. Ici :
 * ce que le client achète (entier, à la portion, à la pièce) et son prix.
 *   prix unitaire = prix de la taille ÷ nombre de portions (ou pièces) vendues
 * Le prix unitaire reste précis (jamais arrondi avant de multiplier) ; seul le
 * total est arrondi au millime, comme le total d'une commande. L'affichage
 * arrondit à 2 décimales.
 */

export interface SaleConfig {
  unit: SaleUnit;
  unitsPerRecipe: number;
  minQuantity: number;
  step: number;
  allowWhole: boolean;
  wholeLabel: string;
  customQuantity: boolean;
  tiers: SaleTier[]; // paliers enregistrés (actifs ou non), triés
}

export const UNIT_LABELS: Record<SaleUnit, { one: string; many: string }> = {
  whole: { one: 'entier', many: 'entiers' },
  portion: { one: 'portion', many: 'portions' },
  piece: { one: 'pièce', many: 'pièces' },
};

const intOr = (v: unknown, d: number) =>
  Number.isInteger(v) && (v as number) >= 1 ? (v as number) : d;

/** Réglages de vente d'une taille, avec les valeurs par défaut (comme avant : vente entière). */
export function saleConfig(variant: Pick<IRecipeVariant, 'portions' | 'sale'>): SaleConfig {
  const s = variant.sale;
  const unit: SaleUnit = s?.unit === 'portion' || s?.unit === 'piece' ? s.unit : 'whole';
  const unitsPerRecipe =
    unit === 'whole' ? 1 : intOr(s?.unitsPerRecipe, Math.max(1, Math.round(variant.portions || 1)));
  return {
    unit,
    unitsPerRecipe,
    minQuantity: intOr(s?.minQuantity, 1),
    step: intOr(s?.step, 1),
    allowWhole: unit === 'whole' ? true : s?.allowWhole !== false,
    wholeLabel: (s?.wholeLabel || '').trim(),
    customQuantity: s?.customQuantity === true,
    tiers: cleanTiers(s?.tiers),
  };
}

/** Prix d'une portion / pièce (précis) ; pour une vente entière : le prix de la taille. */
export const unitPrice = (variantTotal: number, cfg: SaleConfig) =>
  cfg.unit === 'whole' ? variantTotal : variantTotal / cfg.unitsPerRecipe;

/** Arrondi monétaire de l'application : au millime (3 décimales). */
export const roundMoney = (n: number) => Math.round(n * 1000) / 1000;

export interface SaleRequest {
  saleUnit?: unknown; // 'whole' | 'portion' | 'piece'
  saleQuantity?: unknown;
  quantity?: unknown; // ancien format : nombre de tailles entières
}

/** Remise de palier figée sur l'article de commande (factor = prix remisé ÷ prix normal). */
export interface SaleDiscount {
  minQuantity: number;
  maxQuantity: number | null;
  type: 'percent' | 'unitPrice';
  value: number;
  factor: number;
}

export interface ResolvedSale {
  sale: {
    unit: SaleUnit;
    quantity: number;
    unitsPerRecipe: number;
    discount?: SaleDiscount;
  };
  recipeQuantity: number; // tailles correspondant à la commande (sans stock de portions prêtes)
  normalUnitPrice: number; // précis, sans remise
  unitPrice: number; // précis, remise de palier comprise
  normalTotal: number; // au millime, sans remise
  productTotal: number; // au millime, remise comprise
  savings: number; // normalTotal − productTotal
  tier: EffectiveTier | null;
}

/**
 * Paliers qui s'appliquent au format principal d'une taille (portion, pièce ou entier).
 * Le format « entier » proposé en plus d'une vente à la portion n'a pas de palier.
 */
export const tiersFor = (cfg: SaleConfig, variantTotal: number) =>
  effectiveTiers(cfg.tiers, unitPrice(variantTotal, cfg));

/** Montants d'une quantité au prix unitaire normal, avec le palier éventuel. */
export function priceQuantity(normalUnit: number, quantity: number, tiers: EffectiveTier[]) {
  const tier = tierForQuantity(tiers, quantity);
  const unit = tier ? normalUnit * tier.factor : normalUnit;
  const normalTotal = roundMoney(normalUnit * quantity);
  const productTotal = roundMoney(unit * quantity);
  return {
    tier,
    unitPrice: unit,
    normalTotal,
    productTotal,
    savings: roundMoney(normalTotal - productTotal),
  };
}

const discountOf = (tier: EffectiveTier | null): SaleDiscount | undefined =>
  tier
    ? {
        minQuantity: tier.minQuantity,
        maxQuantity: tier.maxQuantity,
        type: tier.type,
        value: tier.value,
        factor: tier.factor,
      }
    : undefined;

/**
 * Valide la quantité demandée selon les réglages de vente et calcule le prix.
 * Ancien format ({ quantity }) = vente entière, comme avant.
 */
export function resolveSale(
  variant: Pick<IRecipeVariant, 'portions' | 'sale'>,
  variantTotal: number,
  req: SaleRequest
): ResolvedSale {
  const cfg = saleConfig(variant);
  const asked = req.saleUnit === undefined ? 'whole' : String(req.saleUnit);
  const unit: SaleUnit | null =
    asked === 'whole' ? (cfg.allowWhole ? 'whole' : null) : asked === cfg.unit ? cfg.unit : null;
  if (!unit) {
    throw createError('Ce format n’est pas proposé pour cette création', 400);
  }
  const rawQty = req.saleQuantity ?? req.quantity ?? 1;
  const quantity = typeof rawQty === 'string' ? Number(rawQty) : (rawQty as number);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
    throw createError('Quantité invalide', 400);
  }
  if (unit === 'whole') {
    // paliers seulement si l'entier est le format principal de la taille
    const tiers = cfg.unit === 'whole' ? tiersFor(cfg, variantTotal) : [];
    const p = priceQuantity(variantTotal, quantity, tiers);
    const discount = discountOf(p.tier);
    return {
      sale: { unit: 'whole', quantity, unitsPerRecipe: 1, ...(discount ? { discount } : {}) },
      recipeQuantity: quantity,
      normalUnitPrice: variantTotal,
      ...p,
    };
  }
  if (quantity < cfg.minQuantity || (quantity - cfg.minQuantity) % cfg.step !== 0) {
    const label = UNIT_LABELS[unit].many;
    throw createError(
      cfg.step > 1
        ? `Quantité : au moins ${cfg.minQuantity} ${label}, puis par ${cfg.step}`
        : `Quantité : au moins ${cfg.minQuantity} ${label}`,
      400
    );
  }
  const price = unitPrice(variantTotal, cfg);
  const p = priceQuantity(price, quantity, tiersFor(cfg, variantTotal));
  const discount = discountOf(p.tier);
  return {
    sale: {
      unit,
      quantity,
      unitsPerRecipe: cfg.unitsPerRecipe,
      ...(discount ? { discount } : {}),
    },
    // on prépare des fournées entières : 3 portions d'un gâteau de 8 = 1 gâteau
    recipeQuantity: Math.ceil(quantity / cfg.unitsPerRecipe),
    normalUnitPrice: price,
    ...p,
  };
}

/**
 * PRODUCTION d'un article : portions déjà prêtes (stock de produits finis enregistré),
 * portions à produire, fournées entières et portions qui resteront.
 *   10 portions, fournée de 8, 3 prêtes → 7 à produire → 1 fournée → il restera 1 portion
 * Les portions restantes ne deviennent disponibles que si Rahma les range dans le stock.
 */
export interface ProductionPlan {
  ordered: number; // unités vendues (portions / pièces / entiers)
  fromStock: number; // prises dans les portions déjà prêtes
  toProduce: number;
  batches: number; // recettes (fournées) entières à produire
  unitsPerBatch: number;
  leftover: number; // unités produites en trop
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
