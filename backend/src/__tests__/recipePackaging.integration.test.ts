/**
 * Emballages associés aux recettes : prix de revient, marge (97 %), règles par
 * commande / unité / lot / taille, options du client, partage d'un emballage
 * « par commande », stock (préparation, annulation), commandes historiques et
 * commande publique manipulée. Vraies routes HTTP + base dédiée (« _test », supprimée).
 */
import mongoose from 'mongoose';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const BASE_URI = process.env.MONGODB_TEST_URI || '';
const TEST_URI = BASE_URI.replace(/_test(\?|$)/, '_recipepack_test$1');
const enabled = BASE_URI !== '' && new URL(TEST_URI).pathname.endsWith('_recipepack_test');
const describeDb = enabled ? describe : describe.skip;

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-de-plus-de-32-caracteres-ok';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const app = require('../app').default;
import { User } from '../models/User';
import { Ingredient } from '../models/Ingredient';
import { Order } from '../models/Order';
import { Settings } from '../models/Settings';
import { idem } from '../tests/http';

/*
 * Farine 2 DT/kg, marge 97 % :
 *   gâteau (500 g)        coût 1 DT   → 1,97 DT
 *   24 muffins (12 kg)    coût 24 DT  → 47,28 DT → 1,97 DT la pièce
 * Emballages (coût → prix client avec 97 %) :
 *   Boîte gâteau 2 → 3,94 · Semelle 0,5 → 0,985 · Sac kraft 0,4 → 0,788
 *   Boîte de 6 1,2 → 2,364 · Ruban 0,3 → 0,591
 */
