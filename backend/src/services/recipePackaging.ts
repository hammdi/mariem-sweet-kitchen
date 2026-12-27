/**
 * EMBALLAGES ASSOCIÉS À UNE RECETTE — règles de calcul (sans base de données).
 *
 * L'emballage reste un article du module Emballages (Ingredient kind 'packaging' :
 * prix moyen des sources, stock, achats). Une taille de recette peut en associer
 * plusieurs, chacun avec :
 *  - une quantité ;
 *  - une règle d'application :
 *      per_order : par commande (une boîte pour toute la commande, partagée entre produits)
 *      per_unit  : par unité vendue (portion, pièce ou gâteau entier)
 *      per_lot   : par lot de N unités (1 boîte de 6 pour 6 muffins, 2 pour 12)
 *      per_size  : par taille préparée (1 plateau par fournée de 24 pièces)
 *  - un format concerné (tous, entier seulement, au détail seulement) ;
 *  - obligatoire (toujours compté) ou facultatif (choisi par le client, en supplément).
 *
 * Prix : coût de l'emballage × (1 + marge %) — la même marge que la recette,
 * jamais de remise de palier sur l'emballage. Total d'une ligne arrondi au millime.
 * Frontend : components/catalog/catalog.ts (packagingForFormat) suit les mêmes formules.
 */

export const PACKAGING_RULES = ['per_order', 'per_unit', 'per_lot', 'per_size'] as const;
export type PackagingRule = (typeof PACKAGING_RULES)[number];

export const PACKAGING_SCOPES = ['all', 'whole', 'retail'] as const;
export type PackagingScope = (typeof PACKAGING_SCOPES)[number];

export const MAX_PACKAGING_LINES = 10;

export interface VariantPackaging {
  packagingId: unknown;
  quantity: number;
  rule: PackagingRule;
  lotSize?: number | null;
  appliesTo?: PackagingScope;
  required: boolean;
}

/** Ce que le client achète sur une ligne : unité vendue, quantité, tailles correspondantes. */
export interface PackagingContext {
  unit: 'whole' | 'portion' | 'piece';
  quantity: number; // unités vendues
  recipeQuantity: number; // tailles (fournées) correspondant à la commande
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** L'emballage concerne-t-il ce format de vente ? */
export const appliesToUnit = (scope: PackagingScope | undefined, unit: PackagingContext['unit']) =>
  !scope || scope === 'all' || (scope === 'whole' ? unit === 'whole' : unit !== 'whole');

/** Nombre d'emballages nécessaires pour une ligne de commande. */
export function packagingCount(
  line: Pick<VariantPackaging, 'quantity' | 'rule' | 'lotSize'>,
  ctx: Pick<PackagingContext, 'quantity' | 'recipeQuantity'>
): number {
  const q = line.quantity;
  switch (line.rule) {
    case 'per_unit':
      return round3(q * ctx.quantity);
    case 'per_lot':
      return round3(q * Math.ceil(ctx.quantity / Math.max(1, line.lotSize || 1)));
    case 'per_size':
      return round3(q * ctx.recipeQuantity);
    case 'per_order':
    default:
      return round3(q);
  }
}

/** Prix de vente d'UN emballage : son coût + la marge de l'atelier (précis, non arrondi). */
export const packagingSalePrice = (unitCost: number, marginPercent: number) =>
  unitCost * (1 + (marginPercent || 0) / 100);

/** Total d'une ligne d'emballage, au millime (même arrondi que la commande). */
export const packagingLineTotal = (count: number, unitSalePrice: number) =>
  round3(count * unitSalePrice);

const isPositive = (n: unknown, max: number) =>
  typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= max;

/** Problèmes de configuration des emballages d'une taille (vide = valide). */
export function packagingProblems(lines: VariantPackaging[] | undefined | null): string[] {
  const list = lines || [];
  const problems: string[] = [];
  if (list.length > MAX_PACKAGING_LINES) {
    problems.push(`${MAX_PACKAGING_LINES} emballages au maximum par taille`);
  }
  const seen: { id: string; scope: PackagingScope }[] = [];
  for (const l of list) {
    if (!isPositive(l.quantity, 1000)) {
      problems.push('Quantité d’emballage invalide (entre 0 et 1000)');
    }
    if (!PACKAGING_RULES.includes(l.rule)) {
      problems.push('Règle d’emballage inconnue');
    }
    if (l.rule === 'per_lot' && !(Number.isInteger(l.lotSize) && (l.lotSize as number) >= 1)) {
      problems.push('Indiquez la taille du lot (nombre entier d’unités par emballage)');
    }
    const lot = l.lotSize ?? null;
    if (lot !== null && !(Number.isInteger(lot) && lot <= 1000)) {
      problems.push('Taille de lot invalide');
    }
    const scope = l.appliesTo || 'all';
    const id = String(l.packagingId || '');
    // même emballage deux fois pour un même format : compté deux fois → refusé
    if (
      seen.some((s) => s.id === id && (s.scope === 'all' || scope === 'all' || s.scope === scope))
    ) {
      problems.push('Le même emballage est associé deux fois au même format');
    }
    seen.push({ id, scope });
  }
  return problems;
}

/** Ligne d'emballage calculée (prix figés), telle qu'enregistrée sur la commande. */
export interface PricedPackagingLine {
  packagingId: unknown;
  name: string;
  rule: PackagingRule;
  lotSize: number | null;
  required: boolean;
  quantity: number; // nombre d'emballages pour la ligne de commande
  unitCost: number; // coût d'un emballage (DT), figé
  marginPercent: number;
  unitPrice: number; // prix de vente d'un emballage (coût + marge), figé
  total: number; // au millime
  sharedWithItem?: number | null; // emballage « par commande » déjà compté sur un autre article
}

/**
 * Un emballage « par commande » sert tous les produits de la commande : il n'est
 * compté qu'une fois (la plus grande quantité demandée). Les autres articles le
 * gardent pour l'information, à 0, avec l'article qui le porte.
 */
export function shareOrderPackaging(items: PricedPackagingLine[][]): PricedPackagingLine[][] {
  const counted = new Map<string, { qty: number; item: number }>();
  return items.map((lines, itemIndex) =>
    lines.map((l) => {
      if (l.rule !== 'per_order') {
        return l;
      }
      const key = String(l.packagingId);
      const prev = counted.get(key);
      if (!prev) {
        counted.set(key, { qty: l.quantity, item: itemIndex });
        return l;
      }
      const extra = round3(Math.max(0, l.quantity - prev.qty));
      prev.qty = round3(prev.qty + extra);
      return {
        ...l,
        quantity: extra,
        total: packagingLineTotal(extra, l.unitPrice),
        sharedWithItem: extra > 0 ? null : prev.item,
      };
    })
  );
}

export const packagingLinesTotal = (lines: { total?: number }[] | undefined) =>
  round3((lines || []).reduce((s, l) => s + (l.total || 0), 0));

export const packagingLinesCost = (lines: { quantity?: number; unitCost?: number }[] | undefined) =>
  round3((lines || []).reduce((s, l) => s + (l.quantity || 0) * (l.unitCost || 0), 0));
