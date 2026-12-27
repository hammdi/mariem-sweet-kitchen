import {
  appliesToUnit,
  packagingCount,
  packagingLineTotal,
  packagingProblems,
  packagingSalePrice,
  shareOrderPackaging,
  PricedPackagingLine,
} from '../services/recipePackaging';

const ctx = (quantity: number, recipeQuantity = 1) => ({ quantity, recipeQuantity });

describe('règles des emballages associés', () => {
  it('par commande : toujours la quantité saisie', () => {
    expect(packagingCount({ quantity: 1, rule: 'per_order' }, ctx(12, 2))).toBe(1);
  });

  it('par unité vendue : quantité × unités', () => {
    expect(packagingCount({ quantity: 1, rule: 'per_unit' }, ctx(3))).toBe(3);
  });

  it('par lot : 6 muffins = 1 boîte de 6, 7 à 12 = 2 boîtes', () => {
    const lot = { quantity: 1, rule: 'per_lot' as const, lotSize: 6 };
    expect(packagingCount(lot, ctx(6))).toBe(1);
    expect(packagingCount(lot, ctx(7))).toBe(2);
    expect(packagingCount(lot, ctx(12))).toBe(2);
  });

  it('par taille préparée : suit le nombre de fournées', () => {
    expect(packagingCount({ quantity: 1, rule: 'per_size' }, ctx(10, 2))).toBe(2);
  });

  it('format concerné : entier seulement, au détail seulement', () => {
    expect(appliesToUnit('whole', 'whole')).toBe(true);
    expect(appliesToUnit('whole', 'portion')).toBe(false);
    expect(appliesToUnit('retail', 'piece')).toBe(true);
    expect(appliesToUnit('retail', 'whole')).toBe(false);
    expect(appliesToUnit(undefined, 'whole')).toBe(true);
  });

  it('prix : coût + marge, total au millime', () => {
    expect(packagingSalePrice(1.2, 97)).toBeCloseTo(2.364, 12);
    expect(packagingLineTotal(2, packagingSalePrice(1.2, 97))).toBe(4.728);
    expect(packagingSalePrice(1.2, 0)).toBe(1.2);
  });

  it('configuration invalide refusée', () => {
    expect(
      packagingProblems([{ packagingId: 'a', quantity: 0, rule: 'per_unit', required: true }])
    ).not.toEqual([]);
    expect(
      packagingProblems([{ packagingId: 'a', quantity: 1, rule: 'per_lot', required: true }])
    ).not.toEqual([]);
    expect(
      packagingProblems([
        { packagingId: 'a', quantity: 1, rule: 'per_unit', appliesTo: 'whole', required: true },
        { packagingId: 'a', quantity: 1, rule: 'per_unit', appliesTo: 'retail', required: true },
      ])
    ).toEqual([]);
    expect(
      packagingProblems([
        { packagingId: 'a', quantity: 1, rule: 'per_unit', required: true },
        { packagingId: 'a', quantity: 1, rule: 'per_order', appliesTo: 'retail', required: true },
      ])
    ).not.toEqual([]);
  });

  it('« par commande » partagé entre produits : compté une fois (la plus grande quantité)', () => {
    const bag = (quantity: number): PricedPackagingLine => ({
      packagingId: 'sac',
      name: 'Sac',
      rule: 'per_order',
      lotSize: null,
      required: true,
      quantity,
      unitCost: 0.4,
      marginPercent: 97,
      unitPrice: 0.788,
      total: packagingLineTotal(quantity, 0.788),
    });
    const [a, b, c] = shareOrderPackaging([[bag(1)], [bag(1)], [bag(2)]]);
    expect(a[0]).toMatchObject({ quantity: 1, total: 0.788 });
    expect(b[0]).toMatchObject({ quantity: 0, total: 0, sharedWithItem: 0 });
    expect(c[0]).toMatchObject({ quantity: 1, total: 0.788, sharedWithItem: null });
  });
});
