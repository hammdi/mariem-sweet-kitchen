/**
 * Non-régression : emballage associé à une recette VENDUE À LA PORTION.
 *
 * Exemple de Rahma (marge 97 %) :
 *   Cloudy Cake 60,14 DT pour 8 portions → 7,5175 DT la portion
 *   emballage obligatoire 0,500 DT « par unité vendue » → 0,985 DT pour le client
 *   → 8,5025 DT la portion (affiché 8,50 DT) ; 8 portions = 68,02 DT
 *
 * Même total dans le catalogue, le devis, la commande publique et la commande manuelle.
 * Vraies routes HTTP + base dédiée (« _test », supprimée).
 */
import mongoose from 'mongoose';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const BASE_URI = process.env.MONGODB_TEST_URI || '';
const TEST_URI = BASE_URI.replace(/_test(\?|$)/, '_packportion_test$1');
const enabled = BASE_URI !== '' && new URL(TEST_URI).pathname.endsWith('_packportion_test');
const describeDb = enabled ? describe : describe.skip;

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-de-plus-de-32-caracteres-ok';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const app = require('../app').default;
import { User } from '../models/User';
import { Ingredient } from '../models/Ingredient';
import { Recipe } from '../models/Recipe';
import { Order } from '../models/Order';
import { Settings } from '../models/Settings';
import { idem } from '../tests/http';

const TIERS = [
  { minQuantity: 5, maxQuantity: 9, type: 'percent', value: 10, enabled: true },
  { minQuantity: 10, maxQuantity: null, type: 'unitPrice', value: 6, enabled: true },
];