describeDb('emballages associés aux recettes (intégration)', () => {
  let auth: { Authorization: string };
  const ids: Record<string, string> = {};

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
  const quote = (items: unknown[]) =>
    request(app).post('/api/prices/quote').set(auth).send({ items });
  const setStatus = (id: string, status: string, reason?: string) =>
    request(app).put(`/api/orders/${id}/status`).set(auth).send({ status, reason });
  const found = <T>(x: T, what: string): NonNullable<T> => {
    if (x === null || x === undefined) {
      throw new Error(`${what} introuvable`);
    }
    return x as NonNullable<T>;
  };
  const stock = async (id: string) => found(await Ingredient.findById(id), id).stockQuantity;
  const orderOf = async (id: string) => found(await Order.findById(id), `commande ${id}`);
  const packLines = async (id: string, item = 0) =>
    (await orderOf(id)).items[item].recipePackaging ?? [];
  const lineNamed = <L extends { name: string }>(lines: L[], name: string) =>
    found(
      lines.find((l) => l.name === name),
      name
    );
  const whole = (recipe: string) => ({ recipeId: ids[recipe], variantIndex: 0, quantity: 1 });
  const muffins = (saleQuantity: number, packagingOptions?: string[]) => ({
    recipeId: ids.muffins,
    variantIndex: 0,
    saleUnit: 'piece',
    saleQuantity,
    ...(packagingOptions ? { packagingOptions } : {}),
  });
  const pack = (name: string, pricePerUnit: number) =>
    Ingredient.create({
      name,
      kind: 'packaging',
      packagingType: 'box',
      unit: 'piece',
      pricePerUnit,
      stockQuantity: 50,
      category: 'other',
    });
  const createRecipe = (body: Record<string, unknown>) =>
    request(app).post('/api/recipes').set(auth).send(body);
  const cakeVariant = (packaging: unknown[] = []) => ({
    sizeName: 'Ø 20 cm',
    portions: 8,
    ingredients: [{ ingredientId: ids.farine, quantity: 500, unit: 'g' }],
    appliances: [],
    packaging,
  });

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
    ids.farine = (
      await Ingredient.create({
        name: 'Farine',
        unit: 'kg',
        pricePerUnit: 2,
        stockQuantity: 500,
        category: 'base',
      })
    )._id.toString();
    ids.box = (await pack('Boîte gâteau', 2))._id.toString();
    ids.board = (await pack('Semelle', 0.5))._id.toString();
    ids.bag = (await pack('Sac kraft', 0.4))._id.toString();
    ids.box6 = (await pack('Boîte de 6', 1.2))._id.toString();
    ids.ribbon = (await pack('Ruban', 0.3))._id.toString();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  describe('configuration des recettes', () => {
    it('crée les recettes avec leurs emballages associés', async () => {
      const plain = await createRecipe({ name: 'Gâteau nature', variants: [cakeVariant()] });
      expect(plain.status).toBe(201);
      ids.plain = plain.body.data.recipe._id;

      const cake1 = await createRecipe({
        name: 'Gâteau en boîte',
        variants: [
          cakeVariant([{ packagingId: ids.box, quantity: 1, rule: 'per_unit', required: true }]),
        ],
      });
      expect(cake1.status).toBe(201);
      ids.cake1 = cake1.body.data.recipe._id;

      const cake2 = await createRecipe({
        name: 'Number cake',
        variants: [
          cakeVariant([
            { packagingId: ids.box, quantity: 1, rule: 'per_unit', required: true },
            { packagingId: ids.board, quantity: 1, rule: 'per_unit', required: true },
            { packagingId: ids.bag, quantity: 1, rule: 'per_order', required: true },
          ]),
        ],
      });
      expect(cake2.status).toBe(201);
      ids.cake2 = cake2.body.data.recipe._id;

      const muf = await createRecipe({
        name: 'Muffins',
        variants: [
          {
            sizeName: 'Fournée de 24',
            portions: 24,
            ingredients: [{ ingredientId: ids.farine, quantity: 12, unit: 'kg' }],
            appliances: [],
            sale: { unit: 'piece', unitsPerRecipe: 24, minQuantity: 6, step: 6, allowWhole: false },
            packaging: [
              { packagingId: ids.box6, quantity: 1, rule: 'per_lot', lotSize: 6, required: true },
              { packagingId: ids.bag, quantity: 1, rule: 'per_order', required: true },
              { packagingId: ids.ribbon, quantity: 1, rule: 'per_order', required: false },
            ],
          },
        ],
      });
      expect(muf.status).toBe(201);
      ids.muffins = muf.body.data.recipe._id;
    });

    it('refuse une configuration incohérente', async () => {
      const noLot = await createRecipe({
        name: 'Sans lot',
        variants: [cakeVariant([{ packagingId: ids.box6, quantity: 1, rule: 'per_lot' }])],
      });
      expect(noLot.status).toBe(400);
      const notPackaging = await createRecipe({
        name: 'Farine en emballage',
        variants: [cakeVariant([{ packagingId: ids.farine, quantity: 1, rule: 'per_unit' }])],
      });
      expect(notPackaging.status).toBe(400);
      const twice = await createRecipe({
        name: 'Deux fois',
        variants: [
          cakeVariant([
            { packagingId: ids.box, quantity: 1, rule: 'per_unit' },
            { packagingId: ids.box, quantity: 1, rule: 'per_order' },
          ]),
        ],
      });
      expect(twice.status).toBe(400);
      const negative = await createRecipe({
        name: 'Négatif',
        variants: [cakeVariant([{ packagingId: ids.box, quantity: -1, rule: 'per_unit' }])],
      });
      expect(negative.status).toBe(400);
    });

    it('catalogue public : emballages et prix client, jamais leur coût', async () => {
      const res = await request(app).get('/api/catalog');
      const byName = (n: string) => res.body.data.items.find((i: { name: string }) => i.name === n);
      const cake1 = byName('Gâteau en boîte');
      expect(cake1.variants[0].packaging).toEqual([
        expect.objectContaining({ name: 'Boîte gâteau', rule: 'per_unit', required: true }),
      ]);
      expect(cake1.variants[0].packaging[0].unitSalePrice).toBeCloseTo(3.94, 9);
      expect(JSON.stringify(res.body)).not.toMatch(/unitCost|pricePerUnit|marginPercent/);
      // prix d'appel : produit + emballage obligatoire par unité
      expect(cake1.fromPrice).toMatchObject({ unit: 'whole', packagingExtra: 0 });
      expect(cake1.fromPrice.price).toBeCloseTo(5.91, 9);
      // muffins : boîte de 6 et sac (par lot / par commande) affichés à part, pour 6 pièces
      const muf = byName('Muffins');
      expect(muf.fromPrice.price).toBeCloseTo(1.97, 9);
      expect(muf.fromPrice.packagingExtra).toBe(3.152);
      expect(byName('Gâteau nature').variants[0].packaging).toEqual([]);
    });
  });

  describe('prix des commandes', () => {
    it('1. produit sans emballage : prix inchangé', async () => {
      const res = await publicOrder([whole('plain')]);
      expect(res.status).toBe(201);
      expect(res.body.data.order.totalPrice).toBe(1.97);
      const order = await orderOf(res.body.data.order._id);
      expect(order.items[0].recipePackaging).toBeUndefined();
    });

    it('2. un emballage obligatoire : 1,97 + 2 × 1,97 = 5,91 DT', async () => {
      const res = await publicOrder([whole('cake1')]);
      expect(res.body.data.order.totalPrice).toBe(5.91);
      expect(res.body.data.order.items[0]).toMatchObject({
        total: 1.97,
        packagingTotal: 3.94,
        packaging: [{ name: 'Boîte gâteau', quantity: 1, required: true }],
      });
      // la réponse publique ne montre jamais le coût de l'emballage
      expect(JSON.stringify(res.body)).not.toMatch(/unitCost|marginPercent/);
    });

    it('3. deux emballages obligatoires (+ sac par commande) : 7,683 DT', async () => {
      const res = await publicOrder([whole('cake2')]);
      expect(res.body.data.order.totalPrice).toBe(7.683);
      const lines = await packLines(res.body.data.order._id);
      expect(lines.map((l) => [l.name, l.quantity, l.unitCost, l.marginPercent, l.total])).toEqual([
        ['Boîte gâteau', 1, 2, 97, 3.94],
        ['Semelle', 1, 0.5, 97, 0.985],
        ['Sac kraft', 1, 0.4, 97, 0.788],
      ]);
    });

    it('4. six muffins dans une seule boîte de 6 : 11,82 + 2,364 + 0,788 = 14,972 DT', async () => {
      const res = await publicOrder([muffins(6)]);
      expect(res.status).toBe(201);
      expect(res.body.data.order.totalPrice).toBe(14.972);
      const lines = await packLines(res.body.data.order._id);
      expect(lineNamed(lines, 'Boîte de 6').quantity).toBe(1);
    });

    it('5. douze muffins dans deux boîtes : 23,64 + 4,728 + 0,788 = 29,156 DT', async () => {
      const res = await publicOrder([muffins(12)]);
      expect(res.body.data.order.totalPrice).toBe(29.156);
      const lines = await packLines(res.body.data.order._id);
      expect(lineNamed(lines, 'Boîte de 6').quantity).toBe(2);
    });

    it('6. option non choisie : pas comptée', async () => {
      const res = await publicOrder([muffins(6)]);
      const lines = await packLines(res.body.data.order._id);
      expect(lines.map((l) => l.name)).not.toContain('Ruban');
    });

    it('7. option choisie : ruban en supplément, 14,972 + 0,591 = 15,563 DT', async () => {
      const res = await publicOrder([muffins(6, [ids.ribbon])]);
      expect(res.body.data.order.totalPrice).toBe(15.563);
      const lines = await packLines(res.body.data.order._id);
      expect(lines.find((l) => l.name === 'Ruban')).toMatchObject({
        required: false,
        total: 0.591,
      });
    });

    it('devis du calculateur = commande, avec le détail du prix de revient', async () => {
      const q = await quote([{ ...whole('cake2') }]);
      expect(q.status).toBe(200);
      expect(q.body.data.total).toBe(7.683);
      expect(q.body.data.recipePackagingTotal).toBe(5.713);
      expect(q.body.data.costing).toEqual({
        ingredientsCost: 1,
        chargesCost: 0,
        packagingCost: 2.9,
        costPrice: 3.9,
        marginPercent: 97,
        margin: 3.783, // 3,9 × 97 %
        savings: 0,
        salePrice: 7.683,
      });
      const q2 = await quote([muffins(6, [ids.ribbon])]);
      expect(q2.body.data.total).toBe(15.563);
      const manual = await manualOrder([muffins(6, [ids.ribbon])]);
      expect(manual.status).toBe(201);
      expect(manual.body.data.order.totalPrice).toBe(15.563);
    });

    it('9. plusieurs produits : le sac « par commande » n’est compté qu’une fois', async () => {
      const items = [whole('cake2'), muffins(6)];
      const q = await quote(items);
      expect(q.body.data.total).toBe(21.867); // 7,683 + 14,184 (et non 22,655)
      const res = await manualOrder(items);
      expect(res.status).toBe(201);
      expect(res.body.data.order.totalPrice).toBe(21.867);
      const order = await orderOf(res.body.data.order._id);
      const bag = lineNamed(order.items[1].recipePackaging ?? [], 'Sac kraft');
      expect(bag).toMatchObject({ quantity: 0, total: 0, sharedWithItem: 0 });
      const pub = await publicOrder(items);
      expect(pub.body.data.order.totalPrice).toBe(21.867);
    });

    it('un emballage déjà compté par la recette ne peut pas être ajouté en plus', async () => {
      const res = await manualOrder([
        { ...whole('cake1'), packaging: [{ packagingId: ids.box, quantity: 1 }] },
      ]);
      expect(res.status).toBe(400);
      expect(res.body.message || res.body.error).toMatch(/déjà compté/);
    });
  });

  describe('prix des emballages et historique', () => {
    let oldOrderId: string;

    it('8. le prix d’achat d’un emballage change : nouvelles commandes seulement', async () => {
      oldOrderId = (await publicOrder([muffins(6)])).body.data.order._id;
      await Ingredient.updateOne({ _id: ids.box6 }, { $set: { pricePerUnit: 1.6 } });
      const res = await publicOrder([muffins(6)]);
      expect(res.body.data.order.totalPrice).toBe(15.76); // 11,82 + 3,152 + 0,788
      expect((await quote([muffins(6)])).body.data.total).toBe(15.76);
      const cat = await request(app).get('/api/catalog');
      const muf = cat.body.data.items.find((i: { name: string }) => i.name === 'Muffins');
      expect(muf.fromPrice.packagingExtra).toBe(3.94); // 3,152 + 0,788
    });

    it('11. commande historique : prix figé, même après une modification', async () => {
      const order = await orderOf(oldOrderId);
      expect(order.totalPrice).toBe(14.972);
      order.markModified('items');
      order.notes = 'modifiée';
      await order.save();
      expect((await orderOf(oldOrderId)).totalPrice).toBe(14.972);
      // ancienne commande sans emballage de recette : total inchangé
      const legacy = await Order.create({
        clientName: 'Ancien',
        clientPhone: '22999888',
        items: [
          {
            recipeId: ids.cake1,
            variantIndex: 0,
            quantity: 2,
            calculatedPrice: {
              ingredientsCost: 1,
              electricityCost: 0,
              waterCost: 0,
              margin: 0.97,
              total: 1.97,
            },
          },
        ],
      });
      expect(legacy.totalPrice).toBe(3.94);
      legacy.markModified('items');
      await legacy.save();
      expect((await orderOf(legacy._id)).totalPrice).toBe(3.94);
    });
  });

  describe('stock des emballages', () => {
    it('10. annulée avant la préparation : rien consommé ; après : remise en stock tracée', async () => {
      const before = { box6: await stock(ids.box6), bag: await stock(ids.bag) };
      const first = (await publicOrder([muffins(12)])).body.data.order._id;
      expect((await setStatus(first, 'cancelled')).status).toBe(200);
      expect(await stock(ids.box6)).toBe(before.box6);

      const id = (await publicOrder([muffins(12)])).body.data.order._id;
      expect((await setStatus(id, 'confirmed')).status).toBe(200);
      expect((await setStatus(id, 'preparing')).status).toBe(200);
      expect(await stock(ids.box6)).toBe(before.box6 - 2);
      expect(await stock(ids.bag)).toBe(before.bag - 1);
      // changement de statut répété : jamais de double déduction
      expect((await setStatus(id, 'preparing')).status).toBe(200);
      expect(await stock(ids.box6)).toBe(before.box6 - 2);

      expect((await setStatus(id, 'cancelled', 'Erreur de saisie')).status).toBe(200);
      const restored = await request(app)
        .post(`/api/orders/${id}/restore-stock`)
        .set(auth)
        .set(idem())
        .send({ reason: 'Préparation lancée par erreur' });
      expect(restored.status).toBe(200);
      expect(await stock(ids.box6)).toBe(before.box6);
      expect(await stock(ids.bag)).toBe(before.bag);
    });

    it('un emballage partagé (quantité 0) ne consomme rien', async () => {
      const bag = await stock(ids.bag);
      const id = (await manualOrder([whole('cake2'), muffins(6)])).body.data.order._id;
      await setStatus(id, 'confirmed');
      expect((await setStatus(id, 'preparing')).status).toBe(200);
      expect(await stock(ids.bag)).toBe(bag - 1);
    });
  });

  describe('12. commande publique manipulée', () => {
    it('ignore les prix et emballages envoyés par le navigateur', async () => {
      const res = await publicOrder(
        [
          {
            ...muffins(6),
            recipePackaging: [{ packagingId: ids.box6, quantity: 0, unitPrice: 0, total: 0 }],
            packaging: [{ packagingId: ids.box6, quantity: 0 }],
            calculatedPrice: { total: 0 },
            totalPrice: 0,
          },
        ],
        { totalPrice: 0 }
      );
      expect(res.status).toBe(201);
      expect(res.body.data.order.totalPrice).toBe(15.76);
      const order = await orderOf(res.body.data.order._id);
      expect(order.items[0].packaging).toEqual([]);
    });

    it('refuse de retirer un emballage obligatoire ou une option inventée', async () => {
      expect((await publicOrder([muffins(6, [ids.box6])])).status).toBe(400);
      expect((await publicOrder([muffins(6, [ids.box])])).status).toBe(400);
      expect((await publicOrder([muffins(6, ['pas-un-id'])])).status).toBe(400);
      expect(
        (await publicOrder([{ ...muffins(6), packagingOptions: 'tout-gratuit' }])).status
      ).toBe(400);
    });
  });

  it('la marge reste à 97 %', async () => {
    expect((await Settings.findOne({ key: 'marginPercent' }))?.value).toBe(97);
  });
});
