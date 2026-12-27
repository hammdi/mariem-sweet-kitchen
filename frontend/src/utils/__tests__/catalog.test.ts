import { describe, expect, it } from 'vitest';
import {
  CatalogItem,
  CatalogVariant,
  clampQuantity,
  formatPrice,
  formatTotal,
  formatWeight,
  fromPackagingText,
  fromPriceText,
  optionPrice,
  packagingForQuantity,
  perUnitPackaging,
  PublicPackaging,
  leadTimeText,
  priceForQuantity,
  priceWithUnit,
  saleFormats,
  tierRangeText,
  variantFacts,
  whatsappUrl,
} from '../../components/catalog/catalog';

const variant = (
  price: number | null,
  sale: Partial<CatalogVariant['sale']> = {},
  extra = {}
): CatalogVariant => ({
  sizeName: 'Petit',
  portions: 8,
  weightGrams: null,
  dimensions: '',
  saleMode: '',
  price,
  sale: {
    unit: 'whole',
    unitsPerRecipe: 1,
    minQuantity: 1,
    step: 1,
    allowWhole: true,
    wholeLabel: '',
    customQuantity: false,
    unitSalePrice: price,
    tiers: [],
    ...sale,
  },
  ...extra,
});
const item = (
  variants: CatalogVariant[],
  fromPrice: CatalogItem['fromPrice'] = null
): CatalogItem => ({
  _id: '1',
  slug: 'cloudy-cake',
  name: 'Cloudy Cake',
  summary: '',
  description: '',
  images: [],
  categories: [],
  recommendations: [],
  leadTimeHours: null,
  variants,
  fromPrice,
});

// Cloudy Cake réel : 8 portions, 60,14 DT, vendu à la portion ou entier
const cloudy = item(
  [
    variant(60.14, {
      unit: 'portion',
      unitsPerRecipe: 8,
      wholeLabel: 'Gâteau entier',
      unitSalePrice: 60.14 / 8,
    }),
  ],
  { price: 60.14 / 8, unit: 'portion' }
);

describe('catalogue client : prix de vente', () => {
  it('Cloudy Cake : 7.52 DT / portion, et le gâteau entier à 60.14 DT', () => {
    const [portion, whole] = saleFormats(cloudy);
    expect(portion).toMatchObject({ unit: 'portion', title: 'À la portion' });
    expect(priceWithUnit(portion.unitPrice!, portion.unit)).toBe('7.52 DT / portion');
    expect(whole).toMatchObject({ unit: 'whole', title: 'Gâteau entier', unitPrice: 60.14 });
    expect(fromPriceText(cloudy)).toBe('À partir de 7.52 DT / portion');
  });

  it('totaux : 1 → 7.52, 3 → 22.55 (jamais 3 × 7.52), 8 → 60.14 — mêmes valeurs que le serveur', () => {
    const portion = saleFormats(cloudy)[0];
    expect(formatTotal(portion, 1)).toBe(7.518);
    expect(formatTotal(portion, 3)).toBe(22.553);
    expect(formatPrice(formatTotal(portion, 3)!)).toBe('22.55 DT');
    expect(formatTotal(portion, 8)).toBe(60.14);
  });

  it('muffins à la pièce : minimum 6, par 6, pas d’entier', () => {
    const muffins = item([
      variant(36, {
        unit: 'piece',
        unitsPerRecipe: 24,
        minQuantity: 6,
        step: 6,
        allowWhole: false,
        unitSalePrice: 1.5,
      }),
    ]);
    const formats = saleFormats(muffins);
    expect(formats).toHaveLength(1);
    expect(priceWithUnit(formats[0].unitPrice!, 'piece')).toBe('1.50 DT / pièce');
    expect(clampQuantity(formats[0], 4)).toBe(6);
    expect(clampQuantity(formats[0], 13)).toBe(12);
    expect(clampQuantity(formats[0], 16)).toBe(18);
    // plafond du serveur (1000) ramené sur le pas : jamais une quantité refusée
    expect(clampQuantity(formats[0], 5000)).toBe(996);
    expect(clampQuantity({ minQuantity: 1, step: 1 }, 5000)).toBe(1000);
  });

  it('vente entière par défaut ; prix masqué = « sur demande »', () => {
    const plain = item([variant(25)]);
    expect(saleFormats(plain).map((f) => f.unit)).toEqual(['whole']);
    expect(fromPriceText(item([variant(null)]))).toBeNull();
  });

  it('textes : poids, délai, infos de taille', () => {
    expect(formatWeight(1250)).toBe('1,25 kg');
    expect(leadTimeText(48)).toBe('À commander 2 jours à l’avance');
    expect(leadTimeText(36)).toBe('À commander 36 h à l’avance');
    expect(variantFacts(variant(10, {}, { weightGrams: 900, dimensions: 'Ø 20 cm' }))).toEqual([
      '8 portions',
      '≈ 900 g',
      'Ø 20 cm',
    ]);
  });

  it('WhatsApp seulement avec un vrai numéro configuré', () => {
    expect(whatsappUrl('')).toBeNull();
    expect(whatsappUrl('+216 22 123 456', 'Bonjour')).toBe(
      'https://wa.me/21622123456?text=Bonjour'
    );
  });
});

