import mongoose, { Document, Schema, Types } from 'mongoose';

/**
 * STOCK DE PRODUITS FINIS : portions (ou pièces / entiers) déjà prêtes d'une taille.
 * Ex. : il reste 3 portions de Cloudy Cake d'une fournée précédente.
 *
 * Rien n'y entre tout seul : Rahma compte ce qui reste, ou range les portions
 * restantes d'une commande. Une commande y prend des portions au lancement de
 * sa préparation (une seule fois).
 *
 * Clé : recette + index de la taille, vérifiée avec le nom de la taille (si les
 * tailles sont réorganisées, l'ancien stock n'est plus utilisé : il faut recompter).
 */

export type FinishedStockReason = 'count' | 'order' | 'leftover' | 'rollback';

export interface IFinishedStockEntry {
  at: Date;
  delta: number;
  units: number; // après le mouvement
  reason: FinishedStockReason;
  orderId?: Types.ObjectId | null;
  orderRef?: string;
  by: string;
  note?: string;
}

export interface IFinishedStock extends Document {
  recipeId: Types.ObjectId;
  variantIndex: number;
  sizeName: string;
  unit: 'whole' | 'portion' | 'piece';
  units: number;
  history: IFinishedStockEntry[];
  updatedAt: Date;
  createdAt: Date;
}

export const FINISHED_HISTORY_MAX = 30;

const finishedStockSchema = new Schema<IFinishedStock>(
  {
    recipeId: { type: Schema.Types.ObjectId, ref: 'Recipe', required: true },
    variantIndex: { type: Number, required: true, min: 0 },
    sizeName: { type: String, required: true, trim: true },
    unit: { type: String, enum: ['whole', 'portion', 'piece'], required: true },
    units: { type: Number, required: true, min: 0, default: 0 },
    history: {
      type: [
        {
          at: { type: Date, required: true },
          delta: { type: Number, required: true },
          units: { type: Number, required: true },
          reason: {
            type: String,
            enum: ['count', 'order', 'leftover', 'rollback'],
            required: true,
          },
          orderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
          orderRef: { type: String, default: '' },
          by: { type: String, default: '' },
          note: { type: String, default: '', maxlength: 200 },
          _id: false,
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

finishedStockSchema.index({ recipeId: 1, variantIndex: 1 }, { unique: true });

export const FinishedStock = mongoose.model<IFinishedStock>('FinishedStock', finishedStockSchema);
