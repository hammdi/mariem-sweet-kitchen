/**
 * Vente au détail de bout en bout : catalogue, devis, commande publique et
 * manuelle, stock (fournées entières), anciennes commandes intactes.
 * Vraies routes HTTP + base MongoDB dédiée (nom finissant par "_test", vidée).
 */
import mongoose from 'mongoose';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const BASE_URI = process.env.MONGODB_TEST_URI || '';
const TEST_URI = BASE_URI.replace(/_test(\?|$)/, '_commercial_test$1');
const enabled = BASE_URI !== '' && new URL(TEST_URI).pathname.endsWith('_commercial_test');
const describeDb = enabled ? describe : describe.skip;

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-de-plus-de-32-caracteres-ok';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const app = require('../app').default;
import { User } from '../models/User';
import { Ingredient } from '../models/Ingredient';
import { Recipe } from '../models/Recipe';
import { Order } from '../models/Order';
import { Settings } from '../models/Settings';
import { Counter } from '../models/Counter';
import { PurchaseNeed } from '../models/PurchaseNeed';
import { IdempotencyRecord } from '../models/IdempotencyRecord';
import { Client } from '../models/Client';
import { idem } from '../tests/http';

const MODELS = [
  User,
  Ingredient,
  Recipe,
  Order,
  Settings,
  Counter,
  PurchaseNeed,
  IdempotencyRecord,
  Client,
];
const clearAll = () =>
  Promise.all(MODELS.map((m) => (m as unknown as mongoose.Model<unknown>).deleteMany({})));

