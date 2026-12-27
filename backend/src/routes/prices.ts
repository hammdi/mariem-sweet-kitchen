import express, { Request, Response } from 'express';
import { Types } from 'mongoose';
import { PriceCalculationService, PopulatedVariant } from '../services/priceCalculationService';
import { ForecastLine } from '../services/stockForecastService';
import { computeAllocation } from '../services/purchaseNeedService';
import { Recipe } from '../models/Recipe';
import { Ingredient } from '../models/Ingredient';
import { Appliance } from '../models/Appliance';
import { authenticate, authorize } from '../middleware/auth';
import { asyncHandler, createError } from '../middleware/errorHandler';
import { round } from '../services/unitService';
import {
  packagingForecastLine,
  priceRecipePackaging,
  quotePackaging,
  recipePackagingForecastLine,
} from '../services/packagingService';
import {
  PricedPackagingLine,
  VariantPackaging,
  packagingLinesCost,
  packagingLinesTotal,
  shareOrderPackaging,
} from '../services/recipePackaging';
import { productionPlan, resolveSale } from '../services/commercialPricing';
import { planForNewItem } from '../services/finishedStockService';

const router = express.Router();

// @desc    Détail du prix d'un variant (ingrédients, électricité, eau, marge) — admin
// @route   POST /api/prices/calculate
// Le détail du calcul est réservé à l'atelier ; le public voit seulement le prix (/api/catalog).
router.post(
  '/calculate',
  authenticate,
  authorize('admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const { recipeId, variantIndex, clientProvidedIngredients } = req.body;

    if (!recipeId || variantIndex === undefined) {
      throw createError('recipeId et variantIndex sont requis', 400);
    }

    const result = await PriceCalculationService.calculateVariantPrice(
      recipeId,
      variantIndex,
      clientProvidedIngredients || []
    );

    res.json({
      success: true,
      data: result,
    });
  })
);

// @desc    Prix de chaque taille de chaque recette (pour la saisie de commande)
// @route   GET /api/prices/catalog
// @access  Admin
router.get(
  '/catalog',
  authenticate,
  authorize('admin'),
  asyncHandler(async (_req: Request, res: Response) => {
    const [recipes, settings] = await Promise.all([
      Recipe.find({ isActive: true })
        .populate('variants.ingredients.ingredientId')
        .populate('variants.appliances.applianceId'),
      PriceCalculationService.getSettings(),
    ]);

    const prices: Record<
      string,
      {
        sizeName: string;
        portions: number;
        total: number | null;
        cost?: number; // coût de revient (ingrédients + électricité + eau), avant marge
        margin?: number;
        marginPercent?: number;
        error?: string;
      }[]
    > = {};
    for (const r of recipes) {
      prices[r._id.toString()] = r.variants.map((v) => {
        try {
          const p = PriceCalculationService.computeVariantPrice(
            v as unknown as PopulatedVariant,
            settings
          );
          return {
            sizeName: v.sizeName,
            portions: v.portions,
            total: p.total,
            cost: Math.round((p.total - p.margin) * 1000) / 1000,
            margin: p.margin,
            marginPercent: p.marginPercent,
          };
        } catch (e) {
          // unite incompatible : pas de prix plutot qu'un prix faux
          return {
            sizeName: v.sizeName,
            portions: v.portions,
            total: null,
            error: (e as Error).message,
          };
        }
      });
    }
    res.json({ success: true, data: { prices } });
  })
);

const parseNeededBy = (input: unknown): Date | null => {
  if (!input) {
    return null;
  }
  const d = new Date(input as string);
  return isNaN(d.getTime()) ? null : d;
};

interface QuoteItemInput {
  recipeId?: string;
  variantIndex?: number;
  quantity?: number;
  clientProvidedIngredients?: string[];
  packaging?: { packagingId: string; quantity: number }[];
  saleUnit?: string;
  saleQuantity?: number;
  packagingOptions?: string[]; // options d'emballage de la recette choisies
  custom?: {
    name?: string;
    sizeName?: string;
    portions?: number;
    ingredients?: { ingredientId: string; quantity: number; unit: string }[];
    appliances?: { applianceId: string; duration: number }[];
  };
}

