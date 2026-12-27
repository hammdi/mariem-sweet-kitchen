/**
 * Prix dégressifs (paliers) et production (portions déjà prêtes, fournées,
 * portions restantes), de bout en bout : réglage admin, catalogue, devis,
 * commande publique et manuelle, lancement de la préparation, stock.
 * Vraies routes HTTP + base MongoDB dédiée (nom finissant par "_test", supprimée).
 */
import mongoose from 'mongoose';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const BASE_URI = process.env.MONGODB_TEST_URI || '';
const TEST_URI = BASE_URI.replace(/_test(\?|$)/, '_tiers_test$1');
const enabled = BASE_URI !== '' && new URL(TEST_URI).pathname.endsWith('_tiers_test');
const describeDb = enabled ? describe : describe.skip;

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-de-plus-de-32-caracteres-ok';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const app = require('../app').default;
import { User } from '../models/User';
import { Ingredient } from '../models/Ingredient';
import { Recipe } from '../models/Recipe';
import { Order } from '../models/Order';
import { Settings } from '../models/Settings';
import { FinishedStock } from '../models/FinishedStock';
import { idem } from '../tests/http';

// 1 à 4 : prix normal ; 5 à 9 : −10 % ; 10 et plus : 6 DT la portion
const TIERS = [
  { minQuantity: 5, maxQuantity: 9, type: 'percent', value: 10, enabled: true },
  { minQuantity: 10, maxQuantity: null, type: 'unitPrice', value: 6, enabled: true },
];

