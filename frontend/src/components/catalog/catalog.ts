/**
 * Catalogue client : vitrine (photos, textes, tailles, formats de vente, prix).
 * Jamais la composition ni le détail du calcul — le serveur ne les envoie pas.
 *
 * Les calculs de prix suivent exactement ceux du serveur (commercialPricing) :
 * prix unitaire précis = prix de la taille ÷ portions (ou pièces) vendues ;
 * total arrondi au millime ; affichage à 2 décimales.
 */
import { roundForDisplay } from '../../utils/format';

export type SaleUnit = 'whole' | 'portion' | 'piece';

export interface CatalogSale {
  unit: SaleUnit;
  unitsPerRecipe: number;
  minQuantity: number;
  step: number;
  allowWhole: boolean;
  wholeLabel: string;
  customQuantity: boolean;
  unitSalePrice: number | null; // sans remise
  tiers: PublicTier[]; // prix dégressifs actifs (vides si les prix sont masqués)
}

/** Palier de prix dégressif tel que publié (prix unitaire précis, remise en %). */
export interface PublicTier {
  minQuantity: number;
  maxQuantity: number | null;
  unitSalePrice: number;
  percentOff: number;
}

/** Emballage d'une taille tel que publié : prix client (coût + marge), jamais le coût. */
export type PackagingRule = 'per_order' | 'per_unit' | 'per_lot' | 'per_size';
export interface PublicPackaging {
  id: string;
  name: string;
  rule: PackagingRule;
  quantity: number;
  lotSize: number | null;
  appliesTo: 'all' | 'whole' | 'retail';
  required: boolean; // false : option proposée en supplément
  unitSalePrice: number | null; // prix d'un emballage (null si les prix sont masqués)
}

export interface CatalogVariant {
  sizeName: string;
  portions: number;
  packaging?: PublicPackaging[];
  weightGrams: number | null;
  dimensions: string;
  saleMode: string;
  price: number | null; // prix de la taille entière
  sale: CatalogSale;
}

export interface CatalogItem {
  _id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  images: string[];
  categories: string[];
  recommendations: string[];
  leadTimeHours: number | null;
  variants: CatalogVariant[];
  // prix d'appel : emballage obligatoire par unité compris ; packagingExtra : autres
  // emballages obligatoires (par commande, lot, taille) pour la quantité minimale
  fromPrice: { price: number; unit: SaleUnit; packagingExtra?: number } | null;
  discount?: { minQuantity: number; unit: SaleUnit; percentOff: number } | null;
}

export const UNIT_LABELS: Record<SaleUnit, { one: string; many: string }> = {
  whole: { one: 'entier', many: 'entiers' },
  portion: { one: 'portion', many: 'portions' },
  piece: { one: 'pièce', many: 'pièces' },
};

/** Prix affiché : toujours 2 décimales (7.52 DT). */
export const formatPrice = (n: number) => `${roundForDisplay(n).toFixed(2)} DT`;

/** « 7.52 DT / portion » ou « 60.14 DT » pour une vente entière. */
export const priceWithUnit = (price: number, unit: SaleUnit) =>
  unit === 'whole' ? formatPrice(price) : `${formatPrice(price)} / ${UNIT_LABELS[unit].one}`;

/** Arrondi monétaire de l'application : au millime. */
export const roundMoney = (n: number) => Math.round(n * 1000) / 1000;

/** Un format proposé au client pour une taille. */
export interface SaleFormat {
  key: string; // `${variantIndex}:${unit}`
  variantIndex: number;
  unit: SaleUnit;
  title: string; // « À la portion », « Gâteau entier »…
  unitPrice: number | null; // précis
  minQuantity: number;
  step: number;
  customQuantity: boolean;
  tiers: PublicTier[]; // seulement pour le format principal de la taille
  unitsPerRecipe: number; // unités par taille préparée (1 pour un entier)
  packaging: PublicPackaging[]; // emballages qui concernent ce format
}

const packagingOf = (v: CatalogVariant, unit: SaleUnit) =>
  (v.packaging || []).filter(
    (p) => p.appliesTo === 'all' || (p.appliesTo === 'whole') === (unit === 'whole')
  );

