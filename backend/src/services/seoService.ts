import { CatalogItem, perUnitPackaging } from './catalogService';
import { BRAND_FILES } from '../config/brand';
import { PublicProfile } from '../models/BusinessProfile';
import { UNIT_LABELS } from './commercialPricing';
import { CRAFT_POINTS, STORY_DEFAULT } from '../config/publicPages';

/**
 * PAGES LISIBLES PAR LES MOTEURS DE RECHERCHE ET LES RÉSEAUX SOCIAUX
 *
 * Le site est une application React (affichage par le navigateur). Pour que
 * Google, Facebook, WhatsApp… lisent le nom, la description, la photo et le prix
 * sans exécuter le JavaScript, le serveur ajoute à la page :
 *  - titre, description, adresse canonique, Open Graph et carte Twitter/X ;
 *  - données structurées Schema.org (JSON-LD) ;
 *  - une version HTML simple du contenu dans #root, remplacée par React au chargement.
 * Tout vient des mêmes données que le site (catalogue, fiche du commerce) :
 * rien n'est inventé (pas d'avis, pas de note, pas d'adresse ni d'horaires non saisis).
 */

export const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** JSON dans <script> : aucun « </script> » possible. */
const jsonLd = (data: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

export const money = (n: number) => n.toFixed(2);

export interface PageMeta {
  status: number;
  title: string;
  description: string;
  canonical: string | null;
  robots: 'index,follow' | 'noindex,nofollow';
  image: string;
  type: 'website' | 'product';
  jsonLd: unknown[];
  body: string;
}

export interface SeoContext {
  site: string; // https://… sans « / » final
  profile: PublicProfile;
}

const abs = (site: string, url: string) => (/^https?:\/\//.test(url) ? url : `${site}${url}`);

/** Photo partageable : les illustrations SVG ne s'affichent pas sur Facebook / WhatsApp. */
export function shareImage(ctx: SeoContext, item?: CatalogItem | null) {
  const photo = item?.images.find((u) => !/\.svg$/i.test(u));
  return photo ? abs(ctx.site, photo) : `${ctx.site}${BRAND_FILES.share}`;
}

export function priceText(item: CatalogItem): string | null {
  if (!item.fromPrice) {
    return null;
  }
  const unit = item.fromPrice.unit;
  return unit === 'whole'
    ? `à partir de ${money(item.fromPrice.price)} DT`
    : `à partir de ${money(item.fromPrice.price)} DT / ${UNIT_LABELS[unit].one}`;
}

function businessJsonLd(ctx: SeoContext) {
  const p = ctx.profile;
  const sameAs = [p.facebookUrl, p.instagramUrl, p.tiktokUrl].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'Bakery',
    '@id': `${ctx.site}/#business`,
    name: p.name,
    url: `${ctx.site}/`,
    logo: `${ctx.site}${BRAND_FILES.logo}`,
    image: `${ctx.site}${BRAND_FILES.share}`,
    ...(p.description ? { description: p.description } : {}),
    ...(p.phone ? { telephone: p.phone } : {}),
    ...(p.email ? { email: p.email } : {}),
    ...(p.address
      ? { address: { '@type': 'PostalAddress', streetAddress: p.address, addressCountry: 'TN' } }
      : {}),
    ...(p.serviceArea ? { areaServed: p.serviceArea } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    currenciesAccepted: 'TND',
    paymentAccepted: 'Cash',
  };
}

/** Prix dégressifs visibles sur la fiche : un prix unitaire par tranche de quantité. */
// prix affichés = prix unitaire + emballage obligatoire par unité (comme la fiche)
const tierSpecs = (v: CatalogItem['variants'][number], unitText: string, pack = 0) =>
  v.sale.tiers.map((t) => ({
    '@type': 'UnitPriceSpecification',
    price: money(t.unitSalePrice + pack),
    priceCurrency: 'TND',
    referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitText },
    eligibleQuantity: {
      '@type': 'QuantitativeValue',
      minValue: t.minQuantity,
      ...(t.maxQuantity ? { maxValue: t.maxQuantity } : {}),
      unitText,
    },
  }));

function productJsonLd(ctx: SeoContext, item: CatalogItem, url: string) {
  const images = item.images.filter((u) => !/\.svg$/i.test(u)).map((u) => abs(ctx.site, u));
  const offers = item.variants.flatMap((v) => {
    const out = [];
    if (v.sale.unitSalePrice !== null && v.sale.unit !== 'whole') {
      const unit = UNIT_LABELS[v.sale.unit].one;
      const pack = perUnitPackaging(v.packaging, v.sale.unit);
      out.push({
        '@type': 'Offer',
        name: `${v.sizeName} — à la ${unit}`,
        price: money(v.sale.unitSalePrice + pack),
        priceCurrency: 'TND',
        url,
        priceSpecification: (() => {
          const normal = {
            '@type': 'UnitPriceSpecification',
            price: money(v.sale.unitSalePrice + pack),
            priceCurrency: 'TND',
            referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitText: unit },
          };
          const tiers = tierSpecs(v, unit, pack);
          return tiers.length ? [normal, ...tiers] : normal;
        })(),
      });
    }
    if (v.price !== null && (v.sale.unit === 'whole' || v.sale.allowWhole)) {
      const pack = perUnitPackaging(v.packaging, 'whole');
      out.push({
        '@type': 'Offer',
        name: v.sale.wholeLabel || v.sizeName,
        price: money(v.price + pack),
        priceCurrency: 'TND',
        url,
        // paliers seulement si l'entier est le format principal (même règle que la commande)
        ...(v.sale.unit === 'whole' && v.sale.tiers.length
          ? { priceSpecification: tierSpecs(v, UNIT_LABELS.whole.one, pack) }
          : {}),
      });
    }
    return out;
  });
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: item.name,
    description: item.description || item.summary,
    url,
    ...(images.length ? { image: images } : {}),
    ...(item.categories[0] ? { category: item.categories[0] } : {}),
    brand: { '@type': 'Brand', name: ctx.profile.name },
    ...(offers.length ? { offers: offers.length === 1 ? offers[0] : offers } : {}),
  };
}

