import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { asyncHandler } from '../middleware/errorHandler';
import { Recipe } from '../models/Recipe';
import mongoose from 'mongoose';
import {
  DEFAULT_BUSINESS_NAME,
  getPublicProfile,
  PUBLIC_PROFILE_FIELDS,
  PublicProfile,
} from '../models/BusinessProfile';

const defaultProfile = (): PublicProfile => {
  const p = {} as PublicProfile;
  for (const f of PUBLIC_PROFILE_FIELDS) {
    p[f] = f === 'name' ? DEFAULT_BUSINESS_NAME : '';
  }
  return p;
};
import { findCatalogItem, listCatalog } from '../services/catalogService';
import {
  cataloguePage,
  editorialPage,
  esc,
  homePage,
  notFoundPage,
  PageMeta,
  privatePage,
  productPage,
  renderHtml,
  SeoContext,
} from '../services/seoService';

/**
 * Référencement : robots.txt, sitemap.xml, et pages de l'application préparées
 * pour les moteurs de recherche (balises, données structurées, contenu HTML).
 */

/** Adresse officielle du site (canonique) : PUBLIC_SITE_URL, sinon l'adresse appelée. */
export function siteUrl(req: Request): string {
  const env = (process.env.PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (env) {
    return env;
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] || req.protocol;
  return `${proto}://${req.get('host')}`;
}

export const seoRouter = express.Router();

// @route GET /robots.txt
seoRouter.get('/robots.txt', (req: Request, res: Response) => {
  const site = siteUrl(req);
  res
    .type('text/plain')
    .set('Cache-Control', 'public, max-age=3600')
    .send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /auth',
        'Disallow: /api/',
        'Allow: /api/files/', // photos des créations
        '',
        `Sitemap: ${site}/sitemap.xml`,
        '',
      ].join('\n')
    );
});

// @route GET /sitemap.xml — seulement les pages publiques et canoniques
seoRouter.get(
  '/sitemap.xml',
  asyncHandler(async (req: Request, res: Response) => {
    const site = siteUrl(req);
    const recipes = await Recipe.find({ isActive: true, slug: { $exists: true, $ne: '' } })
      .select('slug updatedAt images')
      .sort({ createdAt: -1 })
      .lean();
    const day = (d?: Date) => (d ? new Date(d).toISOString().slice(0, 10) : undefined);
    const latest = recipes.reduce<Date | undefined>(
      (m, r) => (!m || (r.updatedAt && r.updatedAt > m) ? r.updatedAt : m),
      undefined
    );
    const url = (loc: string, lastmod?: string, images: string[] = []) =>
      `  <url>\n    <loc>${esc(loc)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}${images
        .map((i) => `\n    <image:image><image:loc>${esc(i)}</image:loc></image:image>`)
        .join('')}\n  </url>`;
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
      url(`${site}/`, day(latest)),
      url(`${site}/catalogue`, day(latest)),
      url(`${site}/notre-histoire`),
      url(`${site}/savoir-faire`),
      url(`${site}/contact`),
      ...recipes.map((r) =>
        url(
          `${site}/catalogue/${r.slug}`,
          day(r.updatedAt),
          (r.images || [])
            .filter((i: string) => !/\.svg$/i.test(i))
            .map((i: string) => (i.startsWith('http') ? i : `${site}${i}`))
        )
      ),
      '</urlset>',
      '',
    ].join('\n');
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
  })
);

let templateCache: { file: string; html: string } | null = null;
const readTemplate = (file: string) => {
  if (!templateCache || templateCache.file !== file) {
    templateCache = { file, html: fs.readFileSync(file, 'utf8') };
  }
  return templateCache.html;
};

/**
 * Pages de l'application (site servi par le serveur) : redirections des anciennes
 * adresses, bon code HTTP (404 si la page n'existe pas), pages privées non indexées.
 */
export function spaHandler(distDir: string) {
  const indexFile = path.join(distDir, 'index.html');
  return asyncHandler(async (req: Request, res: Response) => {
    const p = req.path;
    // adresses canoniques : sans « / » final, en minuscules pour les créations
    if (p.length > 1 && p.endsWith('/')) {
      return res.redirect(301, p.replace(/\/+$/, '') + (req.url.slice(p.length) || ''));
    }
    if (p === '/recipes') {
      return res.redirect(301, '/catalogue');
    }
    // base indisponible : l'application s'affiche quand même (sans contenu préparé)
    if (mongoose.connection.readyState !== 1) {
      const fallback: SeoContext = { site: siteUrl(req), profile: defaultProfile() };
      const meta = /^\/(admin|auth)(\/|$)/.test(p) ? privatePage(fallback) : null;
      if (meta) {
        res.set('X-Robots-Tag', 'noindex, nofollow');
      }
      const html = readTemplate(indexFile);
      return res
        .status(200)
        .set('Cache-Control', 'no-cache')
        .type('html')
        .send(meta ? renderHtml(html, meta, fallback) : html);
    }
    const old = p.match(/^\/recipes\/([^/]+)$/);
    if (old) {
      const found = await findCatalogItem(decodeURIComponent(old[1]));
      if (found) {
        return res.redirect(301, `/catalogue/${found.item.slug}`);
      }
    }
    const prod = p.match(/^\/catalogue\/([^/]+)$/);
    if (prod && prod[1] !== prod[1].toLowerCase()) {
      return res.redirect(301, `/catalogue/${prod[1].toLowerCase()}`);
    }

    const ctx: SeoContext = { site: siteUrl(req), profile: await getPublicProfile() };
    let meta: PageMeta;
    if (p === '/' || p === '/catalogue') {
      const { items } = await listCatalog();
      meta = p === '/' ? homePage(ctx, items) : cataloguePage(ctx, items);
    } else if (prod) {
      const key = decodeURIComponent(prod[1]);
      const found = await findCatalogItem(key);
      // ancien lien par identifiant : vers l'adresse lisible (une seule adresse indexée)
      if (found && found.item.slug !== key) {
        return res.redirect(301, `/catalogue/${found.item.slug}`);
      }
      meta = found ? productPage(ctx, found.item) : notFoundPage(ctx);
    } else if (p === '/notre-histoire' || p === '/savoir-faire' || p === '/contact') {
      meta = editorialPage(ctx, p.slice(1) as 'notre-histoire' | 'savoir-faire' | 'contact');
    } else if (/^\/(admin|auth)(\/|$)/.test(p)) {
      meta = privatePage(ctx);
    } else {
      meta = notFoundPage(ctx);
    }
    if (meta.robots.startsWith('noindex')) {
      res.set('X-Robots-Tag', 'noindex, nofollow');
    }
    res
      .status(meta.status)
      .set('Cache-Control', 'no-cache')
      .type('html')
      .send(renderHtml(readTemplate(indexFile), meta, ctx));
  });
}