export function saleFormats(item: CatalogItem): SaleFormat[] {
  return item.variants.flatMap((v, i) => {
    const out: SaleFormat[] = [];
    if (v.sale.unit !== 'whole') {
      out.push({
        key: `${i}:${v.sale.unit}`,
        variantIndex: i,
        unit: v.sale.unit,
        title: v.sale.unit === 'portion' ? 'À la portion' : 'À la pièce',
        unitPrice: v.sale.unitSalePrice,
        minQuantity: v.sale.minQuantity,
        step: v.sale.step,
        customQuantity: v.sale.customQuantity,
        tiers: v.sale.tiers || [],
        unitsPerRecipe: v.sale.unitsPerRecipe,
        packaging: packagingOf(v, v.sale.unit),
      });
    }
    if (v.sale.unit === 'whole' || v.sale.allowWhole) {
      out.push({
        key: `${i}:whole`,
        variantIndex: i,
        unit: 'whole',
        title: v.sale.wholeLabel || (v.sale.unit === 'whole' ? v.sizeName : `${v.sizeName} entier`),
        unitPrice: v.price,
        minQuantity: 1,
        step: 1,
        customQuantity: v.sale.customQuantity,
        // « entier » en plus d'une vente à la portion : pas de palier (comme le serveur)
        tiers: v.sale.unit === 'whole' ? v.sale.tiers || [] : [],
        unitsPerRecipe: 1,
        packaging: packagingOf(v, 'whole'),
      });
    }
    return out;
  });
}

/** Total exact d'une sélection, sans remise (même formule que la commande). */
export const formatTotal = (f: Pick<SaleFormat, 'unitPrice'>, quantity: number) =>
  f.unitPrice === null ? null : roundMoney(f.unitPrice * quantity);

/** Palier qui s'applique à une quantité (ou null). */
export const tierFor = (tiers: PublicTier[], quantity: number) =>
  tiers.find(
    (t) => quantity >= t.minQuantity && (t.maxQuantity === null || quantity <= t.maxQuantity)
  ) || null;

export interface QuantityPrice {
  tier: PublicTier | null;
  normalUnitPrice: number;
  unitPrice: number; // remise comprise, précis
  normalTotal: number;
  total: number; // remise comprise, au millime
  savings: number;
}

/** Prix d'une quantité avec le prix dégressif éventuel — même calcul que le serveur. */
export function priceForQuantity(
  f: Pick<SaleFormat, 'unitPrice' | 'tiers'>,
  quantity: number
): QuantityPrice | null {
  if (f.unitPrice === null) return null;
  const tier = tierFor(f.tiers, quantity);
  const unitPrice = tier ? tier.unitSalePrice : f.unitPrice;
  const normalTotal = roundMoney(f.unitPrice * quantity);
  const total = roundMoney(unitPrice * quantity);
  return {
    tier,
    normalUnitPrice: f.unitPrice,
    unitPrice,
    normalTotal,
    total,
    savings: roundMoney(normalTotal - total),
  };
}

/** Nombre d'emballages pour une quantité — même règle que le serveur (recipePackaging). */
export function packagingCount(
  p: Pick<PublicPackaging, 'quantity' | 'rule' | 'lotSize'>,
  quantity: number,
  recipeQuantity: number
) {
  const n =
    p.rule === 'per_unit'
      ? p.quantity * quantity
      : p.rule === 'per_lot'
        ? p.quantity * Math.ceil(quantity / Math.max(1, p.lotSize || 1))
        : p.rule === 'per_size'
          ? p.quantity * recipeQuantity
          : p.quantity;
  return roundMoney(n);
}

export interface PackagingLine {
  id: string;
  name: string;
  required: boolean;
  rule: PackagingRule;
  count: number;
  total: number; // au millime
}

/**
 * Emballages d'une sélection : obligatoires + options cochées. Le serveur refait
 * ce calcul à la commande (le navigateur n'est jamais la référence).
 */
export function packagingForQuantity(
  f: Pick<SaleFormat, 'packaging' | 'unit' | 'unitsPerRecipe'>,
  quantity: number,
  selected: string[] = []
) {
  const recipeQuantity =
    f.unit === 'whole' ? quantity : Math.ceil(quantity / Math.max(1, f.unitsPerRecipe));
  const lines: PackagingLine[] = f.packaging
    .filter((p) => p.unitSalePrice !== null && (p.required || selected.includes(p.id)))
    .map((p) => {
      const count = packagingCount(p, quantity, recipeQuantity);
      return {
        id: p.id,
        name: p.name,
        required: p.required,
        rule: p.rule,
        count,
        total: roundMoney(count * (p.unitSalePrice as number)),
      };
    });
  return { lines, total: roundMoney(lines.reduce((s, l) => s + l.total, 0)) };
}