const breadcrumb = (ctx: SeoContext, items: { name: string; url: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: it.name,
    item: it.url,
  })),
});

const nav = (ctx: SeoContext) =>
  `<header class="seo-header"><a href="/">${esc(ctx.profile.name)}</a><nav aria-label="Navigation"><a href="/">Accueil</a> · <a href="/catalogue">Catalogue</a> · <a href="/notre-histoire">Notre histoire</a> · <a href="/savoir-faire">Savoir-faire</a> · <a href="/contact">Contact</a></nav></header>`;

const card = (item: CatalogItem) => {
  const price = priceText(item);
  return `<li><a href="/catalogue/${esc(item.slug)}"><strong>${esc(item.name)}</strong></a>${
    item.summary ? ` — ${esc(item.summary)}` : ''
  }${price ? ` <span>(${esc(price)})</span>` : ''}</li>`;
};

const categoriesText = (items: CatalogItem[]) => {
  const cats = Array.from(new Set(items.flatMap((i) => i.categories))).slice(0, 5);
  return cats.length ? cats.join(', ') : '';
};

export function homePage(ctx: SeoContext, items: CatalogItem[]): PageMeta {
  const p = ctx.profile;
  const cats = categoriesText(items);
  const description =
    p.description ||
    `Pâtisserie artisanale faite maison, sur commande${cats ? ` : ${cats}` : ''}. Choisissez votre création et la date, puis réglez en espèces à la récupération.`;
  return {
    status: 200,
    title: `${p.name} — Pâtisserie artisanale faite maison sur commande`,
    description: description.slice(0, 300),
    canonical: `${ctx.site}/`,
    robots: 'index,follow',
    image: p.heroImage
      ? abs(ctx.site, p.heroImage)
      : shareImage(
          ctx,
          items.find((i) => i.images.some((u) => !/\.svg$/i.test(u)))
        ),
    type: 'website',
    jsonLd: [
      businessJsonLd(ctx),
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        '@id': `${ctx.site}/#website`,
        name: p.name,
        url: `${ctx.site}/`,
        inLanguage: 'fr',
        publisher: { '@id': `${ctx.site}/#business` },
      },
    ],
    body: `${nav(ctx)}<main><h1>${esc(p.name)}</h1><p>${esc(description)}</p><h2>Nos créations</h2><ul>${items
      .slice(0, 12)
      .map(card)
      .join('')}</ul><p><a href="/catalogue">Voir tout le catalogue</a></p></main>`,
  };
}

