import { Types } from 'mongoose';
import { FinishedStock, FINISHED_HISTORY_MAX, FinishedStockReason } from '../models/FinishedStock';
import { Order, IOrder, IOrderItemProduction } from '../models/Order';
import { Recipe } from '../models/Recipe';
import { createError } from '../middleware/errorHandler';
import { productionPlan, saleConfig } from './commercialPricing';

const orderRef = (o: { _id: unknown; orderNumber?: number }) =>
  o.orderNumber ? `CMD-${o.orderNumber}` : `CMD-${String(o._id).slice(-5).toUpperCase()}`;

/**
 * Stock de portions déjà prêtes (produits finis) et production des commandes.
 * Voir models/FinishedStock.ts. Le stock d'ingrédients n'est pas modifié ici :
 * il suit les fournées (production.batches) calculées par ce service.
 */

const id = (v: unknown) => new Types.ObjectId(String((v as any)?._id ?? v));

/** Portions prêtes d'une taille (0 si rien d'enregistré ou si la taille a changé de nom). */
export async function availableUnits(
  recipeId: unknown,
  variantIndex: number,
  sizeName: string
): Promise<number> {
  const doc = await FinishedStock.findOne({ recipeId: id(recipeId), variantIndex }).lean();
  if (!doc || doc.sizeName !== sizeName) {
    return 0;
  }
  return Math.max(0, doc.units || 0);
}

async function move(
  recipeId: unknown,
  variantIndex: number,
  meta: { sizeName: string; unit: 'whole' | 'portion' | 'piece' },
  delta: number,
  entry: {
    reason: FinishedStockReason;
    by: string;
    orderId?: unknown;
    orderRef?: string;
    note?: string;
  },
  guardMin = 0
) {
  if (delta > 0) {
    // taille renommée depuis le dernier comptage : l'ancien nombre ne vaut plus
    await FinishedStock.updateOne(
      { recipeId: id(recipeId), variantIndex, sizeName: { $ne: meta.sizeName } },
      { $set: { units: 0 } }
    );
  }
  // mouvement atomique : jamais sous 0 (prise conditionnée au stock disponible)
  const filter: Record<string, unknown> = { recipeId: id(recipeId), variantIndex };
  if (delta < 0) {
    filter.units = { $gte: -delta + guardMin };
    filter.sizeName = meta.sizeName;
  }
  const doc = await FinishedStock.findOneAndUpdate(
    filter,
    {
      $inc: { units: delta },
      $set: { sizeName: meta.sizeName, unit: meta.unit },
    },
    { new: true, upsert: delta > 0 }
  );
  if (!doc) {
    return null;
  }
  await FinishedStock.updateOne(
    { _id: doc._id },
    {
      $push: {
        history: {
          $each: [
            {
              at: new Date(),
              delta,
              units: doc.units,
              reason: entry.reason,
              orderId: entry.orderId ? id(entry.orderId) : null,
              orderRef: entry.orderRef || '',
              by: entry.by,
              note: entry.note || '',
            },
          ],
          $slice: -FINISHED_HISTORY_MAX,
        },
      },
    }
  );
  return doc;
}

/** Rahma compte les portions prêtes : remplace le nombre (trace l'écart). */
export async function countUnits(
  recipeId: string,
  variantIndex: number,
  units: unknown,
  by: string,
  note?: unknown
) {
  if (!Number.isInteger(units) || (units as number) < 0 || (units as number) > 10000) {
    throw createError('Nombre de portions prêtes invalide (nombre entier, 0 ou plus)', 400);
  }
  const recipe = await Recipe.findById(recipeId);
  const variant = recipe?.variants[variantIndex];
  if (!recipe || !variant) {
    throw createError('Taille introuvable', 404);
  }
  const unit = saleConfig(variant).unit;
  const current = await availableUnits(recipeId, variantIndex, variant.sizeName);
  const delta = (units as number) - current;
  const doc = await FinishedStock.findOneAndUpdate(
    { recipeId: id(recipeId), variantIndex },
    {
      $set: { units, sizeName: variant.sizeName, unit },
      $push: {
        history: {
          $each: [
            {
              at: new Date(),
              delta,
              units,
              reason: 'count',
              orderId: null,
              orderRef: '',
              by,
              note: typeof note === 'string' ? note.trim().slice(0, 200) : '',
            },
          ],
          $slice: -FINISHED_HISTORY_MAX,
        },
      },
    },
    { new: true, upsert: true }
  );
  return doc;
}

