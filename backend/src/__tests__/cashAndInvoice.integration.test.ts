/**
 * Approvisionnement par facture, correction directe du stock, mouvements de caisse manuels.
 *  - Facture (plusieurs lignes) : le stock de chaque ingrédient augmente, UNE sortie de caisse du total
 *    si payée avec la caisse, le prix de la source suit ; payée autrement : caisse inchangée.
 *  - Correction directe du stock : seule la quantité change (ni prix, ni caisse).
 *  - Caisse : apport, retrait (jamais plus que le solde), comptage (l'écart devient un mouvement motivé).
 * Vraies routes HTTP + base MongoDB dédiée (nom finissant par "_test", vidée).
 */
import mongoose from 'mongoose';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const BASE_URI = process.env.MONGODB_TEST_URI || '';
const TEST_URI = BASE_URI.replace(/_test(\?|$)/, '_cashinv_test$1');
const enabled = BASE_URI !== '' && new URL(TEST_URI).pathname.endsWith('_cashinv_test');
const describeDb = enabled ? describe : describe.skip;

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-de-plus-de-32-caracteres-ok';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const app = require('../app').default;
import { User } from '../models/User';
import { Ingredient } from '../models/Ingredient';
import { IngredientPrice } from '../models/IngredientPrice';
import { Settings } from '../models/Settings';
import { StockHistory } from '../models/StockHistory';
import { PurchaseNeed } from '../models/PurchaseNeed';
import { CashMovement } from '../models/CashMovement';
import { PurchaseSource } from '../models/PurchaseSource';
import { IdempotencyRecord } from '../models/IdempotencyRecord';
import { idem } from '../tests/http';

const MODELS = [
  User,
  Ingredient,
  IngredientPrice,
  Settings,
  StockHistory,
  PurchaseNeed,
  CashMovement,
  PurchaseSource,
  IdempotencyRecord,
];
const clearAll = () =>
  Promise.all(MODELS.map((m) => (m as unknown as mongoose.Model<unknown>).deleteMany({})));