export function cataloguePage(ctx: SeoContext, items: CatalogItem[]): PageMeta {
  const cats = categoriesText(items);
  return {
    status: 200,
    title: `Catalogue — gâteaux et pâtisseries faits maison | ${ctx.profile.name}`,
    description: `Toutes nos créations faites maison${cats ? ` (${cats})` : ''} : photos, formats et prix. Commandez en ligne, paiement en espèces à la récupération.`,
    canonical: `${ctx.site}/catalogue`,
    robots: 'index,follow',
    image: shareImage(
      ctx,
      items.find((i) => i.images.some((u) => !/\.svg$/i.test(u)))
    ),
    type: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `Catalogue ${ctx.profile.name}`,
        itemListElement: items.map((it, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${ctx.site}/catalogue/${it.slug}`,
          name: it.name,
        })),
      },
      breadcrumb(ctx, [
        { name: 'Accueil', url: `${ctx.site}/` },
        { name: 'Catalogue', url: `${ctx.site}/catalogue` },
      ]),
    ],
    body: `${nav(ctx)}<main><h1>Notre catalogue</h1><p>Créations faites maison, sur commande.</p><ul>${items
      .map(card)
      .join('')}</ul></main>`,
  };
}

export function productPage(ctx: SeoContext, item: CatalogItem): PageMeta {
  const url = `${ctx.site}/catalogue/${item.slug}`;
  const price = priceText(item);
  const description = [item.summary || item.description, price ? `Prix : ${price}.` : '']
    .filter(Boolean)
    .join(' ')
    .slice(0, 300);
  const formats = item.variants
    .map((v) => {
      const bits = [];
      if (v.sale.unitSalePrice !== null && v.sale.unit !== 'whole') {
        bits.push(`${money(v.sale.unitSalePrice)} DT / ${UNIT_LABELS[v.sale.unit].one}`);
      }
      if (v.price !== null && (v.sale.unit === 'whole' || v.sale.allowWhole)) {
        bits.push(`${v.sale.wholeLabel || 'entier'} : ${money(v.price)} DT`);
      }
      return `<li>${esc(v.sizeName)} (${v.portions} portion${v.portions > 1 ? 's' : ''})${
        bits.length ? ` — ${esc(bits.join(' · '))}` : ''
      }</li>`;
    })
    .join('');
  return {
    status: 200,
    title: `${item.name}${price ? ` — ${price}` : ''} | ${ctx.profile.name}`,
    description,
    canonical: url,
    robots: 'index,follow',
    image: shareImage(ctx, item),
    type: 'product',
    jsonLd: [
      productJsonLd(ctx, item, url),
      breadcrumb(ctx, [
        { name: 'Accueil', url: `${ctx.site}/` },
        { name: 'Catalogue', url: `${ctx.site}/catalogue` },
        { name: item.name, url },
      ]),
    ],
    body: `${nav(ctx)}<main><nav aria-label="Fil d’Ariane"><a href="/">Accueil</a> › <a href="/catalogue">Catalogue</a> › ${esc(
      item.name
    )}</nav><article><h1>${esc(item.name)}</h1>${
      item.images[0]
        ? `<img src="${esc(item.images[0])}" alt="${esc(item.name)}" width="600" height="450">`
        : ''
    }<p>${esc(item.description || item.summary)}</p>${
      item.recommendations.length
        ? `<ul>${item.recommendations.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`
        : ''
    }<h2>Formats et prix</h2><ul>${formats}</ul></article></main>`,
  };
}

const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n|\n/)
    .map((t) => t.trim())
    .filter(Boolean);

/** Pages éditoriales : Notre histoire, Savoir-faire, Contact. */
export function editorialPage(
  ctx: SeoContext,
  page: 'notre-histoire' | 'savoir-faire' | 'contact'
): PageMeta {
  const p = ctx.profile;
  const url = `${ctx.site}/${page}`;
  let title: string;
  let h1: string;
  let description: string;
  let content: string;
  if (page === 'notre-histoire') {
    const story = p.story ? paragraphs(p.story) : STORY_DEFAULT;
    h1 = 'Notre histoire';
    title = `Notre histoire — ${p.name}`;
    description = story.join(' ').slice(0, 300);
    content = story.map((t) => `<p>${esc(t)}</p>`).join('');
  } else if (page === 'savoir-faire') {
    h1 = 'Notre savoir-faire';
    title = `Savoir-faire — pâtisserie artisanale faite maison | ${p.name}`;
    description = `${CRAFT_POINTS.map((c) => c.title).join(', ')}.`;
    content = CRAFT_POINTS.map((c) => `<h2>${esc(c.title)}</h2><p>${esc(c.text)}</p>`).join('');
  } else {
    h1 = 'Contact';
    title = `Contact et commandes — ${p.name}`;
    const channels = [
      p.phone && `Téléphone : ${p.phone}`,
      p.whatsapp && `WhatsApp : ${p.whatsapp}`,
      p.email && `E-mail : ${p.email}`,
      p.address && `Adresse : ${p.address}`,
      p.serviceArea && `Zone : ${p.serviceArea}`,
      p.openingHours && `Horaires : ${p.openingHours}`,
    ].filter(Boolean) as string[];
    description = `Contactez ${p.name} pour une commande ou une question${
      channels.length ? ` : ${channels.slice(0, 2).join(', ')}` : ''
    }.`;
    content = channels.length
      ? `<ul>${channels.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`
      : '<p>Commandez directement depuis le catalogue : nous vous rappelons pour confirmer.</p>';
  }
  return {
    status: 200,
    title,
    description: description.slice(0, 300),
    canonical: url,
    robots: 'index,follow',
    image: p.heroImage ? abs(ctx.site, p.heroImage) : `${ctx.site}${BRAND_FILES.share}`,
    type: 'website',
    jsonLd: [
      ...(page === 'contact' ? [businessJsonLd(ctx)] : []),
      breadcrumb(ctx, [
        { name: 'Accueil', url: `${ctx.site}/` },
        { name: h1, url },
      ]),
    ],
    body: `${nav(ctx)}<main><h1>${esc(h1)}</h1>${content}<p><a href="/catalogue">Voir le catalogue</a></p></main>`,
  };
}

export function privatePage(ctx: SeoContext): PageMeta {
  return {
    status: 200,
    title: `Espace de gestion — ${ctx.profile.name}`,
    description: 'Espace réservé.',
    canonical: null,
    robots: 'noindex,nofollow',
    image: `${ctx.site}${BRAND_FILES.share}`,
    type: 'website',
    jsonLd: [],
    body: '',
  };
}

export function notFoundPage(ctx: SeoContext): PageMeta {
  return {
    status: 404,
    title: `Page introuvable — ${ctx.profile.name}`,
    description: 'Cette page n’existe pas ou plus.',
    canonical: null,
    robots: 'noindex,nofollow',
    image: `${ctx.site}${BRAND_FILES.share}`,
    type: 'website',
    jsonLd: [],
    body: `${nav(ctx)}<main><h1>Page introuvable</h1><p>Cette page n’existe pas ou plus. <a href="/catalogue">Voir le catalogue</a>.</p></main>`,
  };
}

/** Insère les balises et le contenu dans la page de l'application. */
export function renderHtml(template: string, meta: PageMeta, ctx: SeoContext): string {
  const tags = [
    `<meta name="description" content="${esc(meta.description)}">`,
    `<meta name="robots" content="${meta.robots}">`,
    meta.canonical ? `<link rel="canonical" href="${esc(meta.canonical)}">` : '',
    `<meta property="og:site_name" content="${esc(ctx.profile.name)}">`,
    `<meta property="og:locale" content="fr_FR">`,
    `<meta property="og:type" content="${meta.type === 'product' ? 'product' : 'website'}">`,
    `<meta property="og:title" content="${esc(meta.title)}">`,
    `<meta property="og:description" content="${esc(meta.description)}">`,
    meta.canonical ? `<meta property="og:url" content="${esc(meta.canonical)}">` : '',
    `<meta property="og:image" content="${esc(meta.image)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(meta.title)}">`,
    `<meta name="twitter:description" content="${esc(meta.description)}">`,
    `<meta name="twitter:image" content="${esc(meta.image)}">`,
    ...meta.jsonLd.map(jsonLd),
  ]
    .filter(Boolean)
    .join('\n    ');
  return template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(meta.title)}</title>`)
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/\s*<meta name="robots"[^>]*>/, '')
    .replace('</head>', `    ${tags}\n  </head>`)
    .replace(
      '<div id="root"></div>',
      `<div id="root">${meta.body ? `<div class="seo-snapshot">${meta.body}</div>` : ''}</div>`
    );
}
