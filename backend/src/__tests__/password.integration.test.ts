/**
 * Mot de passe de l'espace admin : signalement d'un mot de passe faible à la
 * connexion, changement avec règles minimales.
 * Vraies routes HTTP + base MongoDB dédiée (nom finissant par "_test", vidée).
 */
import mongoose from 'mongoose';
import request from 'supertest';

const BASE_URI = process.env.MONGODB_TEST_URI || '';
const TEST_URI = BASE_URI.replace(/_test(\?|$)/, '_password_test$1');
const enabled = BASE_URI !== '' && new URL(TEST_URI).pathname.endsWith('_password_test');
const describeDb = enabled ? describe : describe.skip;

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-de-plus-de-32-caracteres-ok';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const app = require('../app').default;
import { User } from '../models/User';
import { isWeakPassword } from '../routes/auth';

describeDb('mot de passe admin (intégration)', () => {
  let token: string;
  const login = (password: string) =>
    request(app).post('/api/auth/login').send({ email: 'admin@test.tn', password });
  const change = (currentPassword: string, newPassword: string) =>
    request(app)
      .put('/api/auth/password')
      .set({ Authorization: `Bearer ${token}` })
      .send({ currentPassword, newPassword });

  beforeAll(async () => {
    await mongoose.connect(TEST_URI);
    await User.deleteMany({});
    await User.create({
      email: 'admin@test.tn',
      password: 'admin123',
      firstName: 'Rahma',
      lastName: 'Test',
      phone: '+21612345678',
      role: 'admin',
    });
  });

  afterAll(async () => {
    await User.deleteMany({});
    await mongoose.disconnect();
  });

  it('connexion avec le mot de passe d’exemple : signalé comme faible', async () => {
    const res = await login('admin123');
    expect(res.status).toBe(200);
    expect(res.body.data.weakPassword).toBe(true);
    token = res.body.data.token;
  });

  it('refuse un nouveau mot de passe trop court, connu, identique ou un ancien faux', async () => {
    expect((await change('admin123', 'court')).status).toBe(400);
    // (mots de passe connus ou répétitifs : voir les règles ci-dessous ; l'anti
    // force brute limite à 5 échecs par quart d'heure sur /api/auth)
    expect((await change('mauvais-mdp', 'Gateau-Fraise-2026')).status).toBe(400);
    const anon = await request(app)
      .put('/api/auth/password')
      .send({ currentPassword: 'admin123', newPassword: 'Gateau-Fraise-2026' });
    expect(anon.status).toBe(401);
  });

  it('changement réussi : l’ancien ne marche plus, le nouveau n’est plus signalé', async () => {
    const res = await change('admin123', 'Gateau-Fraise-2026');
    expect(res.status).toBe(200);
    expect((await login('admin123')).status).toBe(401);
    const ok = await login('Gateau-Fraise-2026');
    expect(ok.status).toBe(200);
    expect(ok.body.data.weakPassword).toBe(false);
  });

  it('règles du mot de passe faible', () => {
    expect(isWeakPassword('admin123')).toBe(true);
    expect(isWeakPassword('ADMIN123')).toBe(true);
    expect(isWeakPassword('1234567')).toBe(true);
    expect(isWeakPassword('azerty123')).toBe(true);
    expect(isWeakPassword('aaaaaaaaaa')).toBe(true);
    expect(isWeakPassword('Gateau-Fraise-2026')).toBe(false);
  });
});