describe('prix dégressifs (affichage client)', () => {
  const tiers = [
    { minQuantity: 5, maxQuantity: 9, unitSalePrice: 7.5175 * 0.9, percentOff: 10 },
    { minQuantity: 10, maxQuantity: null, unitSalePrice: 6, percentOff: 20.2 },
  ];
  const cloudy = item([
    variant(60.14, {
      unit: 'portion',
      unitsPerRecipe: 8,
      unitSalePrice: 7.5175,
      allowWhole: true,
      tiers,
    }),
  ]);
  const [portion, whole] = saleFormats(cloudy);

  it('le format « entier » proposé en plus n’a pas de palier', () => {
    expect(portion.tiers).toHaveLength(2);
    expect(whole.tiers).toEqual([]);
  });

  it('même calcul que le serveur aux limites des paliers', () => {
    const t = (q: number) => priceForQuantity(portion, q)!;
    expect(t(4)).toMatchObject({ tier: null, total: 30.07, savings: 0 });
    expect(t(5).tier?.minQuantity).toBe(5);
    expect(t(5).total).toBeCloseTo(33.829, 3);
    expect(t(9).tier?.minQuantity).toBe(5);
    expect(t(10)).toMatchObject({ total: 60, normalTotal: 75.175 });
    expect(t(10).savings).toBeCloseTo(15.175, 3);
    expect(t(12).total).toBe(72);
  });

  it('libellés des tranches', () => {
    expect(tierRangeText(tiers[0], 'portion')).toBe('5 à 9 portions');
    expect(tierRangeText(tiers[1], 'portion')).toBe('10 portions et plus');
    expect(tierRangeText({ minQuantity: 2, maxQuantity: null }, 'whole')).toBe('2 entiers et plus');
  });
});

describe('arrondi d’affichage', () => {
  it('moitié vers le haut, malgré l’écriture binaire', () => {
    expect(formatPrice(75.175)).toBe('75.18 DT');
    expect(formatPrice(15.175)).toBe('15.18 DT');
    expect(formatPrice(7.5175)).toBe('7.52 DT');
    expect(formatPrice(22.553)).toBe('22.55 DT');
  });
});

describe('emballages associés (même calcul que le serveur)', () => {
  // prix client = coût × (1 + 97 %), comme recipePackaging.packagingSalePrice
  const sale = (cost: number) => cost * (1 + 97 / 100);
  const pack = (p: Partial<PublicPackaging>): PublicPackaging => ({
    id: 'x',
    name: 'Boîte',
    rule: 'per_unit',
    quantity: 1,
    lotSize: null,
    appliesTo: 'all',
    required: true,
    unitSalePrice: sale(2),
    ...p,
  });
  const muffins = variant(47.28, {
    unit: 'piece',
    unitsPerRecipe: 24,
    minQuantity: 6,
    step: 6,
    allowWhole: false,
    unitSalePrice: 1.97,
  });
  muffins.packaging = [
    pack({ id: 'box6', name: 'Boîte de 6', rule: 'per_lot', lotSize: 6, unitSalePrice: sale(1.2) }),
    pack({ id: 'bag', name: 'Sac kraft', rule: 'per_order', unitSalePrice: sale(0.4) }),
    pack({
      id: 'ribbon',
      name: 'Ruban',
      rule: 'per_order',
      required: false,
      unitSalePrice: sale(0.3),
    }),
  ];

  it('6 muffins : 1 boîte de 6 + 1 sac = 3.152 DT ; 12 muffins : 2 boîtes', () => {
    const [f] = saleFormats(item([muffins]));
    expect(packagingForQuantity(f, 6).total).toBe(3.152);
    const twelve = packagingForQuantity(f, 12);
    expect(twelve.lines.find((l) => l.id === 'box6')?.count).toBe(2);
    expect(twelve.total).toBe(5.516);
  });

  it('option : comptée seulement si elle est choisie', () => {
    const [f] = saleFormats(item([muffins]));
    expect(packagingForQuantity(f, 6).lines.map((l) => l.id)).not.toContain('ribbon');
    expect(packagingForQuantity(f, 6, ['ribbon']).total).toBe(3.743);
    expect(optionPrice(f, f.packaging[2], 6)).toBe(0.591);
  });

  it('emballage par unité : compris dans le prix unitaire affiché', () => {
    const cake = variant(1.97, {}, { packaging: [pack({})] });
    const [f] = saleFormats(item([cake]));
    expect(perUnitPackaging(f)).toBeCloseTo(3.94, 9);
    expect(packagingForQuantity(f, 2).total).toBe(7.88);
  });

  it('format concerné : un emballage « entier seulement » ne compte pas à la portion', () => {
    const cloudy = variant(
      60.14,
      { unit: 'portion', unitsPerRecipe: 8, unitSalePrice: 7.5175 },
      {
        packaging: [
          pack({ id: 'cakebox', appliesTo: 'whole' }),
          pack({ id: 'case', appliesTo: 'retail', unitSalePrice: sale(0.1) }),
        ],
      }
    );
    const [portion, whole] = saleFormats(item([cloudy]));
    expect(portion.packaging.map((p) => p.id)).toEqual(['case']);
    expect(whole.packaging.map((p) => p.id)).toEqual(['cakebox']);
    expect(packagingForQuantity(portion, 3).total).toBe(0.591);
  });

  it('carte : emballage obligatoire hors prix unitaire affiché à part', () => {
    expect(
      fromPackagingText(item([muffins], { price: 1.97, unit: 'piece', packagingExtra: 3.152 }))
    ).toBe('+ 3.15 DT d’emballage');
    expect(
      fromPackagingText(item([muffins], { price: 1.97, unit: 'piece', packagingExtra: 0 }))
    ).toBe(null);
  });
});