describeDb('facture d achat, correction du stock et caisse (intégration)', () => {
  let auth: { Authorization: string };
  const ids: Record<string, string> = {};

  const balance = async () =>
    (await request(app).get('/api/cash/balance').set(auth)).body.data.balance as number;
  const ingredient = async (id: string) => (await Ingredient.findById(id))!;
  const post = (url: string, body: unknown, key?: string) =>
    request(app)
      .post(url)
      .set(auth)
      .set(idem(key))
      .send(body as object);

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
    const [sucre, farine] = await Ingredient.insertMany([
      { name: 'Sucre', unit: 'kg', pricePerUnit: 1.4, stockQuantity: 1, category: 'sweetener' },
      { name: 'Farine', unit: 'kg', pricePerUnit: 0.8, stockQuantity: 0, category: 'base' },
    ]);
    ids.sucre = sucre._id.toString();
    ids.farine = farine._id.toString();
    ids.source = (
      await PurchaseSource.create({ name: 'Magasin général', type: 'supermarket' })
    )._id.toString();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await clearAll();
      await mongoose.disconnect();
    }
  });

  it('1. fonds de caisse puis apport : le solde est la somme des mouvements', async () => {
    expect((await post('/api/cash', { type: 'opening_balance', amount: 100 })).status).toBe(201);
    const deposit = await post('/api/cash', {
      type: 'owner_deposit',
      amount: 50,
      description: 'Argent personnel',
    });
    expect(deposit.status).toBe(201);
    expect(deposit.body.data.movement.direction).toBe('in');
    expect(await balance()).toBe(150);
  });

  it('2. facture de plusieurs lignes payée avec la caisse : stock + une sortie du total + prix de la source', async () => {
    const res = await post('/api/purchases', {
      invoiceNumber: 'F-2026-118',
      sourceId: ids.source,
      paymentMethod: 'cash_register',
      items: [
        { ingredientId: ids.sucre, quantity: 2, unitPrice: 1.5 },
        { ingredientId: ids.farine, quantity: 5, unitPrice: 0.9 },
      ],
    });
    expect(res.status).toBe(201);
    expect(res.body.data.total).toBe(7.5);
    expect((await ingredient(ids.sucre)).stockQuantity).toBe(3);
    expect((await ingredient(ids.farine)).stockQuantity).toBe(5);
    const out = await CashMovement.find({ type: 'purchase' });
    expect(out).toHaveLength(1);
    expect(out[0].amount).toBe(7.5);
    expect(out[0].description).toContain('facture F-2026-118');
    expect(await balance()).toBe(142.5);
    const lines = await StockHistory.find({ type: 'restock' });
    expect(lines.map((l) => l.invoiceNumber)).toEqual(['F-2026-118', 'F-2026-118']);
    // le prix constaté chez la source devient le prix de l'ingrédient (moyenne des sources)
    expect((await ingredient(ids.sucre)).pricePerUnit).toBe(1.5);
    // la liste des achats regroupe la facture
    const list = await request(app)
      .get(
        `/api/purchases?from=${new Date(Date.now() - 3600e3).toISOString()}&to=${new Date(Date.now() + 3600e3).toISOString()}`
      )
      .set(auth);
    expect(list.body.data.purchases[0].invoiceNumber).toBe('F-2026-118');
    expect(list.body.data.purchases[0].items).toHaveLength(2);
  });

  it('3. facture payée avec l argent personnel : stock augmente, caisse inchangée ; même clé rejouée : rien de doublé', async () => {
    const key = 'facture-perso';
    const body = {
      paymentMethod: 'personal',
      items: [{ ingredientId: ids.farine, quantity: 1, unitPrice: 1 }],
    };
    expect((await post('/api/purchases', body, key)).status).toBe(201);
    await post('/api/purchases', body, key);
    expect((await ingredient(ids.farine)).stockQuantity).toBe(6);
    expect(await balance()).toBe(142.5);
  });

  it('4. facture invalide (ligne sans prix) : refusée, rien ne change', async () => {
    const res = await post('/api/purchases', {
      paymentMethod: 'cash_register',
      items: [
        { ingredientId: ids.sucre, quantity: 1, unitPrice: 2 },
        { ingredientId: ids.farine, quantity: 1 },
      ],
    });
    expect(res.status).toBe(400);
    expect((await ingredient(ids.sucre)).stockQuantity).toBe(3);
    expect(await balance()).toBe(142.5);
  });

  it('5. correction directe du stock : la quantité change, ni le prix ni la caisse', async () => {
    const before = await ingredient(ids.sucre);
    const res = await post(`/api/ingredients/${ids.sucre}/stock-adjustment`, {
      newQuantity: 2.5,
      reason: 'loss',
    });
    expect(res.status).toBe(201);
    const after = await ingredient(ids.sucre);
    expect(after.stockQuantity).toBe(2.5);
    expect(after.pricePerUnit).toBe(before.pricePerUnit);
    expect(await balance()).toBe(142.5);
    expect(
      await CashMovement.countDocuments({
        type: { $nin: ['opening_balance', 'owner_deposit', 'purchase'] },
      })
    ).toBe(0);
  });

  it('6. retrait : jamais plus que la caisse ; sinon une sortie', async () => {
    const tooMuch = await post('/api/cash', { type: 'owner_withdrawal', amount: 500 });
    expect(tooMuch.status).toBe(400);
    expect(tooMuch.body.message).toContain('142.5');
    const ok = await post('/api/cash', {
      type: 'owner_withdrawal',
      amount: 40,
      description: 'Dépôt à la banque',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.data.movement.direction).toBe('out');
    expect(await balance()).toBe(102.5);
  });

  it('7. comptage : sans écart rien n est enregistré ; un écart demande un motif et devient un mouvement', async () => {
    const same = await post('/api/cash/count', { countedAmount: 102.5 });
    expect(same.status).toBe(201);
    expect(same.body.data.difference).toBe(0);
    expect(await CashMovement.countDocuments({ type: 'count_adjustment' })).toBe(0);

    const noReason = await post('/api/cash/count', { countedAmount: 100 });
    expect(noReason.status).toBe(400);
    expect(noReason.body.message).toContain('-2.5');

    const short = await post('/api/cash/count', {
      countedAmount: 100,
      note: 'Erreur de rendu de monnaie',
    });
    expect(short.status).toBe(201);
    expect(short.body.data).toMatchObject({ expected: 102.5, counted: 100, difference: -2.5 });
    expect(short.body.data.movement).toMatchObject({
      type: 'count_adjustment',
      direction: 'out',
      amount: 2.5,
      countedAmount: 100,
      expectedAmount: 102.5,
    });
    expect(await balance()).toBe(100);

    const over = await post('/api/cash/count', { countedAmount: 101, note: 'Vente oubliée' });
    expect(over.body.data.movement.direction).toBe('in');
    expect(await balance()).toBe(101);
  });

  it('8. un écart se corrige par un mouvement inverse tracé, jamais en écrasant le solde', async () => {
    const adj = await CashMovement.findOne({ type: 'count_adjustment', direction: 'in' });
    const res = await post(`/api/cash/${adj!._id}/correct`, { reason: 'Recompté : pas d écart' });
    expect(res.status).toBe(201);
    expect(await balance()).toBe(100);
    expect(await CashMovement.countDocuments({ type: 'count_adjustment' })).toBe(3);
  });

  it('9. types inconnus et montants invalides refusés', async () => {
    expect((await post('/api/cash', { type: 'magic', amount: 10 })).status).toBe(400);
    expect((await post('/api/cash', { type: 'owner_deposit', amount: -5 })).status).toBe(400);
    expect((await post('/api/cash/count', { countedAmount: -1, note: 'xxx' })).status).toBe(400);
  });
});