/** Stock de portions prêtes de toutes les tailles d'une recette (admin). */
export async function recipeFinishedStock(recipeId: string) {
  const recipe = await Recipe.findById(recipeId).lean();
  if (!recipe) {
    throw createError('Recette non trouvee', 404);
  }
  const docs = await FinishedStock.find({ recipeId: id(recipeId) }).lean();
  return recipe.variants.map((v, variantIndex) => {
    const doc = docs.find((d) => d.variantIndex === variantIndex);
    const valid = !!doc && doc.sizeName === v.sizeName;
    return {
      variantIndex,
      sizeName: v.sizeName,
      unit: saleConfig(v).unit,
      units: valid ? doc!.units : 0,
      updatedAt: valid ? doc!.updatedAt : null,
      staleSizeName: doc && !valid ? doc.sizeName : null, // taille renommée : à recompter
      history: valid ? [...(doc!.history || [])].reverse().slice(0, 10) : [],
    };
  });
}

/**
 * Plan de production d'un nouvel article (à la commande) : portions prêtes
 * disponibles MAINTENANT (prévision, rien n'est retiré du stock à ce stade).
 * Le stock n'est utilisé que pour le format principal de la taille.
 */
export async function planForNewItem(
  recipe: { _id: unknown; variants: any[] },
  variantIndex: number,
  sale: { unit: string; quantity: number; unitsPerRecipe: number }
): Promise<IOrderItemProduction> {
  const variant = recipe.variants[variantIndex];
  const cfg = saleConfig(variant);
  const available =
    sale.unit === cfg.unit ? await availableUnits(recipe._id, variantIndex, variant.sizeName) : 0;
  return {
    ...productionPlan(sale.quantity, sale.unitsPerRecipe, available),
    stockTaken: false,
    leftoverStored: 0,
  };
}

interface Taken {
  index: number;
  recipeId: unknown;
  variantIndex: number;
  sizeName: string;
  unit: 'whole' | 'portion' | 'piece';
  units: number;
  previous: IOrderItemProduction;
}

/**
 * Lancement de la préparation : retire du stock les portions prêtes prévues
 * (ou ce qu'il en reste), recalcule les fournées, fige le plan. Une seule fois par article.
 * Renvoie ce qui a été pris, pour pouvoir l'annuler si la déduction des ingrédients échoue.
 */
export async function takeFinishedStockForOrder(orderId: unknown, by: string): Promise<Taken[]> {
  const order = await Order.findById(id(orderId));
  if (!order) {
    throw createError('Commande non trouvee', 404);
  }
  const taken: Taken[] = [];
  const set: Record<string, unknown> = {};
  for (const [index, item] of order.items.entries()) {
    const p = item.production;
    if (!p || p.stockTaken) {
      continue;
    }
    const recipe = await Recipe.findById(item.recipeId).lean();
    const variant = recipe?.variants[item.variantIndex];
    let got = 0;
    if (variant && p.fromStock > 0) {
      const unit = saleConfig(variant).unit;
      // ce qui est prévu, dans la limite de ce qui reste (une autre commande a pu en prendre)
      const available = await availableUnits(item.recipeId, item.variantIndex, variant.sizeName);
      got = Math.min(p.fromStock, available);
      if (got > 0) {
        const doc = await move(
          item.recipeId,
          item.variantIndex,
          { sizeName: variant.sizeName, unit },
          -got,
          { reason: 'order', by, orderId: order._id, orderRef: orderRef(order) }
        );
        if (!doc) {
          got = 0; // pris entre-temps par une autre commande : on produit tout
        } else {
          taken.push({
            index,
            recipeId: item.recipeId,
            variantIndex: item.variantIndex,
            sizeName: variant.sizeName,
            unit,
            units: got,
            previous: { ...((p as any).toObject?.() ?? p) },
          });
        }
      }
    }
    const plan = productionPlan(p.ordered, p.unitsPerBatch, got);
    set[`items.${index}.production`] = { ...plan, stockTaken: true, leftoverStored: 0 };
  }
  if (Object.keys(set).length) {
    await Order.updateOne({ _id: order._id }, { $set: set });
  }
  return taken;
}

