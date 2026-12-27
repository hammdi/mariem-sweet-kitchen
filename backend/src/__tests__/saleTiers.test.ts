import { effectiveTiers, tierForQuantity, tierProblems } from '../services/saleTiers';
import { priceQuantity, productionPlan } from '../services/commercialPricing';
import { itemProductTotal } from '../models/Order';

const NORMAL = 60.14 / 8; // 7,5175 DT la portion
const TIERS = [
  { minQuantity: 5, maxQuantity: 9, type: 'percent' as const, value: 10 },
  { minQuantity: 10, maxQuantity: null, type: 'unitPrice' as const, value: 6 },
];

describe('paliers de prix', () => {
  const eff = effectiveTiers(TIERS, NORMAL);

  it('choisit le bon palier aux limites', () => {
    expect([1, 4, 5, 9, 10, 25].map((q) => tierForQuantity(eff, q)?.minQuantity ?? null)).toEqual([
      null,
      null,
      5,
      5,
      10,
      10,
    ]);
  });

  it('totaux arrondis au millime, prix unitaire précis', () => {
    expect(priceQuantity(NORMAL, 3, eff)).toMatchObject({
      productTotal: 22.553,
      savings: 0,
      tier: null,
    });
    const five = priceQuantity(NORMAL, 5, eff);
    expect(five.unitPrice).toBeCloseTo(6.76575, 9);
    expect(five.productTotal).toBeCloseTo(33.829, 3);
    expect(priceQuantity(NORMAL, 10, eff).productTotal).toBe(60);
    expect(priceQuantity(NORMAL, 12, eff).productTotal).toBe(72);
  });

  it('un prix fixé supérieur ou égal au prix normal n’est pas une remise (ignoré)', () => {
    expect(effectiveTiers([{ minQuantity: 5, type: 'unitPrice', value: 8 }], NORMAL)).toEqual([]);
    expect(
      effectiveTiers([{ minQuantity: 5, type: 'percent', value: 10, enabled: false }], NORMAL)
    ).toEqual([]);
  });

  it('jamais de prix nul ou négatif', () => {
    expect(tierProblems([{ minQuantity: 5, type: 'percent', value: 100 }])).not.toEqual([]);
    expect(tierProblems([{ minQuantity: 5, type: 'unitPrice', value: -1 }])).not.toEqual([]);
    expect(tierProblems(TIERS)).toEqual([]);
  });

  it('article de commande : même total que le devis (facteur figé)', () => {
    for (const q of [5, 9, 10, 12]) {
      const p = priceQuantity(NORMAL, q, eff);
      const item = {
        quantity: Math.ceil(q / 8),
        calculatedPrice: { total: 60.14 },
        sale: {
          unit: 'portion',
          quantity: q,
          unitsPerRecipe: 8,
          discount: { factor: p.tier!.factor },
        },
      };
      expect([q, itemProductTotal(item)]).toEqual([q, p.productTotal]);
    }
  });
});

describe('plan de production', () => {
  it('portions prêtes, fournées, portions restantes', () => {
    expect(productionPlan(10, 8, 3)).toEqual({
      ordered: 10,
      fromStock: 3,
      toProduce: 7,
      batches: 1,
      unitsPerBatch: 8,
      leftover: 1,
    });
    expect(productionPlan(10, 8, 0)).toMatchObject({ batches: 2, leftover: 6 });
    expect(productionPlan(16, 8, 0)).toMatchObject({ batches: 2, leftover: 0 });
    expect(productionPlan(3, 8, 5)).toMatchObject({
      fromStock: 3,
      toProduce: 0,
      batches: 0,
      leftover: 0,
    });
    expect(productionPlan(1, 8, 0)).toMatchObject({ batches: 1, leftover: 7 });
  });
});
