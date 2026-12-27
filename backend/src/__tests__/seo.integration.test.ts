/**
 * Référencement : robots.txt, sitemap.xml, pages préparées (titre, description,
 * canonique, Open Graph, JSON-LD), redirections, codes 404, pages privées non indexées.
 * Vraies routes HTTP + base MongoDB dédiée (nom finissant par "_test", vidée).
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import mongoose from 'mongoose';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const BASE_URI = process.env.MONGODB_TEST_URI || '';
const TEST_URI = BASE_URI.replace(/_test(\?|$)/, '_seo_test$1');
const enabled = BASE_URI !== '' && new URL(TEST_URI).pathname.endsWith('_seo_test');
const describeDb = enabled ? describe : describe.skip;

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-de-plus-de-32-caracteres-ok';

// Le serveur sert l'interface : réglages posés AVANT de charger l'application
const SITE = 'https://patisserie.example';
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-seo-dist-'));
fs.writeFileSync(
  path.join(dist, 'index.html'),
  '<!doctype html><html lang="fr"><head><meta charset="UTF-8"><title>Mariem\'s Sweet Kitchen</title><meta name="description" content="défaut"></head><body><div id="root"></div></body></html>'
);
process.env.SERVE_FRONTEND = '1';
process.env.SERVE_FRONTEND_DIR = dist;
process.env.PUBLIC_SITE_URL = `${SITE}/`;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const app = require('../app').default;

import { User } from '../models/User';
import { Ingredient } from '../models/Ingredient';
import { Recipe } from '../models/Recipe';
import { Settings } from '../models/Settings';
import { BusinessProfile } from '../models/BusinessProfile';
import { TelegramService } from '../services/telegramService';

const MODELS = [User, Ingredient, Recipe, Settings, BusinessProfile];
const clearAll = () =>
  Promise.all(MODELS.map((m) => (m as unknown as mongoose.Model<unknown>).deleteMany({})));

const ldOf = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
    JSON.parse(m[1])
  );
const meta = (html: string, attr: string, key: string) =>
  html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];

describeDb('référencement (intégration)', () => {
  let auth: { Authorization: string };
  let cloudyId: string;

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
    const base = await Ingredient.create({
      name: 'Base',
      unit: 'kg',
      pricePerUnit: 60.14,
      category: 'base',
    });
    cloudyId = (
      await Recipe.create({
        name: 'Cloudy Cake',
        description: 'Ultra-léger et fondant. Une crème aérienne.',
        categories: ['gateau'],
        images: ['/api/files/abc123', '/images/recipes/x.svg'],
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
    await Recipe.create({
      name: 'Ancienne recette',
      isActive: false,
      variants: [{ sizeName: 'S', portions: 1, ingredients: [], appliances: [] }],
    });
  });

  afterAll(async () => {
    delete process.env.SERVE_FRONTEND;
    delete process.env.SERVE_FRONTEND_DIR;
    delete process.env.PUBLIC_SITE_URL;
    fs.rmSync(dist, { recursive: true, force: true });
    await clearAll();
    await mongoose.disconnect();
  });

  it('robots.txt : admin, connexion et API exclus ; photos et sitemap autorisés', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    for (const line of [
      'Disallow: /admin',
      'Disallow: /auth',
      'Disallow: /api/',
      'Allow: /api/files/',
      `Sitemap: ${SITE}/sitemap.xml`,
    ]) {
      expect(res.text).toContain(line);
    }
  });

  it('sitemap.xml : seulement les pages publiques et canoniques', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('xml');
    const locs = [...res.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual([
      `${SITE}/`,
      `${SITE}/catalogue`,
      `${SITE}/notre-histoire`,
      `${SITE}/savoir-faire`,
      `${SITE}/contact`,
      `${SITE}/catalogue/cloudy-cake`,
    ]);
    expect(res.text).toContain(`<image:loc>${SITE}/api/files/abc123</image:loc>`);
    expect(res.text).not.toContain('.svg');
    expect(res.text).not.toContain('admin');
  });

  it('page d’une création : titre, description, canonique, Open Graph, JSON-LD conformes au contenu', async () => {
    const res = await request(app).get('/catalogue/cloudy-cake');
    expect(res.status).toBe(200);
    const html = res.text;
    expect(html).toContain(
      '<title>Cloudy Cake — à partir de 7.52 DT / portion | Mariem&#39;s Sweet Kitchen</title>'.replace(
        '&#39;',
        "'"
      )
    );
    expect(meta(html, 'name', 'description')).toContain('Ultra-léger et fondant.');
    expect(meta(html, 'name', 'description')).not.toBe('défaut');
    expect(html).toContain(`<link rel="canonical" href="${SITE}/catalogue/cloudy-cake">`);
    expect(meta(html, 'property', 'og:image')).toBe(`${SITE}/api/files/abc123`);
    expect(meta(html, 'property', 'og:type')).toBe('product');
    expect(meta(html, 'name', 'twitter:card')).toBe('summary_large_image');
    expect(meta(html, 'name', 'robots')).toBe('index,follow');
    // contenu lisible sans JavaScript
    expect(html).toMatch(/<div id="root"><div class="seo-snapshot">[\s\S]*<h1>Cloudy Cake<\/h1>/);
    expect(html).toContain('7.52 DT / portion');

    const ld = ldOf(html);
    const product = ld.find((d) => d['@type'] === 'Product');
    expect(product).toMatchObject({
      name: 'Cloudy Cake',
      url: `${SITE}/catalogue/cloudy-cake`,
      image: [`${SITE}/api/files/abc123`],
    });
    const offers = product.offers;
    expect(offers[0]).toMatchObject({
      '@type': 'Offer',
      price: '7.52',
      priceCurrency: 'TND',
      priceSpecification: { referenceQuantity: { value: 1, unitText: 'portion' } },
    });
    expect(offers[1]).toMatchObject({
      name: 'Gâteau entier',
      price: '60.14',
      priceCurrency: 'TND',
    });
    const raw = JSON.stringify(ld);
    for (const invented of ['aggregateRating', 'review', 'availability', 'openingHours']) {
      expect([invented, raw.includes(invented)]).toEqual([invented, false]);
    }
    expect(ld.find((d) => d['@type'] === 'BreadcrumbList').itemListElement).toHaveLength(3);
  });

  it('accueil et catalogue : entreprise sans coordonnées inventées', async () => {
    const home = await request(app).get('/');
    expect(home.status).toBe(200);
    const bakery = ldOf(home.text).find((d) => d['@type'] === 'Bakery');
    expect(bakery).toMatchObject({
      name: "Mariem's Sweet Kitchen",
      url: `${SITE}/`,
      currenciesAccepted: 'TND',
    });
    for (const k of ['telephone', 'address', 'email', 'sameAs', 'areaServed']) {
      expect([k, k in bakery]).toEqual([k, false]);
    }
    const cat = await request(app).get('/catalogue');
    expect(cat.text).toContain(`<link rel="canonical" href="${SITE}/catalogue">`);
    expect(ldOf(cat.text).find((d) => d['@type'] === 'ItemList').itemListElement).toHaveLength(1);
  });

  it('fiche du commerce : seules les informations saisies sont annoncées', async () => {
    const bad = await request(app)
      .put('/api/business')
      .set(auth)
      .send({ instagramUrl: 'instagram.com/x' });
    expect(bad.status).toBe(400);
    expect((await request(app).put('/api/business').send({ phone: '+21622123456' })).status).toBe(
      401
    );
    const ok = await request(app)
      .put('/api/business')
      .set(auth)
      .send({ phone: '+216 22 123 456', instagramUrl: 'https://instagram.com/ma-patisserie' });
    expect(ok.status).toBe(200);
    expect((await request(app).get('/api/business')).body.data.profile).toMatchObject({
      phone: '+216 22 123 456',
      address: '',
    });
    const bakery = ldOf((await request(app).get('/')).text).find((d) => d['@type'] === 'Bakery');
    expect(bakery.telephone).toBe('+216 22 123 456');
    expect(bakery.sameAs).toEqual(['https://instagram.com/ma-patisserie']);
    expect(bakery.address).toBeUndefined();
  });

  it('anciennes adresses → redirection permanente vers l’adresse lisible', async () => {
    expect((await request(app).get(`/recipes/${cloudyId}`)).headers.location).toBe(
      '/catalogue/cloudy-cake'
    );
    expect((await request(app).get(`/recipes/${cloudyId}`)).status).toBe(301);
    expect((await request(app).get('/recipes')).headers.location).toBe('/catalogue');
    expect((await request(app).get(`/catalogue/${cloudyId}`)).headers.location).toBe(
      '/catalogue/cloudy-cake'
    );
    expect((await request(app).get('/catalogue/CLOUDY-CAKE')).headers.location).toBe(
      '/catalogue/cloudy-cake'
    );
    expect((await request(app).get('/catalogue/')).headers.location).toBe('/catalogue');
  });

  it('page inconnue et création inactive : vrai code 404, non indexées', async () => {
    for (const url of [
      '/catalogue/ancienne-recette',
      '/catalogue/nexiste-pas',
      '/page-au-hasard',
    ]) {
      const res = await request(app).get(url);
      expect([url, res.status]).toEqual([url, 404]);
      expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
      expect(meta(res.text, 'name', 'robots')).toBe('noindex,nofollow');
    }
  });

  it('espace admin et connexion : non indexés', async () => {
    for (const url of ['/admin', '/admin/cash', '/auth/login']) {
      const res = await request(app).get(url);
      expect([url, res.status]).toEqual([url, 200]);
      expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
      expect(res.text).not.toContain('rel="canonical"');
    }
  });

  it('prix masqués : ni prix dans le titre ni offre dans les données structurées', async () => {
    await Settings.create({ key: 'catalogShowPrices', value: 0, label: 'x' });
    const html = (await request(app).get('/catalogue/cloudy-cake')).text;
    expect(html).toContain('<title>Cloudy Cake | ');
    expect(ldOf(html).find((d) => d['@type'] === 'Product').offers).toBeUndefined();
    await Settings.deleteOne({ key: 'catalogShowPrices' });
  });

  it('pages Notre histoire, Savoir-faire, Contact : indexables, titres uniques, rien d’inventé', async () => {
    const titles = new Set<string>();
    for (const url of ['/notre-histoire', '/savoir-faire', '/contact']) {
      const res = await request(app).get(url);
      expect([url, res.status]).toEqual([url, 200]);
      expect(res.headers['x-robots-tag']).toBeUndefined();
      expect(res.text).toContain(`<link rel="canonical" href="${SITE}${url}">`);
      titles.add(res.text.match(/<title>([^<]*)<\/title>/)![1]);
      expect(ldOf(res.text).some((d) => d['@type'] === 'BreadcrumbList')).toBe(true);
      expect(res.text).not.toMatch(/aggregateRating|review|depuis 19|depuis 20/i);
    }
    expect(titles.size).toBe(3);
    // histoire saisie par l'atelier : publiée telle quelle
    await request(app)
      .put('/api/business')
      .set(auth)
      .send({ story: 'Premier paragraphe.\n\nDeuxième paragraphe.' })
      .expect(200);
    const story = (await request(app).get('/notre-histoire')).text;
    expect(story).toContain('<p>Premier paragraphe.</p><p>Deuxième paragraphe.</p>');
    await request(app).put('/api/business').set(auth).send({ story: '' }).expect(200);
  });

  it('photo d’accueil : seulement une photo envoyée depuis l’admin ; partage de l’accueil', async () => {
    const bad = await request(app)
      .put('/api/business')
      .set(auth)
      .send({ heroImage: 'https://ailleurs.example/photo.jpg' });
    expect(bad.status).toBe(400);
    await request(app)
      .put('/api/business')
      .set(auth)
      .send({ heroImage: '/api/files/0123456789abcdef01234567' })
      .expect(200);
    const html = (await request(app).get('/')).text;
    expect(meta(html, 'property', 'og:image')).toBe(`${SITE}/api/files/0123456789abcdef01234567`);
    await request(app).put('/api/business').set(auth).send({ heroImage: '' }).expect(200);
  });

  it('formulaire de contact : validé, limité, refusé proprement sans Telegram', async () => {
    expect((await request(app).get('/api/business')).body.data.contactForm).toBe(false);
    const bad = await request(app).post('/api/contact').send({ name: 'A', message: 'Bonjour' });
    expect(bad.status).toBe(400);
    const noReply = await request(app)
      .post('/api/contact')
      .send({ name: 'Amel', message: 'Bonjour, une question' });
    expect(noReply.body.message).toMatch(/téléphone ou un e-mail/);
    // robot (champ invisible rempli) : réponse normale, rien d'envoyé
    const bot = await request(app)
      .post('/api/contact')
      .send({ name: 'x', website: 'spam.example', message: 'spam' });
    expect(bot.status).toBe(200);
    const off = await request(app)
      .post('/api/contact')
      .send({ name: 'Amel', phone: '+216 22 123 456', message: 'Bonjour, une question' });
    expect(off.status).toBe(503);
  });

  it('formulaire de contact avec Telegram : message échappé, fautes non comptées, envois limités', async () => {
    const enabled = jest.spyOn(TelegramService, 'isEnabled').mockReturnValue(true);
    const send = jest.spyOn(TelegramService, 'sendChecked').mockResolvedValue(true);
    try {
      // des fautes de saisie répétées ne bloquent pas le visiteur
      for (let i = 0; i < 8; i++) {
        const r = await request(app).post('/api/contact').send({ name: 'A', message: 'Bonjour' });
        expect(r.status).toBe(400);
      }
      const ok = await request(app).post('/api/contact').send({
        name: 'Amel <b>',
        email: 'amel@example.com',
        message: '<script>x</script> une question',
      });
      expect(ok.status).toBe(200);
      const text = send.mock.calls[0][0];
      expect(text).toContain('&lt;script&gt;');
      expect(text).not.toContain('<script>');
      expect(text).toContain('Amel &lt;b&gt;');

      // au plus 5 messages transmis par heure et par adresse
      let accepted = 1;
      let limited = false;
      for (let i = 0; i < 6 && !limited; i++) {
        const r = await request(app)
          .post('/api/contact')
          .send({ name: 'Amel', phone: '+216 22 123 456', message: 'Encore une question' });
        if (r.status === 429) {
          limited = true;
        } else {
          accepted++;
        }
      }
      expect(limited).toBe(true);
      expect(accepted).toBeLessThanOrEqual(5);
    } finally {
      enabled.mockRestore();
      send.mockRestore();
    }
  });
});
