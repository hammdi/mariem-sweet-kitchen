import { describe, expect, it } from 'vitest';
import {
  CatalogItem,
  PublicPackaging,
  formatPrice,
  packagingForQuantity,
  perUnitPackaging,
  priceForQuantity,
  roundMoney,
  saleFormats,
} from '../../components/catalog/catalog';
import { packagingAsPublic } from '../../components/admin/VariantPackagingEditor';

/*
 * Non-régression (exemple de Rahma, marge 97 %) :
 * Cloudy Cake 60,14 DT / 8 portions = 7,5175 DT ; emballage 0,500 DT par portion → 0,985 DT
 * → 8,5025 DT la portion (affiché 8,50) ; 8 portions = 68,02 DT.
 * Même calcul que la fiche produit, l'aperçu de la fiche recette et le serveur.
 */
const MARGIN = 97;
const option = (id: string, name: string, pricePerUnit: number) => ({
  _id: id,
  name,
  pricePerUnit,
  unit: 'piece',
  packagingType: 'box',
});
const OPTIONS = [
  option('ind', 'Boîte individuelle', 0.5),
  option('ribbon', 'Ruban', 0.3),
  option('box4', 'Boîte de 4', 1),
];
const draft = (packagingId: string, extra: Record<string, unknown> = {}) => ({
  packagingId,
  quantity: 1 as number | '',
  rule: 'per_unit' as const,
  lotSize: '' as number | '',
  appliesTo: 'all' as const,
  required: true,
  ...extra,
});

const cloudy = (
  packaging: PublicPackaging[],
  tiers: CatalogItem['variants'][0]['sale']['tiers'] = []
) =>
  ({
    _id: '1',
    slug: 'cloudy-cake',
    name: 'Cloudy Cake',
    summary: '',
    description: '',
    images: [],
    categories: [],
    recommendations: [],
    leadTimeHours: null,
    fromPrice: null,
    variants: [
      {
        sizeName: 'Petit',
        portions: 8,
        weightGrams: null,
        dimensions: '',
        saleMode: '',
        price: 60.14,
        packaging,
        sale: {
          unit: 'portion',
          unitsPerRecipe: 8,
          minQuantity: 1,
          step: 1,
          allowWhole: true,
          wholeLabel: 'Gâteau entier',
          customQuantity: true,
          unitSalePrice: 60.14 / 8,
          tiers,
        },
      },
    ],
  }) as CatalogItem;

/** Total de la fiche produit : produit (paliers) + emballages, comme RecipeDetailPage. */
const total = (item: CatalogItem, format: number, q: number, selected: string[] = []) => {
  const f = saleFormats(item)[format];
  const qp = priceForQuantity(f, q);
  if (!qp) throw new Error('prix masqué');
  return roundMoney(qp.total + packagingForQuantity(f, q, selected).total);
};

describe('emballage d’une recette vendue à la portion', () => {
  const individual = packagingAsPublic([draft('ind')], OPTIONS, MARGIN);

  it('prix client de l’emballage : 0,500 × 1,97 = 0,985 DT', () => {
    expect(individual[0].unitSalePrice).toBeCloseTo(0.985, 9);
  });

  it('prix par portion : 7,5175 + 0,985 = 8,5025, affiché 8,50 DT', () => {
    const f = saleFormats(cloudy(individual))[0];
    const unit = (f.unitPrice as number) + perUnitPackaging(f);
    expect(unit).toBeCloseTo(8.5025, 9);
    expect(formatPrice(unit)).toBe('8.50 DT');
  });

  it.each([
    [1, 8.503],
    [3, 25.508],
    [8, 68.02],
    [10, 85.025],
  ])('%i portion(s) = %d DT (comme le serveur)', (q, expected) => {
    expect(total(cloudy(individual), 0, q)).toBe(expected);
  });

  it('gâteau entier : une boîte par gâteau, 60,14 + 0,985', () => {
    expect(total(cloudy(individual), 1, 1)).toBe(61.125);
  });

  it('« Format entier seulement » : les portions restent à 7,5175 DT', () => {
    const wholeOnly = packagingAsPublic([draft('ind', { appliesTo: 'whole' })], OPTIONS, MARGIN);
    expect(total(cloudy(wholeOnly), 0, 8)).toBe(60.14);
    expect(total(cloudy(wholeOnly), 1, 1)).toBe(61.125);
  });

  it('par commande / par lot : jamais multiplié par chaque portion', () => {
    const p = packagingAsPublic(
      [draft('ribbon', { rule: 'per_order' }), draft('box4', { rule: 'per_lot', lotSize: 4 })],
      OPTIONS,
      MARGIN
    );
    expect(total(cloudy(p), 0, 1)).toBe(10.079);
    expect(total(cloudy(p), 0, 5)).toBe(42.119);
    expect(total(cloudy(p), 0, 8)).toBe(64.671);
  });

  it('option : comptée seulement si le client la choisit', () => {
    const p = packagingAsPublic(
      [draft('ind'), draft('ribbon', { required: false })],
      OPTIONS,
      MARGIN
    );
    expect(perUnitPackaging(saleFormats(cloudy(p))[0])).toBeCloseTo(0.985, 9);
    expect(total(cloudy(p), 0, 3)).toBe(25.508);
    expect(total(cloudy(p), 0, 3, ['ribbon'])).toBe(27.281);
  });

  it('paliers : la remise ne touche pas l’emballage', () => {
    const tiers = [
      { minQuantity: 5, maxQuantity: 9, unitSalePrice: (60.14 / 8) * 0.9, percentOff: 10 },
      { minQuantity: 10, maxQuantity: null, unitSalePrice: 6, percentOff: 20.2 },
    ];
    const item = cloudy(individual, tiers);
    expect(total(item, 0, 4)).toBe(34.01);
    expect(total(item, 0, 5)).toBe(38.754);
    expect(total(item, 0, 10)).toBe(69.85);
  });

  it('brouillon incomplet ou marge inconnue : rien d’inventé', () => {
    expect(packagingAsPublic([draft('')], OPTIONS, MARGIN)).toEqual([]);
    expect(packagingAsPublic([draft('ind', { quantity: '' })], OPTIONS, MARGIN)).toEqual([]);
    expect(packagingAsPublic([draft('ind')], OPTIONS, null)[0].unitSalePrice).toBeNull();
  });
});
