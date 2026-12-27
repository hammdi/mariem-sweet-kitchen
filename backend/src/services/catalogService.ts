import { Types } from 'mongoose';
import { Recipe, IRecipe, uniqueSlug } from '../models/Recipe';
import { Settings } from '../models/Settings';
import { PriceCalculationService, PopulatedVariant } from './priceCalculationService';
import { saleConfig, tiersFor, unitPrice } from './commercialPricing';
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
    return {
      sizeName: v.sizeName,
      portions: v.portions,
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
  // prix d'appel : le plus petit prix unitaire affiché (avec son unité)
  const priced = variants.filter((v) => v.sale.unitSalePrice !== null);
  const cheapest = priced.sort((a, b) => a.sale.unitSalePrice! - b.sale.unitSalePrice!)[0];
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
    fromPrice: cheapest ? { price: cheapest.sale.unitSalePrice!, unit: cheapest.sale.unit } : null,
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
      .populate(withPrices ? POPULATE : []),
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
    withPrices ? POPULATE : []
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