// @desc    Devis d'une commande AVANT création : prix par ligne, total, besoins en stock
// @route   POST /api/prices/quote
// @access  Admin
// Lecture seule — ne crée ni recette ni commande.
router.post(
  '/quote',
  authenticate,
  authorize('admin'),
  asyncHandler(async (req: Request, res: Response) => {
    const items: QuoteItemInput[] = Array.isArray(req.body.items) ? req.body.items : [];
    const fees: { label?: string; amount?: number }[] = Array.isArray(req.body.additionalFees)
      ? req.body.additionalFees
      : [];
    const settings = await PriceCalculationService.getSettings();

    const lines: any[] = [];
    const errors: string[] = [];
    const forecast: ForecastLine[] = [];
    let productsTotalRaw = 0;
    let packagingTotalRaw = 0; // emballage supplémentaire (prix coûtant)

    for (const item of items) {
      let quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
      let saleVariant: { portions: number; sale?: any; packaging?: VariantPackaging[] } | null =
        null; // réglages de vente et emballages
      const provided = (item.clientProvidedIngredients || []).map(String);
      let variant: PopulatedVariant | null = null;
      let label = '';
      let sizeName = '';
      let recipeDoc: { _id: unknown; variants: any[] } | null = null;

      if (item.recipeId && Types.ObjectId.isValid(item.recipeId)) {
        const recipe = await Recipe.findById(item.recipeId)
          .populate('variants.ingredients.ingredientId')
          .populate('variants.appliances.applianceId');
        const v = recipe?.variants[item.variantIndex ?? 0];
        if (recipe && v) {
          variant = v as unknown as PopulatedVariant;
          saleVariant = v;
          recipeDoc = recipe;
          label = recipe.name;
          sizeName = v.sizeName;
        }
      } else if (item.custom) {
        const c = item.custom;
        const ingIds = (c.ingredients || [])
          .map((i) => i.ingredientId)
          .filter((id) => id && Types.ObjectId.isValid(id));
        const appIds = (c.appliances || [])
          .map((a) => a.applianceId)
          .filter((id) => id && Types.ObjectId.isValid(id));
        const [ings, apps] = await Promise.all([
          Ingredient.find({ _id: { $in: ingIds } }),
          Appliance.find({ _id: { $in: appIds } }),
        ]);
        const ingMap = new Map(ings.map((i) => [i._id.toString(), i]));
        const appMap = new Map(apps.map((a) => [a._id.toString(), a]));
        variant = {
          portions: c.portions || 1,
          ingredients: (c.ingredients || [])
            .filter((i) => ingMap.has(String(i.ingredientId)))
            .map((i) => ({
              ingredientId: ingMap.get(String(i.ingredientId)),
              quantity: Number(i.quantity) || 0,
              unit: i.unit,
            })),
          appliances: (c.appliances || [])
            .filter((a) => appMap.has(String(a.applianceId)))
            .map((a) => ({
              applianceId: appMap.get(String(a.applianceId)),
              duration: Number(a.duration) || 0,
            })),
        };
        label = c.name || 'Recette spéciale';
        sizeName = c.sizeName || 'Standard';
      }

      if (!variant) {
        lines.push(null); // ligne incomplète (recette pas encore choisie)
        continue;
      }

      const pack = await quotePackaging(item.packaging);

      let breakdown;
      try {
        breakdown = PriceCalculationService.computeVariantPrice(variant, settings, provided);
      } catch (e) {
        errors.push(`${label} : ${(e as Error).message}`);
        lines.push(null);
        continue;
      }
      // vente entière (par défaut) ou au détail : mêmes règles que la commande
      let resolved;
      try {
        resolved = resolveSale(saleVariant || { portions: 1 }, breakdown.total, item);
      } catch (e) {
        errors.push(`${label} : ${(e as Error).message}`);
        lines.push(null);
        continue;
      }
      quantity = resolved.recipeQuantity;
      // production : portions déjà prêtes, fournées, portions restantes (même calcul que la commande)
      const production = recipeDoc
        ? await planForNewItem(recipeDoc, item.variantIndex ?? 0, resolved.sale)
        : productionPlan(quantity, 1, 0);
      // emballages associés à la recette (obligatoires + options) : coût + marge
      const recipePackaging: PricedPackagingLine[] = saleVariant
        ? await priceRecipePackaging(
            saleVariant,
            {
              unit: resolved.sale.unit,
              quantity: resolved.sale.quantity,
              recipeQuantity: resolved.recipeQuantity,
            },
            item.packagingOptions,
            breakdown.marginPercent,
            { strict: false }
          )
        : [];
      // options proposées au client (prix si elles sont choisies) : pour les cases à cocher
      const packagingOffers = saleVariant
        ? (
            await priceRecipePackaging(
              saleVariant,
              {
                unit: resolved.sale.unit,
                quantity: resolved.sale.quantity,
                recipeQuantity: resolved.recipeQuantity,
              },
              (saleVariant.packaging || [])
                .filter((p) => !p.required)
                .map((p) => String(p.packagingId)),
              breakdown.marginPercent,
              { strict: false }
            )
          ).filter((p) => !p.required)
        : [];
      // part des coûts de la recette vendue : 3 portions d'un gâteau de 8 = 3/8 du coût
      const share =
        resolved.sale.unit === 'whole'
          ? resolved.sale.quantity
          : resolved.sale.quantity / resolved.sale.unitsPerRecipe;
      lines.push({
        label,
        sizeName,
        quantity, // tailles à préparer
        sale: resolved.sale, // ce que le client achète
        saleUnitPrice: resolved.unitPrice, // précis (par portion / pièce / entier), remise comprise
        normalUnitPrice: resolved.normalUnitPrice, // sans remise
        normalTotal: resolved.normalTotal,
        savings: resolved.savings,
        tier: resolved.tier, // palier appliqué (ou null)
        productTotal: resolved.productTotal,
        production,
        unitPrice: breakdown.total, // prix de la taille entière (recette), sans emballage
        packaging: pack.lines, // emballage supplémentaire : quantités pour 1 article
        packagingUnitCost: pack.unitCost,
        recipePackaging, // emballages de la recette (complétés après partage « par commande »)
        packagingOffers,
        portions: variant.portions || 1,
        breakdown: {
          ingredientsCost: breakdown.ingredientsCost,
          electricityCost: breakdown.electricityCost,
          waterCost: breakdown.waterCost,
          margin: breakdown.margin,
        },
        // coûts de la quantité vendue (avant marge), pour le détail du calculateur
        costShare: {
          ingredients: breakdown.ingredientsCost * share,
          charges: (breakdown.electricityCost + breakdown.waterCost) * share,
        },
      });
      if (production.batches > 0) {
        forecast.push({
          variant,
          quantity: production.batches,
          clientProvidedIngredients: provided,
          label,
        });
      }
      const packLine = packagingForecastLine(pack.forecast, quantity, label);
      if (packLine) {
        forecast.push(packLine);
      }
      productsTotalRaw += resolved.productTotal;
      packagingTotalRaw += pack.unitCost * quantity;
    }

    // emballage « par commande » : une seule fois pour toute la commande
    const priced = lines.filter((l) => l !== null);
    const shared = shareOrderPackaging(priced.map((l) => l.recipePackaging));
    let recipePackagingTotalRaw = 0;
    let recipePackagingCostRaw = 0;
    let ingredientsCostRaw = 0;
    let chargesCostRaw = 0;
    let savingsRaw = 0;
    priced.forEach((l, i) => {
      l.recipePackaging = shared[i];
      l.recipePackagingTotal = packagingLinesTotal(shared[i]);
      l.recipePackagingCost = packagingLinesCost(shared[i]);
      l.lineTotal = round(
        l.productTotal + l.recipePackagingTotal + l.packagingUnitCost * l.quantity
      );
      recipePackagingTotalRaw += l.recipePackagingTotal;
      recipePackagingCostRaw += l.recipePackagingCost;
      ingredientsCostRaw += l.costShare.ingredients;
      chargesCostRaw += l.costShare.charges;
      savingsRaw += l.savings || 0;
    });
    // stock : mêmes lignes que la commande (documents des emballages chargés)
    const packIds = [...new Set(shared.flat().map((p) => String(p.packagingId)))];
    if (packIds.length) {
      const docs = new Map(
        (await Ingredient.find({ _id: { $in: packIds } })).map((d) => [d._id.toString(), d])
      );
      priced.forEach((l, i) => {
        const stockLine = recipePackagingForecastLine(
          shared[i].map((p) => ({
            packagingId: docs.get(String(p.packagingId)),
            quantity: p.quantity,
          })),
          l.label
        );
        if (stockLine) {
          forecast.push(stockLine);
        }
      });
    }

    // même arrondi que Order.pre('save') : sur la somme, pas par ligne
    const itemsTotal = productsTotalRaw + recipePackagingTotalRaw + packagingTotalRaw;
    // prix de revient (ingrédients + charges + emballages de la recette), puis marge :
    // la marge affichée est l'écart réel avec le prix de vente (remises de palier à part)
    const costPrice = ingredientsCostRaw + chargesCostRaw + recipePackagingCostRaw;
    const salePrice = productsTotalRaw + recipePackagingTotalRaw;
    const feesTotal = fees.reduce((s, f) => s + (Number(f.amount) > 0 ? Number(f.amount) : 0), 0);

    res.json({
      success: true,
      data: {
        lines,
        itemsTotal: round(itemsTotal), // produits + emballages
        productsTotal: round(productsTotalRaw),
        recipePackagingTotal: round(recipePackagingTotalRaw), // emballages de la recette (marge comprise)
        packagingTotal: round(packagingTotalRaw), // emballage supplémentaire (prix coûtant)
        costing: {
          ingredientsCost: round(ingredientsCostRaw),
          chargesCost: round(chargesCostRaw), // électricité + eau
          packagingCost: round(recipePackagingCostRaw),
          costPrice: round(costPrice),
          marginPercent: settings.marginPercent,
          margin: round(salePrice + savingsRaw - costPrice),
          savings: round(savingsRaw),
          salePrice: round(salePrice),
        },
        feesTotal: round(feesTotal),
        total: round(itemsTotal + feesTotal),
        // stock disponible pour cette nouvelle commande, apres les commandes deja prevues avant
        stockNeeds:
          (
            await computeAllocation({
              lines: forecast,
              neededBy: parseNeededBy(req.body.requestedDate),
            })
          ).allocation.get('__new__') || [],
        errors,
      },
    });
  })
);

export default router;
