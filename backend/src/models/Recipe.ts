import mongoose, { Document, Schema, Types } from 'mongoose';
import { SaleTier, TIER_TYPES, tierProblems } from '../services/saleTiers';
import {
  PACKAGING_RULES,
  PACKAGING_SCOPES,
  PackagingRule,
  PackagingScope,
  packagingProblems,
} from '../services/recipePackaging';

// Ingrédient dans un variant (avec quantité spécifique à cette taille)
export interface IVariantIngredient {
  ingredientId: Types.ObjectId;
  quantity: number;
  unit: string;
}

// Machine dans un variant (avec durée spécifique à cette taille)
export interface IVariantAppliance {
  applianceId: Types.ObjectId;
  duration: number; // en minutes
}

// Un variant = une taille avec ses propres quantités
export interface IRecipeVariant {
  sizeName: string; // "Petit", "Moyen", "Grand", "2 étages", "12 pièces"
  portions: number;
  ingredients: IVariantIngredient[];
  appliances: IVariantAppliance[];
  // Présentation client (catalogue) — jamais de coût ni d'ingrédient côté public
  weightGrams?: number; // poids approximatif
  dimensions?: string; // "Ø 20 cm", "20 × 30 cm"
  saleMode?: string; // ancien libellé libre (conservé pour les anciennes données)
  // VENTE (information commerciale) — distincte de la recette (production) :
  // la recette reste « portions » pour les ingrédients ; ici, ce que le client achète.
  sale?: IVariantSale;
  // Emballages associés (module Emballages) : comptés dans le prix de revient,
  // obligatoires ou proposés en option au client. Voir services/recipePackaging.ts.
  packaging?: IVariantPackaging[];
}

export interface IVariantPackaging {
  packagingId: Types.ObjectId;
  quantity: number;
  rule: PackagingRule;
  lotSize?: number | null; // pour « par lot » : unités par emballage
  appliesTo: PackagingScope; // tous les formats, entier seulement, au détail seulement
  required: boolean; // false : option proposée au client (supplément)
}

export const SALE_UNITS = ['whole', 'portion', 'piece'] as const;
export type SaleUnit = (typeof SALE_UNITS)[number];

export interface IVariantSale {
  unit: SaleUnit; // whole : la taille entière ; portion / piece : au détail
  unitsPerRecipe?: number; // portions ou pièces vendues par fournée (peut différer de « portions »)
  minQuantity?: number; // minimum commandable (en portions / pièces / entiers)
  step?: number; // pas de quantité (ex : par 6)
  allowWhole?: boolean; // au détail : la taille entière reste commandable
  wholeLabel?: string; // ex : « Gâteau entier », « Plateau », « Boîte »
  customQuantity?: boolean; // le client peut taper une quantité (sinon : boutons − / +)
  // Prix dégressifs : paliers de quantité (sur l'unité de vente ci-dessus)
  tiers?: SaleTier[];
}

export interface IRecipe extends Document {
  _id: string;
  name: string;
  description: string;
  images: string[];
  categories: string[];
  isActive: boolean;
  variants: IRecipeVariant[];
  recommendations: string[]; // conseils affichés au client (conservation, idéal pour…)
  slug?: string; // adresse publique : /catalogue/<slug> (stable, créée une fois)
  summary?: string; // description courte (cartes du catalogue, moteurs de recherche)
  leadTimeHours?: number; // délai de préparation à annoncer (sinon : délai général)
  createdAt: Date;
  updatedAt: Date;
}

const variantIngredientSchema = new Schema<IVariantIngredient>(
  {
    ingredientId: {
      type: Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: [true, "ID de l'ingrédient requis"],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantité requise'],
      min: [0, 'La quantité ne peut pas être négative'],
    },
    unit: {
      type: String,
      required: [true, 'Unité requise'],
      enum: ['kg', 'g', 'l', 'ml', 'piece', 'cuillere', 'tasse'],
    },
  },
  { _id: false }
);

const variantApplianceSchema = new Schema<IVariantAppliance>(
  {
    applianceId: {
      type: Schema.Types.ObjectId,
      ref: 'Appliance',
      required: [true, "ID de l'appareil requis"],
    },
    duration: {
      type: Number,
      required: [true, "Durée d'utilisation requise"],
      min: [1, "La durée doit être d'au moins 1 minute"],
    },
  },
  { _id: false }
);