describeDb('prix dégressifs et production (intégration)', () => {
  let auth: { Authorization: string };
  const ids: Record<string, string> = {};
  const sale = (saleQuantity: number) => ({
    recipeId: ids.cloudy,
    variantIndex: 0,
    saleUnit: 'portion',
    saleQuantity,
  });
  const publicOrder = (items: unknown[]) =>
    request(app).post('/api/orders').send({ clientName: 'Sana', clientPhone: '22333444', items });
  const quote = (items: unknown[]) =>
    request(app).post('/api/prices/quote').set(auth).send({ items });
  const setStatus = (id: string, status: string) =>
    request(app).put(`/api/orders/${id}/status`).set(auth).send({ status });
  const finished = async () =>
    (await FinishedStock.findOne({ recipeId: ids.cloudy, variantIndex: 0 }))?.units ?? 0;
  const baseStock = async () => (await Ingredient.findById(ids.base))!.stockQuantity;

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
    auth = { Authorization: `Bearer ${jwt.sign({ userId: admin._id }, process.env.JWT_SECRET!)}` };
    await Settings.insertMany([
      ...['stegTariff', 'waterForfaitSmall', 'waterForfaitLarge'].map((key) => ({
        key,
        value: 0,
        label: key,
      })),
      { key: 'marginPercent', value: 97, label: 'Marge' }, // comme en ligne
    ]);
    // coût 30,528 DT + 97 % = 60,14 DT (comme le Cloudy Cake en ligne)
    const base = await Ingredient.create({
      name: 'Base cloudy',
      unit: 'kg',
      pricePerUnit: 30.528,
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
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('97 % = marge sur le coût : 30,528 × 1,97 = 60,14 DT', async () => {
    const res = await request(app).get('/api/prices/catalog').set(auth);
    expect(res.body.data.prices[ids.cloudy][0]).toMatchObject({
      total: 60.14,
      cost: 30.528,
      margin: 29.612,
      marginPercent: 97,
    });
  });

  it('refuse des paliers contradictoires ou dangereux', async () => {
    const put = (tiers: unknown[]) =>
      request(app)
        .put(`/api/recipes/${ids.cloudy}`)
        .set(auth)
        .send({
          variants: [
            {
              sizeName: 'Petit',
              portions: 8,
              ingredients: [{ ingredientId: ids.base, quantity: 1000, unit: 'g' }],
              appliances: [],
              sale: { unit: 'portion', unitsPerRecipe: 8, allowWhole: true, tiers },
            },
          ],
        });
    const bad: [unknown[], RegExp][] = [
      [
        [
          { minQuantity: 5, maxQuantity: 10, type: 'percent', value: 10 },
          { minQuantity: 10, maxQuantity: null, type: 'percent', value: 20 },
        ],
        /chevauchent/,
      ],
      [[{ minQuantity: 5, type: 'percent', value: 95 }], /90 %/],
      [[{ minQuantity: 5, type: 'unitPrice', value: 0 }], /supérieure à 0/],
      [[{ minQuantity: 5, type: 'unitPrice', value: -3 }], /supérieure à 0/],
      [[{ minQuantity: 9, maxQuantity: 5, type: 'percent', value: 10 }], /maximum/],
      [
        [
          { minQuantity: 5, maxQuantity: 9, type: 'percent', value: 20 },
          { minQuantity: 10, type: 'percent', value: 10 },
        ],
        /moins de remise/,
      ],
    ];
    for (const [tiers, msg] of bad) {
      const res = await put(tiers);
      expect([res.status, res.body.message]).toEqual([400, expect.stringMatching(msg)]);
    }
    // deux paliers qui se chevauchent sont acceptés si l'un des deux est désactivé
    const ok = await put([
      ...TIERS,
      { minQuantity: 6, maxQuantity: 7, type: 'percent', value: 50, enabled: false },
    ]);
    expect(ok.status).toBe(200);
    expect((await Recipe.findById(ids.cloudy))!.variants[0].sale!.tiers).toHaveLength(3);
  });

  it('catalogue : paliers actifs avec leur prix, sans réglage interne', async () => {
    const res = await request(app).get('/api/catalog');
    const item = res.body.data.items.find((i: any) => i.name === 'Cloudy Cake');
    const s = item.variants[0].sale;
    expect(s.unitSalePrice).toBeCloseTo(7.5175, 6);
    expect(s.tiers).toHaveLength(2); // le palier désactivé n'est pas publié
    expect(s.tiers[0]).toMatchObject({ minQuantity: 5, maxQuantity: 9, percentOff: 10 });
    expect(s.tiers[0].unitSalePrice).toBeCloseTo(6.76575, 6);
    expect(s.tiers[1]).toMatchObject({ minQuantity: 10, maxQuantity: null, unitSalePrice: 6 });
    expect(item.discount).toMatchObject({ minQuantity: 5, unit: 'portion', percentOff: 10 });
    const json = JSON.stringify(res.body);
    expect(json).not.toMatch(/"type":"(percent|unitPrice)"|"enabled"|"value"/);
  });

  it('devis : prix normal, seuils, dernier palier ; remise visible avant confirmation', async () => {
    const cases: [number, number, number][] = [
      // quantité, prix unitaire attendu, total attendu
      [1, 7.5175, 7.518],
      [3, 7.5175, 22.553],
      [4, 7.5175, 30.07],
      [5, 6.76575, 33.829], // premier seuil
      [9, 6.76575, 60.892], // dernière quantité du palier
      [10, 6, 60], // palier suivant
      [12, 6, 72], // au-delà de 10
    ];
    for (const [qty, unit, total] of cases) {
      const res = await quote([sale(qty)]);
      const line = res.body.data.lines[0];
      expect([qty, line.saleUnitPrice]).toEqual([qty, expect.closeTo(unit, 6)]);
      expect([qty, line.productTotal]).toEqual([qty, expect.closeTo(total, 3)]);
      expect(line.normalUnitPrice).toBeCloseTo(7.5175, 6);
      if (qty < 5) {
        expect(line.tier).toBeNull();
        expect(line.savings).toBe(0);
      } else {
        expect(line.tier).not.toBeNull();
        expect(line.savings).toBeCloseTo(line.normalTotal - line.productTotal, 3);
        expect(line.savings).toBeGreaterThan(0);
      }
    }
  });

  it('commande publique et manuelle : même prix que le devis, remise figée sur l’article', async () => {
    for (const qty of [1, 5, 9, 10, 12]) {
      const q = (await quote([sale(qty)])).body.data.total;
      const pub = await publicOrder([sale(qty)]);
      expect([qty, pub.status, pub.body.data.order.totalPrice]).toEqual([qty, 201, q]);
      const man = await request(app)
        .post('/api/orders/manual')
        .set(auth)
        .set(idem())
        .send({ clientName: 'Amira', clientPhone: '22111222', items: [sale(qty)] });
      expect([qty, man.status, man.body.data.order.totalPrice]).toEqual([qty, 201, q]);
    }
    const ten = await Order.findOne({ clientName: 'Sana', totalPrice: 60 });
    expect(ten!.items[0].sale).toMatchObject({
      unit: 'portion',
      quantity: 10,
      discount: { minQuantity: 10, type: 'unitPrice', value: 6 },
    });
    // un changement de palier ensuite ne modifie pas la commande déjà passée
    await Recipe.updateOne({ _id: ids.cloudy }, { $set: { 'variants.0.sale.tiers': [] } });
    await request(app).put(`/api/orders/${ten!._id}`).set(auth).send({ notes: 'ok' });
    expect((await Order.findById(ten!._id))!.totalPrice).toBe(60);
    await Recipe.updateOne({ _id: ids.cloudy }, { $set: { 'variants.0.sale.tiers': TIERS } });
  });

  it('10 portions sans portions prêtes : 2 fournées, 6 portions restantes', async () => {
    const res = await publicOrder([sale(10)]);
    const item = (await Order.findById(res.body.data.order._id))!.items[0];
    expect(item.quantity).toBe(2);
    expect(item.production).toMatchObject({
      ordered: 10,
      fromStock: 0,
      toProduce: 10,
      batches: 2,
      unitsPerBatch: 8,
      leftover: 6,
    });
  });

  it('3 portions prêtes + 10 commandées : 7 à produire, 1 fournée, il reste 1 portion', async () => {
    await Order.deleteMany({}); // pas d'autres commandes qui attendent ces portions
    const put = await request(app)
      .put(`/api/finished-stock/${ids.cloudy}/0`)
      .set(auth)
      .send({ units: 3, note: 'reste de samedi' });
    expect(put.status).toBe(200);
    expect(put.body.data.sizes[0]).toMatchObject({ sizeName: 'Petit', unit: 'portion', units: 3 });

    const q = await quote([sale(10)]);
    expect(q.body.data.lines[0].production).toMatchObject({
      fromStock: 3,
      batches: 1,
      leftover: 1,
    });
    const need = q.body.data.stockNeeds.find((n: any) => n.ingredientId === ids.base);
    expect(need.needed).toBe(1); // 1 fournée : 1 kg

    const res = await publicOrder([sale(10)]);
    expect(res.body.data.order.totalPrice).toBe(60); // le prix ne dépend pas du stock
    const id = res.body.data.order._id;
    let item = (await Order.findById(id))!.items[0];
    expect(item.production).toMatchObject({
      fromStock: 3,
      toProduce: 7,
      batches: 1,
      leftover: 1,
      stockTaken: false,
    });
    expect(await finished()).toBe(3); // rien n'est retiré avant la préparation

    // les portions restantes ne sont pas « connues » avant la préparation
    const early = await request(app).post(`/api/orders/${id}/items/0/store-leftover`).set(auth);
    expect(early.status).toBe(400);

    const stockBefore = await baseStock();
    expect((await setStatus(id, 'confirmed')).status).toBe(200);
    expect((await setStatus(id, 'preparing')).status).toBe(200);
    expect(await finished()).toBe(0);
    expect(await baseStock()).toBeCloseTo(stockBefore - 1, 6); // une seule fournée consommée
    item = (await Order.findById(id))!.items[0];
    expect(item.production).toMatchObject({
      fromStock: 3,
      batches: 1,
      leftover: 1,
      stockTaken: true,
    });

    // portion restante : rangée seulement sur demande, une seule fois
    const store = await request(app).post(`/api/orders/${id}/items/0/store-leftover`).set(auth);
    expect([store.status, store.body.data.finishedUnits]).toEqual([200, 1]);
    const again = await request(app).post(`/api/orders/${id}/items/0/store-leftover`).set(auth);
    expect(again.status).toBe(409);
    expect(await finished()).toBe(1);

    const hist = (await request(app).get(`/api/finished-stock/${ids.cloudy}`).set(auth)).body.data
      .sizes[0].history;
    expect(hist.map((h: any) => [h.reason, h.delta])).toEqual([
      ['leftover', 1],
      ['order', -3],
      ['count', 3],
    ]);
  });

  it('portions prises par une autre commande entre-temps : on produit le reste', async () => {
    await request(app).put(`/api/finished-stock/${ids.cloudy}/0`).set(auth).send({ units: 4 });
    const a = (await publicOrder([sale(4)])).body.data.order._id;
    const b = (await publicOrder([sale(4)])).body.data.order._id;
    for (const id of [a, b]) {
      await setStatus(id, 'confirmed');
      expect((await setStatus(id, 'preparing')).status).toBe(200);
    }
    const pa = (await Order.findById(a))!.items[0].production!;
    const pb = (await Order.findById(b))!.items[0].production!;
    expect([pa.fromStock, pa.batches]).toEqual([4, 0]);
    expect([pb.fromStock, pb.batches, pb.leftover]).toEqual([0, 1, 4]);
    expect(await finished()).toBe(0);
  });

  it('ingrédients insuffisants au lancement : les portions prêtes sont remises', async () => {
    await request(app).put(`/api/finished-stock/${ids.cloudy}/0`).set(auth).send({ units: 2 });
    const id = (await publicOrder([sale(12)])).body.data.order._id; // 2 prêtes + 10 à produire
    await setStatus(id, 'confirmed');
    await Ingredient.updateOne({ _id: ids.base }, { $set: { stockQuantity: 0.5 } });
    const res = await setStatus(id, 'preparing');
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(await finished()).toBe(2);
    const order = (await Order.findById(id))!;
    expect(order.status).toBe('confirmed');
    expect(order.items[0].production).toMatchObject({
      fromStock: 2,
      batches: 2,
      stockTaken: false,
    });
    await Ingredient.updateOne({ _id: ids.base }, { $set: { stockQuantity: 10 } });
  });

  it('ancienne commande (sans plan de production ni remise) : intacte', async () => {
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
    const stockBefore = await baseStock();
    await setStatus(old._id.toString(), 'confirmed');
    expect((await setStatus(old._id.toString(), 'preparing')).status).toBe(200);
    expect(await baseStock()).toBeCloseTo(stockBefore - 2, 6); // 2 fournées, comme avant
    const after = (await Order.findById(old._id))!;
    expect(after.totalPrice).toBe(100);
    expect(after.items[0].production).toBeUndefined();
    expect(after.items[0].sale).toBeUndefined();
  });

  it('la marge reste à 97 %', async () => {
    expect((await Settings.findOne({ key: 'marginPercent' }))!.value).toBe(97);
  });
});
