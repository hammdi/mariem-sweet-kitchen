import { Types } from 'mongoose';
import { Recipe, IRecipe, uniqueSlug } from '../models/Recipe';
import { Settings } from '../models/Settings';
import { PriceCalculationService, PopulatedVariant } from './priceCalculationService';
import { saleConfig, tiersFor, unitPrice } from './commercialPricing';
import {
  VariantPackaging,
  appliesToUnit,
  packagingCount,
  packagingLineTotal,
  packagingSalePrice,
} from './recipePackaging';
import { IIngredient } from '../models/Ingredient';
import { escapeRegex } from '../utils/regex';
import { logger } from '../utils/logger';

/**
 * CATALOGUE CLIENT : ce que le public voit (photos, textes, tailles, formats,
 * prix de vente). JAMAIS la composition ni le détail du calcul.
 * Utilisé par l'API publique et par les pages préparées pour les moteurs de
 * recherche (même contenu, mêmes prix).
 */

export async function catalogShowsPrices(): Promise<boolean> {
  const s = await Settings.findOne({ key: 'catalogShowPrices' });
  return s ? s.value !== 0 : true;
}

export async function defaultLeadTimeHours(): Promise<number> {
  const s = await Settings.findOne({ key: 'orderMinLeadHours' });
  return typeof s?.value === 'number' ? s.value : 24;
}

/** Description courte : celle saisie, sinon la première phrase de la description. */
export function summaryOf(r: { summary?: string; description?: string }): string {
  if (r.summary?.trim()) {
    return r.summary.trim();
  }
  const d = (r.description || '').trim();
  const first = d.split(/(?<=[.!?])\s/)[0] || d;
  return first.length > 160 ? `${first.slice(0, 157).trimEnd()}…` : first;
}

type PriceSettings = Awaited<ReturnType<typeof PriceCalculationService.getSettings>>;

/**
 * Emballages d'une taille tels que publiés : nom, règle, obligatoire ou option,
 * prix de vente d'un emballage (coût + marge, précis) — jamais le coût lui-même.
 * Emballage supprimé du module : non publié.
 */