/** Annule une prise (la déduction des ingrédients a échoué) : remet les portions et le plan. */
export async function rollbackFinishedStock(orderId: unknown, taken: Taken[], by: string) {
  const order = await Order.findById(id(orderId));
  const set: Record<string, unknown> = {};
  for (const t of taken) {
    await move(t.recipeId, t.variantIndex, { sizeName: t.sizeName, unit: t.unit }, t.units, {
      reason: 'rollback',
      by,
      orderId,
      orderRef: order ? orderRef(order) : '',
    });
    set[`items.${t.index}.production`] = { ...t.previous, stockTaken: false };
  }
  // les articles sans prise reviennent aussi à « non lancé »
  order?.items.forEach((item, index) => {
    if (item.production && !set[`items.${index}.production`]) {
      set[`items.${index}.production.stockTaken`] = false;
    }
  });
  if (Object.keys(set).length) {
    await Order.updateOne({ _id: id(orderId) }, { $set: set });
  }
}

/**
 * Ranger les portions restantes d'un article dans le stock de portions prêtes
 * (après le lancement de la préparation). Une seule fois par article.
 */
export async function storeLeftover(orderId: string, index: unknown, by: string) {
  const order = await Order.findById(orderId);
  if (!order) {
    throw createError('Commande non trouvee', 404);
  }
  const i = Number(index);
  const item: IOrder['items'][number] | undefined = Number.isInteger(i)
    ? order.items[i]
    : undefined;
  const p = item?.production;
  if (!item || !p) {
    throw createError('Article sans plan de production', 400);
  }
  if (!p.stockTaken) {
    throw createError(
      'Lancez d’abord la préparation : les portions restantes ne sont connues qu’à ce moment',
      400
    );
  }
  if (order.status === 'cancelled') {
    throw createError(
      'Commande annulée : comptez plutôt les portions prêtes depuis la recette',
      400
    );
  }
  if ((p.leftoverStored || 0) > 0) {
    throw createError('Ces portions restantes sont déjà rangées', 409);
  }
  if (!(p.leftover > 0)) {
    throw createError('Aucune portion restante pour cet article', 400);
  }
  // verrou : une seule fois (leftoverStored passe de 0 au nombre rangé)
  const locked = await Order.updateOne(
    // (pas de « null » ici : sur un tableau, null correspondrait aussi à un champ absent)
    { _id: order._id, [`items.${i}.production.leftoverStored`]: 0 },
    { $set: { [`items.${i}.production.leftoverStored`]: p.leftover } }
  );
  if (locked.modifiedCount === 0) {
    throw createError('Ces portions restantes sont déjà rangées', 409);
  }
  const recipe = await Recipe.findById(item.recipeId).lean();
  const variant = recipe?.variants[item.variantIndex];
  if (!variant) {
    throw createError('Taille introuvable', 404);
  }
  return move(
    item.recipeId,
    item.variantIndex,
    { sizeName: variant.sizeName, unit: saleConfig(variant).unit },
    p.leftover,
    { reason: 'leftover', by, orderId: order._id, orderRef: orderRef(order) }
  );
}