/** Emballage obligatoire par unité vendue : compris dans le prix unitaire affiché. */
export const perUnitPackaging = (f: Pick<SaleFormat, 'packaging'>) =>
  f.packaging
    .filter((p) => p.required && p.rule === 'per_unit')
    .reduce((s, p) => s + p.quantity * (p.unitSalePrice || 0), 0);

/** Supplément d'une option pour la quantité choisie. */
export const optionPrice = (
  f: Pick<SaleFormat, 'unit' | 'unitsPerRecipe'>,
  p: PublicPackaging,
  quantity: number
) => {
  if (p.unitSalePrice === null) return null;
  const recipeQuantity =
    f.unit === 'whole' ? quantity : Math.ceil(quantity / Math.max(1, f.unitsPerRecipe));
  return roundMoney(packagingCount(p, quantity, recipeQuantity) * p.unitSalePrice);
};

export const PACKAGING_RULE_TEXT: Record<PackagingRule, string> = {
  per_order: 'par commande',
  per_unit: 'par unité',
  per_lot: 'par lot',
  per_size: 'par taille préparée',
};

/** « 5 à 9 portions », « 10 portions et plus ». */
export const tierRangeText = (
  t: Pick<PublicTier, 'minQuantity' | 'maxQuantity'>,
  unit: SaleUnit
) => {
  const word =
    unit === 'whole' ? (t.maxQuantity === 1 ? 'entier' : 'entiers') : UNIT_LABELS[unit].many;
  if (t.maxQuantity === null) return `${t.minQuantity} ${word} et plus`;
  if (t.maxQuantity === t.minQuantity) return `${t.minQuantity} ${word}`;
  return `${t.minQuantity} à ${t.maxQuantity} ${word}`;
};

/** Carte du catalogue : « Prix dégressif dès 5 portions ». */
export const discountText = (item: CatalogItem) =>
  item.discount
    ? `Prix dégressif dès ${item.discount.minQuantity} ${
        item.discount.unit === 'whole'
          ? 'unités'
          : UNIT_LABELS[item.discount.unit][item.discount.minQuantity > 1 ? 'many' : 'one']
      }`
    : null;

/** Quantité valide la plus proche : au moins le minimum, puis par pas. */
export function clampQuantity(f: Pick<SaleFormat, 'minQuantity' | 'step'>, q: number) {
  if (!Number.isFinite(q) || q < f.minQuantity) return f.minQuantity;
  // plafond du serveur (1000), ramené sur le pas : 6 par 6 → 996, pas 1000 (refusé)
  const maxSteps = Math.floor((1000 - f.minQuantity) / f.step);
  const steps = Math.min(maxSteps, Math.round((q - f.minQuantity) / f.step));
  return f.minQuantity + steps * f.step;
}

/** Prix d'appel du catalogue : « À partir de 7.52 DT / portion ». */
export const fromPriceText = (item: CatalogItem) =>
  item.fromPrice ? `À partir de ${priceWithUnit(item.fromPrice.price, item.fromPrice.unit)}` : null;

/** Emballage obligatoire hors prix unitaire : « + 3.15 DT d’emballage ». */
export const fromPackagingText = (item: CatalogItem) =>
  item.fromPrice?.packagingExtra
    ? `+ ${formatPrice(item.fromPrice.packagingExtra)} d’emballage`
    : null;

export const formatWeight = (g: number) =>
  g >= 1000 ? `${String(parseFloat((g / 1000).toFixed(2))).replace('.', ',')} kg` : `${g} g`;

/** Infos d'une taille : portions, poids, dimensions (ancien libellé libre si présent). */
export const variantFacts = (v: CatalogVariant): string[] =>
  [
    v.sale.unit === 'piece'
      ? `${v.sale.unitsPerRecipe} pièces`
      : `${v.portions} portion${v.portions > 1 ? 's' : ''}`,
    v.weightGrams ? `≈ ${formatWeight(v.weightGrams)}` : '',
    v.dimensions,
    v.saleMode,
  ].filter(Boolean);

/** Délai annoncé : celui de la création, sinon le délai général. */
export const leadTimeText = (hours: number | null | undefined) => {
  if (!hours) return null;
  if (hours % 24 === 0) return `À commander ${hours / 24} jour${hours > 24 ? 's' : ''} à l’avance`;
  return `À commander ${hours} h à l’avance`;
};

export const productPath = (item: Pick<CatalogItem, 'slug' | '_id'>) =>
  `/catalogue/${item.slug || item._id}`;

/** Lien WhatsApp seulement si un numéro est configuré dans la fiche du commerce. */
export const whatsappUrl = (number: string, text?: string) => {
  const digits = (number || '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
};