function publicPackaging(
  v: { packaging?: VariantPackaging[] | null },
  settings: PriceSettings | null
) {
  return (v.packaging || [])
    .map((l) => {
      const doc = l.packagingId as unknown as IIngredient | null;
      if (!doc || typeof doc !== 'object' || !('name' in doc) || doc.isActive === false) {
        return null;
      }
      const unitCost = Math.round((doc.pricePerUnit || 0) * 10000) / 10000;
      return {
        id: String(doc._id),
        name: doc.name,
        rule: l.rule,
        quantity: l.quantity,
        lotSize: l.rule === 'per_lot' ? (l.lotSize ?? 1) : null,
        appliesTo: l.appliesTo || 'all',
        required: l.required !== false,
        unitSalePrice: settings ? packagingSalePrice(unitCost, settings.marginPercent) : null,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

type PublicPackaging = ReturnType<typeof publicPackaging>;

/** Emballages obligatoires par unité vendue (inclus dans le prix unitaire affiché). */
export const perUnitPackaging = (pack: PublicPackaging, unit: 'whole' | 'portion' | 'piece') =>
  pack
    .filter((p) => p.required && p.rule === 'per_unit' && appliesToUnit(p.appliesTo, unit))
    .reduce((s, p) => s + p.quantity * (p.unitSalePrice || 0), 0);

/**
 * Autres emballages obligatoires (par commande, par lot, par taille) pour la quantité
 * minimale : affichés à part (« + 1.97 DT d'emballage »), toujours comptés dans le total.
 */
export const fixedPackagingAt = (
  pack: PublicPackaging,
  unit: 'whole' | 'portion' | 'piece',
  quantity: number,
  unitsPerRecipe: number
) =>
  Math.round(
    pack
      .filter((p) => p.required && p.rule !== 'per_unit' && appliesToUnit(p.appliesTo, unit))
      .reduce(
        (s, p) =>
          s +
          packagingLineTotal(
            packagingCount(p, {
              quantity,
              recipeQuantity: unit === 'whole' ? quantity : Math.ceil(quantity / unitsPerRecipe),
            }),
            p.unitSalePrice || 0
          ),
        0
      ) * 1000
  ) / 1000;

export function toCatalogItem(recipe: IRecipe, settings: PriceSettings | null) {
  const variants = recipe.variants.map((v) => {
    let price: number | null = null;
    if (settings) {
      try {
        price = PriceCalculationService.computeVariantPrice(
          v as unknown as PopulatedVariant,
          settings
        ).total;
      } catch {
        price = null; // pas de prix plutôt qu'un prix faux
      }
    }
    const { tiers: _allTiers, ...cfg } = saleConfig(v);
    const normal = price === null ? null : unitPrice(price, { ...cfg, tiers: [] });
    // prix dégressifs : seulement les paliers actifs qui baissent vraiment le prix,
    // et jamais quand les prix sont masqués (pas de type ni de réglage interne)
    const tiers =
      price === null
        ? []
        : tiersFor({ ...cfg, tiers: _allTiers }, price).map((t) => ({
            minQuantity: t.minQuantity,
            maxQuantity: t.maxQuantity,
            unitSalePrice: t.unitPrice,
            percentOff: Math.round((1 - t.factor) * 1000) / 10,
          }));
    const packaging = publicPackaging(v, settings);
    return {
      sizeName: v.sizeName,
      portions: v.portions,
      packaging, // emballages obligatoires (inclus) et options (supplément)
      weightGrams: v.weightGrams ?? null,
      dimensions: v.dimensions || '',
      saleMode: v.saleMode || '',
      price, // prix de la taille entière (précis)
      sale: {
        ...cfg,
        unitSalePrice: normal, // par portion / pièce / entier, sans remise
        tiers,
      },
    };
  });
  // prix d'appel : le plus petit prix unitaire affiché (emballage par unité compris)
  const appel = (v: (typeof variants)[number]) =>
    v.sale.unitSalePrice! + perUnitPackaging(v.packaging, v.sale.unit);
  const priced = variants.filter((v) => v.sale.unitSalePrice !== null);
  const cheapest = priced.sort((a, b) => appel(a) - appel(b))[0];
  return {
    _id: recipe._id,
    slug: recipe.slug || String(recipe._id),
    name: recipe.name,
    summary: summaryOf(recipe),
    description: recipe.description,
    images: recipe.images,
    categories: recipe.categories,
    recommendations: recipe.recommendations || [],
    leadTimeHours: recipe.leadTimeHours ?? null,
    variants,
    fromPrice: cheapest
      ? {
          price: appel(cheapest),
          unit: cheapest.sale.unit,
          // emballage obligatoire hors prix unitaire (par commande / lot / taille), quantité minimale
          packagingExtra: fixedPackagingAt(
            cheapest.packaging,
            cheapest.sale.unit,
            cheapest.sale.minQuantity,
            cheapest.sale.unitsPerRecipe
          ),
        }
      : null,
    // carte du catalogue : « Prix dégressif dès N portions » (premier palier, toutes tailles)
    discount: (() => {
      const first = variants
        .flatMap((v) => v.sale.tiers.map((t) => ({ ...t, unit: v.sale.unit })))
        .sort((a, b) => a.minQuantity - b.minQuantity)[0];
      return first
        ? { minQuantity: first.minQuantity, unit: first.unit, percentOff: first.percentOff }
        : null;
    })(),
  };
}

export type CatalogItem = ReturnType<typeof toCatalogItem>;

const POPULATE = ['variants.ingredients.ingredientId', 'variants.appliances.applianceId'];
// noms des emballages (options) publiés même quand les prix sont masqués
const POPULATE_PACKAGING = 'variants.packaging.packagingId';

export async function listCatalog(opts: { search?: string; category?: string } = {}) {
  const query: Record<string, unknown> = { isActive: true };
  if (opts.search?.trim()) {
    query.name = { $regex: escapeRegex(opts.search.trim()), $options: 'i' };
  }
  if (opts.category) {
    query.categories = opts.category;
  }
  const withPrices = await catalogShowsPrices();
  const [recipes, settings] = await Promise.all([
    Recipe.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate(withPrices ? [...POPULATE, POPULATE_PACKAGING] : [POPULATE_PACKAGING]),
    withPrices ? PriceCalculationService.getSettings() : Promise.resolve(null),
  ]);
  return { items: recipes.map((r) => toCatalogItem(r, settings)), showPrices: withPrices };
}

/** Une création par son adresse (slug) ou, pour les anciens liens, par son identifiant. */
export async function findCatalogItem(idOrSlug: string) {
  const withPrices = await catalogShowsPrices();
  const filter = Types.ObjectId.isValid(idOrSlug)
    ? { $or: [{ _id: idOrSlug }, { slug: idOrSlug.toLowerCase() }] }
    : { slug: idOrSlug.toLowerCase() };
  const recipe = await Recipe.findOne({ ...filter, isActive: true }).populate(
    withPrices ? [...POPULATE, POPULATE_PACKAGING] : [POPULATE_PACKAGING]
  );
  if (!recipe) {
    return null;
  }
  const settings = withPrices ? await PriceCalculationService.getSettings() : null;
  return { item: toCatalogItem(recipe, settings), showPrices: withPrices };
}

/** Au démarrage : donne une adresse lisible aux recettes qui n'en ont pas (ajout seulement). */
export async function ensureRecipeSlugs() {
  const missing = await Recipe.find({ $or: [{ slug: { $exists: false } }, { slug: '' }] }).select(
    'name'
  );
  for (const r of missing) {
    const slug = await uniqueSlug(r.name, r._id);
    await Recipe.updateOne({ _id: r._id }, { $set: { slug } });
  }
  if (missing.length) {
    logger.info(`🔗 Adresses publiques créées pour ${missing.length} recette(s)`);
  }
  return missing.length;
}