describeDb('emballage d’une recette vendue à la portion (non-régression)', () => {
  let auth: { Authorization: string };
  const ids: Record<string, string> = {};

  const portions = (saleQuantity: number, packagingOptions?: string[]) => ({
    recipeId: ids.cloudy,
    variantIndex: 0,
    saleUnit: 'portion',
    saleQuantity,
    ...(packagingOptions ? { packagingOptions } : {}),
  });
  const wholeCake = { recipeId: ids.cloudy, variantIndex: 0, quantity: 1 };
  const quote = (items: unknown[]) =>
    request(app).post('/api/prices/quote').set(auth).send({ items });
  const publicOrder = (items: unknown[], extra: Record<string, unknown> = {}) =>
    request(app)
      .post('/api/orders')
      .send({ clientName: 'Sana', clientPhone: '22333444', items, ...extra });
  const manualOrder = (items: unknown[]) =>
    request(app)
      .post('/api/orders/manual')
      .set(auth)
      .set(idem())
      .send({ clientName: 'Amira', clientPhone: '22111222', items });
  const catalogItem = async () => {
    const res = await request(app).get('/api/catalog');
    return res.body.data.items.find((i: { name: string }) => i.name === 'Cloudy Cake');
  };
  const pack = (name: string, pricePerUnit: number) =>
    Ingredient.create({
      name,
      kind: 'packaging',
      packagingType: 'box',
      unit: 'piece',
      pricePerUnit,
      stockQuantity: 500,
      category: 'other',
    });
  const setPackaging = (packaging: unknown[], tiers: unknown[] = []) =>
    Recipe.updateOne(
      { _id: ids.cloudy },
      { $set: { 'variants.0.packaging': packaging, 'variants.0.sale.tiers': tiers } }
    );
  /** Le même total partout : devis (calculateur), commande publique, commande manuelle. */
  const totalsEverywhere = async (items: unknown[]) => {
    const q = await quote(items);
    const pub = await publicOrder(items);
    const man = await manualOrder(items);
    expect([q.status, pub.status, man.status]).toEqual([200, 201, 201]);
    return [q.body.data.total, pub.body.data.order.totalPrice, man.body.data.order.totalPrice];
  };

  beforeAll(async () => {
    await mongoose.connect(TEST_URI);
    await mongoose.connection.dropDatabase();
    const admin = await User.create({
      email: 'admin@test.tn',
      password: 'secret123',
      firstName: 'A',
      lastName: 'B',
      phone: '+21612345678',
    });
    auth = {
      Authorization: `Bearer ${jwt.sign({ userId: admin._id }, process.env.JWT_SECRET || '')}`,
    };
    await Settings.insertMany([
      ...['stegTariff', 'waterForfaitSmall', 'waterForfaitLarge'].map((key) => ({
        key,
        value: 0,
        label: key,
      })),
      { key: 'marginPercent', value: 97, label: 'Marge' },
    ]);
    // coût 30,528 DT + 97 % = 60,14 DT, comme le Cloudy Cake en ligne
    const base = await Ingredient.create({
      name: 'Base cloudy',
      unit: 'kg',
      pricePerUnit: 30.528,
      stockQuantity: 100,
      category: 'base',
    });
    ids.individual = (await pack('Boîte individuelle', 0.5))._id.toString();
    ids.ribbon = (await pack('Ruban', 0.3))._id.toString();
    ids.box4 = (await pack('Boîte de 4', 1))._id.toString();
    ids.cloudy = (
      await Recipe.create({
        name: 'Cloudy Cake',
        variants: [
          {
            sizeName: 'Petit',
            portions: 8,
            ingredients: [{ ingredientId: base._id, quantity: 1000, unit: 'g' }],
            appliances: [],
            sale: { unit: 'portion', unitsPerRecipe: 8, allowWhole: true },
          },
        ],
      })
    )._id.toString();
    wholeCake.recipeId = ids.cloudy;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('sans emballage : 7,5175 DT la portion, 60,14 DT les 8 (référence)', async () => {
    const item = await catalogItem();
    expect(item.variants[0].price).toBeCloseTo(60.14, 9);
    expect(item.fromPrice.price).toBeCloseTo(7.5175, 9);
    expect(await totalsEverywhere([portions(8)])).toEqual([60.14, 60.14, 60.14]);
  });

  describe('emballage obligatoire 0,500 DT par unité vendue, tous les formats', () => {
    beforeAll(() =>
      setPackaging([
        { packagingId: ids.individual, quantity: 1, rule: 'per_unit', appliesTo: 'all' },
      ])
    );

    it('catalogue : 0,985 DT l’emballage, 8,5025 DT la portion (affiché 8,50)', async () => {
      const item = await catalogItem();
      expect(item.variants[0].packaging[0].unitSalePrice).toBeCloseTo(0.985, 9);
      expect(item.fromPrice.price).toBeCloseTo(8.5025, 9);
      expect(item.fromPrice.packagingExtra).toBe(0);
      expect(item.fromPrice.price.toFixed(2)).toBe('8.50');
    });

    it.each([
      // quantité, total (produit arrondi au millime + emballages)
      [1, 8.503], // 7,518 + 0,985
      [2, 17.005], // 15,035 + 1,97
      [3, 25.508], // 22,553 + 2,955
      [8, 68.02], // 60,14 + 7,88 — l'exemple de Rahma
      [10, 85.025], // 75,175 + 9,85
      [16, 136.04], // 120,28 + 15,76
    ])('%i portion(s) : %d DT partout', async (qty, total) => {
      expect(await totalsEverywhere([portions(qty)])).toEqual([total, total, total]);
    });

    it('le devis détaille : coût 0,5 par portion, prix 0,985, sans remise', async () => {
      const res = await quote([portions(8)]);
      const line = res.body.data.lines[0];
      expect(line.recipePackaging).toEqual([
        expect.objectContaining({ name: 'Boîte individuelle', quantity: 8, total: 7.88 }),
      ]);
      expect(res.body.data.costing).toMatchObject({ packagingCost: 4, marginPercent: 97 });
    });

    it('gâteau entier : une boîte par gâteau vendu (60,14 + 0,985)', async () => {
      expect(await totalsEverywhere([wholeCake])).toEqual([61.125, 61.125, 61.125]);
    });
  });

  describe('même emballage réglé « Format entier seulement »', () => {
    beforeAll(() =>
      setPackaging([
        { packagingId: ids.individual, quantity: 1, rule: 'per_unit', appliesTo: 'whole' },
      ])
    );

    it('les portions restent à 7,5175 DT : l’emballage ne les concerne pas', async () => {
      const item = await catalogItem();
      expect(item.fromPrice.price).toBeCloseTo(7.5175, 9);
      expect(await totalsEverywhere([portions(8)])).toEqual([60.14, 60.14, 60.14]);
    });

    it('le gâteau entier, lui, compte l’emballage', async () => {
      expect(await totalsEverywhere([wholeCake])).toEqual([61.125, 61.125, 61.125]);
    });
  });

  describe('par commande et par lot : jamais multiplié par chaque portion', () => {
    beforeAll(() =>
      setPackaging([
        { packagingId: ids.ribbon, quantity: 1, rule: 'per_order' }, // 0,591
        { packagingId: ids.box4, quantity: 1, rule: 'per_lot', lotSize: 4 }, // 1,97 la boîte
      ])
    );

    it.each([
      [1, 10.079], // 7,518 + ruban 0,591 + 1 boîte 1,97
      [4, 32.631], // 30,07 + 0,591 + 1,97
      [5, 42.119], // 37,588 + 0,591 + 2 boîtes 3,94
      [8, 64.671], // 60,14 + 0,591 + 3,94
    ])('%i portion(s) : %d DT', async (qty, total) => {
      expect(await totalsEverywhere([portions(qty)])).toEqual([total, total, total]);
    });

    it('catalogue : prix par portion inchangé, emballage annoncé à part', async () => {
      const item = await catalogItem();
      expect(item.fromPrice.price).toBeCloseTo(7.5175, 9);
      expect(item.fromPrice.packagingExtra).toBe(2.561); // 0,591 + 1,97 pour 1 portion
    });
  });

  describe('emballage facultatif', () => {
    beforeAll(() =>
      setPackaging([
        { packagingId: ids.individual, quantity: 1, rule: 'per_unit' },
        { packagingId: ids.ribbon, quantity: 1, rule: 'per_unit', required: false },
      ])
    );

    it('non choisi : pas compté, ni dans le prix affiché ni dans le total', async () => {
      const item = await catalogItem();
      expect(item.fromPrice.price).toBeCloseTo(8.5025, 9);
      expect(await totalsEverywhere([portions(3)])).toEqual([25.508, 25.508, 25.508]);
    });

    it('choisi : + 3 × 0,591 = 1,773 DT', async () => {
      expect(await totalsEverywhere([portions(3, [ids.ribbon])])).toEqual([27.281, 27.281, 27.281]);
    });
  });

  describe('paliers de quantité + emballage par portion', () => {
    beforeAll(() =>
      setPackaging([{ packagingId: ids.individual, quantity: 1, rule: 'per_unit' }], TIERS)
    );

    it.each([
      [4, 34.01], // 30,07 + 3,94 (prix normal)
      [5, 38.754], // 33,829 (−10 %) + 4,925 : l'emballage n'est pas remisé
      [9, 69.757], // 60,892 + 8,865
      [10, 69.85], // 60 (6 DT la portion) + 9,85
      [12, 83.82], // 72 + 11,82
    ])('%i portions : %d DT', async (qty, total) => {
      expect(await totalsEverywhere([portions(qty)])).toEqual([total, total, total]);
    });
  });

  it('prix envoyés par le navigateur ignorés : le serveur recalcule', async () => {
    await setPackaging([{ packagingId: ids.individual, quantity: 1, rule: 'per_unit' }]);
    const res = await publicOrder([{ ...portions(8), unitPrice: 1, totalPrice: 1, total: 1 }], {
      totalPrice: 1,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.order.totalPrice).toBe(68.02);
  });

  it('commande passée avant l’emballage : total inchangé ensuite', async () => {
    await setPackaging([]);
    const before = await publicOrder([portions(8)]);
    expect(before.body.data.order.totalPrice).toBe(60.14);
    await setPackaging([{ packagingId: ids.individual, quantity: 1, rule: 'per_unit' }]);
    const id = before.body.data.order._id;
    await request(app).put(`/api/orders/${id}`).set(auth).send({ notes: 'ok' });
    const order = await Order.findById(id);
    expect(order?.totalPrice).toBe(60.14);
    expect(order?.items[0].recipePackaging).toBeUndefined();
  });

  it('la marge reste à 97 %', async () => {
    expect((await Settings.findOne({ key: 'marginPercent' }))?.value).toBe(97);
  });
});