describeDb('vente au détail (intégration)', () => {
  let auth: { Authorization: string };
  const ids: Record<string, string> = {};
  const order = (items: unknown[]) =>
    request(app).post('/api/orders').send({ clientName: 'Sana', clientPhone: '22333444', items });

  beforeAll(async () => {
    await mongoose.connect(TEST_URI);
    await clearAll();
    const admin = await User.create({
      email: 'admin@test.tn',
      password: 'secret123',
      firstName: 'A',
      lastName: 'B',
      phone: '+21612345678',
    });
    auth = { Authorization: `Bearer ${jwt.sign({ userId: admin._id }, process.env.JWT_SECRET!)}` };
    await Settings.insertMany(
      ['stegTariff', 'waterForfaitSmall', 'waterForfaitLarge', 'marginPercent'].map((key) => ({
        key,
        value: 0,
        label: key,
      }))
    );
    // 1 kg à 60,14 DT : la taille coûte exactement 60,14 DT (comme le Cloudy Cake en ligne)
    const base = await Ingredient.create({
      name: 'Base cloudy',
      unit: 'kg',
      pricePerUnit: 60.14,
      stockQuantity: 10,
      category: 'base',
    });
    const flour = await Ingredient.create({
      name: 'Farine',
      unit: 'kg',
      pricePerUnit: 36,
      stockQuantity: 10,
      category: 'base',
    });
    ids.base = base._id.toString();
    ids.cloudy = (
      await Recipe.create({
        name: 'Cloudy Cake',
        variants: [
          {
            sizeName: 'Petit',
            portions: 8,
            ingredients: [{ ingredientId: base._id, quantity: 1000, unit: 'g' }],
            appliances: [],
            sale: {
              unit: 'portion',
              unitsPerRecipe: 8,
              allowWhole: true,
              wholeLabel: 'Gâteau entier',
            },
          },
        ],
      })
    )._id.toString();
    ids.muffins = (
      await Recipe.create({
        name: 'Muffins vanille',
        variants: [
          {
            sizeName: 'Fournée',
            portions: 1,
            ingredients: [{ ingredientId: flour._id, quantity: 1000, unit: 'g' }],
            appliances: [],
            sale: { unit: 'piece', unitsPerRecipe: 24, minQuantity: 6, step: 6, allowWhole: false },
          },
        ],
      })
    )._id.toString();
  });

  afterAll(async () => {
    await clearAll();
    await mongoose.disconnect();
  });

  it('catalogue : prix par portion et prix d’appel', async () => {
    const res = await request(app).get('/api/catalog');
    const cloudy = res.body.data.items.find((i: any) => i.name === 'Cloudy Cake');
    expect(cloudy.slug).toBe('cloudy-cake');
    expect(cloudy.variants[0].price).toBe(60.14);
    expect(cloudy.variants[0].sale).toMatchObject({
      unit: 'portion',
      unitsPerRecipe: 8,
      allowWhole: true,
      wholeLabel: 'Gâteau entier',
    });
    expect(cloudy.variants[0].sale.unitSalePrice).toBeCloseTo(7.5175, 6);
    expect(cloudy.fromPrice.unit).toBe('portion');
    const muffins = res.body.data.items.find((i: any) => i.name === 'Muffins vanille');
    expect(muffins.variants[0].sale.unitSalePrice).toBe(1.5);
    expect(muffins.variants[0].sale).toMatchObject({ minQuantity: 6, step: 6, allowWhole: false });
  });

  it('devis : 3 portions = 22,553 DT, une seule fournée à préparer', async () => {
    const res = await request(app)
      .post('/api/prices/quote')
      .set(auth)
      .send({
        items: [{ recipeId: ids.cloudy, variantIndex: 0, saleUnit: 'portion', saleQuantity: 3 }],
      });
    expect(res.status).toBe(200);
    expect(res.body.data.lines[0]).toMatchObject({
      quantity: 1,
      sale: { unit: 'portion', quantity: 3 },
      productTotal: 22.553,
      lineTotal: 22.553,
    });
    expect(res.body.data.total).toBe(22.553);
    const need = res.body.data.stockNeeds.find((n: any) => n.ingredientId === ids.base);
    expect(need.needed).toBe(1); // 1 kg : un gâteau entier
  });

  it('commande publique : 1, 3 et 8 portions, gâteau entier — même prix que le devis', async () => {
    const cases: [unknown, number][] = [
      [{ saleUnit: 'portion', saleQuantity: 1 }, 7.518],
      [{ saleUnit: 'portion', saleQuantity: 3 }, 22.553],
      [{ saleUnit: 'portion', saleQuantity: 8 }, 60.14],
      [{ saleUnit: 'whole', saleQuantity: 1 }, 60.14],
    ];
    for (const [sale, total] of cases) {
      const res = await order([{ recipeId: ids.cloudy, variantIndex: 0, ...(sale as object) }]);
      expect([sale, res.status, res.body.data?.order?.totalPrice]).toEqual([sale, 201, total]);
    }
    const three = await Order.findOne({ totalPrice: 22.553 });
    expect(three!.items[0].quantity).toBe(1);
    expect(three!.items[0].sale).toMatchObject({ unit: 'portion', quantity: 3, unitsPerRecipe: 8 });
  });

  it('refuse une quantité ou un format non proposés', async () => {
    expect(
      (
        await order([
          { recipeId: ids.muffins, variantIndex: 0, saleUnit: 'piece', saleQuantity: 7 },
        ])
      ).status
    ).toBe(400);
    expect(
      (
        await order([
          { recipeId: ids.muffins, variantIndex: 0, saleUnit: 'whole', saleQuantity: 1 },
        ])
      ).status
    ).toBe(400);
    expect(
      (
        await order([
          { recipeId: ids.cloudy, variantIndex: 0, saleUnit: 'portion', saleQuantity: 0 },
        ])
      ).status
    ).toBe(400);
    const ok = await order([
      { recipeId: ids.muffins, variantIndex: 0, saleUnit: 'piece', saleQuantity: 12 },
    ]);
    expect(ok.body.data.order.totalPrice).toBe(18); // 12 × 1,5
  });

  it('commande manuelle (admin) : mêmes règles', async () => {
    const res = await request(app)
      .post('/api/orders/manual')
      .set(auth)
      .set(idem())
      .send({
        clientName: 'Amira',
        clientPhone: '22111222',
        items: [{ recipeId: ids.cloudy, variantIndex: 0, saleUnit: 'portion', saleQuantity: 3 }],
      });
    expect(res.status).toBe(201);
    expect(res.body.data.order.totalPrice).toBe(22.553);
  });

  it('ancienne commande (sans format de vente) : prix figé, intact après modification', async () => {
    const old = await Order.create({
      clientName: 'Ancien',
      clientPhone: '22999888',
      items: [
        {
          recipeId: ids.cloudy,
          variantIndex: 0,
          quantity: 2,
          calculatedPrice: {
            ingredientsCost: 50,
            electricityCost: 0,
            waterCost: 0,
            margin: 0,
            total: 50,
          },
        },
      ],
    });
    expect(old.totalPrice).toBe(100);
    await Ingredient.updateOne({ _id: ids.base }, { $set: { pricePerUnit: 99 } });
    await request(app).put(`/api/orders/${old._id}`).set(auth).send({ notes: 'rappeler' });
    const after = (await Order.findById(old._id))!;
    expect(after.totalPrice).toBe(100);
    expect(after.items[0].sale).toBeUndefined();
  });
});
