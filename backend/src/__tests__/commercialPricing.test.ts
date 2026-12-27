/**
 * Prix de vente au détail (portion / pièce) calculé depuis le prix d'une taille.
 * Exemple réel : Cloudy Cake, 8 portions, 60,14 DT la taille.
 */
import { resolveSale, saleConfig, unitPrice } from '../services/commercialPricing';
import { itemProductTotal } from '../models/Order';

const cloudy = {
  portions: 8,
  sale: {
    unit: 'portion' as const,
    unitsPerRecipe: 8,
    allowWhole: true,
    wholeLabel: 'Gâteau entier',
  },
};

describe('prix de vente au détail', () => {
  it('Cloudy Cake : 60,14 ÷ 8 = 7,5175 DT la portion (affiché 7,52)', () => {
    const price = unitPrice(60.14, saleConfig(cloudy));
    expect(price).toBeCloseTo(7.5175, 10);
    expect(price.toFixed(2)).toBe('7.52');
  });

  it('1 portion, 3 portions, 8 portions, entier : prix précis, total au millime', () => {
    const one = resolveSale(cloudy, 60.14, { saleUnit: 'portion', saleQuantity: 1 });
    expect(one.productTotal).toBe(7.518); // 7,5175 → arrondi au millime
    expect(one.recipeQuantity).toBe(1); // on prépare un gâteau entier
    const three = resolveSale(cloudy, 60.14, { saleUnit: 'portion', saleQuantity: 3 });
    expect(three.productTotal).toBe(22.553); // 3 × 7,5175 = 22,5525 (jamais 3 × 7,52 = 22,56)
    expect(three.productTotal.toFixed(2)).toBe('22.55');
    expect(three.sale).toEqual({ unit: 'portion', quantity: 3, unitsPerRecipe: 8 });
    const eight = resolveSale(cloudy, 60.14, { saleUnit: 'portion', saleQuantity: 8 });
    expect(eight.productTotal).toBe(60.14);
    expect(eight.recipeQuantity).toBe(1);
    const nine = resolveSale(cloudy, 60.14, { saleUnit: 'portion', saleQuantity: 9 });
    expect(nine.recipeQuantity).toBe(2);
    const whole = resolveSale(cloudy, 60.14, { saleUnit: 'whole', saleQuantity: 1 });
    expect(whole).toMatchObject({
      productTotal: 60.14,
      recipeQuantity: 1,
      sale: { unit: 'whole' },
    });
  });

  it('muffins à la pièce : 24 pièces par fournée, minimum 6, par 6', () => {
    const muffins = {
      portions: 1, // donnée de recette qui ne correspond pas à la vente : la vente a son propre nombre
      sale: {
        unit: 'piece' as const,
        unitsPerRecipe: 24,
        minQuantity: 6,
        step: 6,
        allowWhole: false,
      },
    };
    const r = resolveSale(muffins, 36, { saleUnit: 'piece', saleQuantity: 12 });
    expect(r.unitPrice).toBe(1.5);
    expect(r.productTotal).toBe(18);
    expect(() => resolveSale(muffins, 36, { saleUnit: 'piece', saleQuantity: 4 })).toThrow(
      /au moins 6/
    );
    expect(() => resolveSale(muffins, 36, { saleUnit: 'piece', saleQuantity: 7 })).toThrow(/par 6/);
    expect(() => resolveSale(muffins, 36, { saleUnit: 'whole', saleQuantity: 1 })).toThrow(
      /format/
    );
  });

  it('baklawa : à la pièce ou plateau entier', () => {
    const baklawa = {
      portions: 20,
      sale: { unit: 'piece' as const, allowWhole: true, wholeLabel: 'Plateau' },
    };
    const cfg = saleConfig(baklawa);
    expect(cfg.unitsPerRecipe).toBe(20); // par défaut : les portions de la recette
    expect(resolveSale(baklawa, 30, { saleUnit: 'piece', saleQuantity: 5 }).productTotal).toBe(7.5);
    expect(resolveSale(baklawa, 30, { saleUnit: 'whole', saleQuantity: 2 }).productTotal).toBe(60);
  });

  it('sans réglage de vente : comme avant (taille entière, ancien format { quantity })', () => {
    const plain = { portions: 6 };
    expect(saleConfig(plain).unit).toBe('whole');
    expect(resolveSale(plain, 25, { quantity: 2 })).toMatchObject({
      productTotal: 50,
      recipeQuantity: 2,
      sale: { unit: 'whole', quantity: 2 },
    });
    expect(() => resolveSale(plain, 25, { saleUnit: 'portion', saleQuantity: 2 })).toThrow(
      /format/
    );
    expect(() => resolveSale(plain, 25, { quantity: 0 })).toThrow(/Quantité/);
  });

  it('total d’un article de commande : ancien (entier) inchangé, détail = prix ÷ portions × achetées', () => {
    expect(itemProductTotal({ calculatedPrice: { total: 50 }, quantity: 2 })).toBe(100);
    expect(
      itemProductTotal({
        calculatedPrice: { total: 60.14 },
        quantity: 1,
        sale: { unit: 'portion', quantity: 3, unitsPerRecipe: 8 },
      })
    ).toBe(22.553);
  });
});