const recipeVariantSchema = new Schema<IRecipeVariant>(
  {
    sizeName: {
      type: String,
      required: [true, 'Nom de la taille requis'],
      trim: true,
    },
    portions: {
      type: Number,
      required: [true, 'Nombre de portions requis'],
      min: [1, 'Au moins 1 portion'],
    },
    ingredients: [variantIngredientSchema],
    appliances: [variantApplianceSchema],
    sale: {
      type: new Schema<IVariantSale>(
        {
          unit: { type: String, enum: SALE_UNITS, default: 'whole' },
          unitsPerRecipe: { type: Number, min: 1, max: 1000 },
          minQuantity: { type: Number, min: 1, max: 1000 },
          step: { type: Number, min: 1, max: 1000 },
          allowWhole: { type: Boolean },
          wholeLabel: { type: String, trim: true, maxlength: 40 },
          customQuantity: { type: Boolean },
          tiers: {
            type: [
              new Schema<SaleTier>(
                {
                  minQuantity: { type: Number, required: true },
                  maxQuantity: { type: Number, default: null },
                  type: { type: String, enum: TIER_TYPES, required: true },
                  value: { type: Number, required: true },
                  enabled: { type: Boolean, default: true },
                },
                { _id: false }
              ),
            ],
            default: undefined,
          },
        },
        { _id: false }
      ),
      default: undefined,
    },
    packaging: {
      type: [
        new Schema<IVariantPackaging>(
          {
            packagingId: { type: Schema.Types.ObjectId, ref: 'Ingredient', required: true },
            quantity: { type: Number, required: true, min: 0, max: 1000 },
            rule: { type: String, enum: PACKAGING_RULES, required: true },
            lotSize: { type: Number, default: null },
            appliesTo: { type: String, enum: PACKAGING_SCOPES, default: 'all' },
            required: { type: Boolean, default: true },
          },
          { _id: false }
        ),
      ],
      default: undefined,
    },
    weightGrams: { type: Number, min: 0, max: 100000 },
    dimensions: { type: String, trim: true, maxlength: 40 },
    saleMode: { type: String, trim: true, maxlength: 40 },
  },
  { _id: false }
);

const recipeSchema = new Schema<IRecipe>(
  {
    name: {
      type: String,
      required: [true, 'Nom de la recette requis'],
      trim: true,
      maxlength: [100, 'Le nom ne peut pas dépasser 100 caractères'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'La description ne peut pas dépasser 1000 caractères'],
    },
    images: [
      {
        type: String,
        trim: true,
      },
    ],
    categories: [
      {
        type: String,
        trim: true,
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    variants: {
      type: [recipeVariantSchema],
      validate: {
        validator: (v: IRecipeVariant[]) => v.length > 0,
        message: 'Au moins une taille (variant) est requise',
      },
    },
    slug: { type: String, trim: true, lowercase: true, maxlength: 120 },
    summary: { type: String, trim: true, maxlength: 200 },
    leadTimeHours: { type: Number, min: 0, max: 24 * 60 },
    recommendations: {
      type: [{ type: String, trim: true, maxlength: 140 }],
      default: [],
      validate: {
        validator: (v: string[]) => v.length <= 8,
        message: '8 recommandations maximum',
      },
    },
  },
  {
    timestamps: true,
  }
);

// Index
recipeSchema.index({ name: 'text', description: 'text' });
recipeSchema.index({ categories: 1 });
recipeSchema.index({ isActive: 1 });
recipeSchema.index({ createdAt: -1 });
recipeSchema.index({ slug: 1 }, { unique: true, sparse: true });

/** Adresse lisible : « Gâteau aux fraises » → « gateau-aux-fraises ». */
export const slugify = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'creation';

/** Slug libre (suffixe -2, -3… si déjà pris). Le slug ne change plus ensuite : liens stables. */
export async function uniqueSlug(name: string, selfId?: unknown): Promise<string> {
  const base = slugify(name);
  for (let i = 1; i < 1000; i++) {
    const candidate = i === 1 ? base : `${base}-${i}`;
    const taken = await mongoose
      .model('Recipe')
      .exists({ slug: candidate, ...(selfId ? { _id: { $ne: selfId } } : {}) });
    if (!taken) {
      return candidate;
    }
  }
  return `${base}-${Date.now()}`;
}

// Paliers de prix : ni chevauchement, ni remise invalide (jamais de prix nul ou négatif)
recipeSchema.pre('validate', function () {
  (this.variants || []).forEach((v, i) => {
    const problems = tierProblems(v.sale?.tiers);
    if (problems.length) {
      this.invalidate(
        `variants.${i}.sale.tiers`,
        `${v.sizeName || `Taille ${i + 1}`} : ${problems[0]}`
      );
    }
    const packProblems = packagingProblems(v.packaging);
    if (packProblems.length) {
      this.invalidate(
        `variants.${i}.packaging`,
        `${v.sizeName || `Taille ${i + 1}`} : ${packProblems[0]}`
      );
    }
  });
});

recipeSchema.pre('save', async function () {
  if (!this.slug) {
    this.slug = await uniqueSlug(this.name, this._id);
  }
});

export const Recipe = mongoose.model<IRecipe>('Recipe', recipeSchema);
