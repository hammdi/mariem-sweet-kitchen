#!/usr/bin/env node
/**
 * Images de l'identité visuelle dans frontend/public/brand/, à partir du KIT DE MARQUE
 * (concept « Baklawa blossom », dossier « Pastry brand kit ») :
 *   - symboles du kit (sans nom, copiés tels quels, voir docs/identite-visuelle.md) :
 *     symbol.svg, symbol-light.svg, logo-icon.svg / logo-icon-light.svg (sans filets,
 *     < 120 px), favicon.svg, instagram-profile.png, facebook-profile.png ;
 *   - générés ici avec le NOM passé en argument, typographies et couleurs du kit :
 *     logo-horizontal.svg/.png, logo-compact.svg/.png (PNG transparents),
 *     og-default.jpg (partage), facebook-cover.jpg,
 *     favicon-32.png, icon-192.png, logo-512.png, logo-icon-512.png, apple-touch-icon.png.
 *
 * Le nom n'est pas inventé : c'est celui de l'atelier, passé en argument. Sur le site,
 * le nom affiché vient de la fiche du commerce (Paramètres → Commerce).
 *
 * Usage (depuis la racine du projet) :
 *   npx -y playwright@1.52.0 install chromium      # une fois
 *   npx -y -p playwright@1.52.0 node scripts/brand/generate.js --name "Nom de l'atelier"
 * Options : --tagline "Pâtisserie artisanale" · --svg-only (sans navigateur)
 * (PLAYWRIGHT_MODULE=/chemin/vers/node_modules/playwright si le module n'est pas trouvé)
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const args = process.argv.slice(2);
const arg = (k) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const NAME = (arg('name') || '').replace(/'/g, '\u2019'); // apostrophe typographique (Elsie)
if (!NAME.trim()) {
  console.error('Indiquez le nom : --name "Nom de l’atelier"');
  process.exit(1);
}
const TAGLINE = arg('tagline') || 'Pâtisserie artisanale';
const OUT = path.resolve(__dirname, '../../frontend/public/brand');
const svgOnly = args.includes('--svg-only');

// Couleurs du guide de marque (à garder en phase avec frontend/src/brand/brand.ts)
const C = {
  chocolat: '#3E2318',
  terreCuite: '#A8482A',
  caramel: '#C07A3A',
  orMiel: '#D9A74A',
  semoule: '#F1E1C6',
  ivoire: '#FBF4E6',
};
const TITLE = "Elsie, Georgia, 'Times New Roman', serif";
const BODY = "'Alegreya Sans', 'Helvetica Neue', Arial, sans-serif";
const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Contenu d'un symbole du kit (viewBox 512), pour l'insérer dans un autre SVG. */
const readSymbol = (file) => {
  const p = path.join(OUT, file);
  if (!fs.existsSync(p)) {
    console.error(
      `Symbole manquant : ${p} (copier les SVG du kit, voir docs/identite-visuelle.md)`
    );
    process.exit(1);
  }
  const svg = fs.readFileSync(p, 'utf8');
  return svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
};
const SYMBOL = readSymbol('symbol.svg'); // avec filets (≥ 120 px)
const SYMBOL_SMALL = readSymbol('logo-icon.svg'); // sans filets (petites tailles)

const symbolAt = (inner, x, y, size) =>
  `<g transform="translate(${x} ${y}) scale(${size / 512})">${inner}</g>`;
const symbolSvg = (inner, size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">${inner}</svg>`;

// Largeur approximative du nom en Elsie pour dimensionner les SVG
const nameWidth = (px) => Math.ceil(NAME.length * px * 0.55);

function horizontalSvg() {
  const h = 160;
  const titlePx = 48;
  const w = Math.max(460, 176 + nameWidth(titlePx) + 24);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(NAME)}">
  ${symbolAt(SYMBOL, 8, 8, 144)}
  <text x="172" y="88" font-family="${TITLE}" font-size="${titlePx}" fill="${C.chocolat}">${esc(NAME)}</text>
  <text x="174" y="120" font-family="${BODY}" font-weight="700" font-size="13" letter-spacing="4.2" fill="${C.terreCuite}">${esc(TAGLINE.toUpperCase())}</text>
</svg>
`;
}

function compactSvg() {
  const titlePx = 40;
  const w = Math.max(340, nameWidth(titlePx) + 60);
  const h = 290;
  const cx = w / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(NAME)}">
  ${symbolAt(SYMBOL, cx - 80, 6, 160)}
  <text x="${cx}" y="220" text-anchor="middle" font-family="${TITLE}" font-size="${titlePx}" fill="${C.chocolat}">${esc(NAME)}</text>
  <text x="${cx}" y="256" text-anchor="middle" font-family="${BODY}" font-weight="700" font-size="12.5" letter-spacing="4" fill="${C.terreCuite}">${esc(TAGLINE.toUpperCase())}</text>
</svg>
`;
}

function writeSvgs() {
  fs.writeFileSync(path.join(OUT, 'logo-horizontal.svg'), horizontalSvg());
  fs.writeFileSync(path.join(OUT, 'logo-compact.svg'), compactSvg());
  console.log('SVG : logo-horizontal, logo-compact');
}

function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_MODULE, 'playwright'].filter(Boolean);
  const npxCache = path.join(os.homedir(), '.npm', '_npx');
  if (fs.existsSync(npxCache)) {
    for (const d of fs.readdirSync(npxCache)) {
      candidates.push(path.join(npxCache, d, 'node_modules', 'playwright'));
    }
  }
  for (const c of candidates) {
    try {
      return require(c).chromium;
    } catch {
      /* suivant */
    }
  }
  console.error('Module playwright introuvable : voir l’en-tête du script (ou --svg-only).');
  process.exit(1);
}

async function renderRasters() {
  const chromium = loadPlaywright();
  const fonts =
    '<link href="https://fonts.googleapis.com/css2?family=Elsie&family=Alegreya+Sans:wght@500;700&display=swap" rel="stylesheet">';
  const page = (w, h, body, bg = 'transparent') =>
    `<!doctype html><html><head><meta charset="utf-8">${fonts}<style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${bg}}*{box-sizing:border-box}svg{display:block}</style></head><body>${body}</body></html>`;
  const fit = (svg, w, h) =>
    svg.replace(/width="[\d.]+" height="[\d.]+"/, `width="${w}" height="${h}"`);
  const centered = (inner, size, pad, bg) =>
    page(size, size, `<div style="padding:${pad}px">${symbolSvg(inner, size - 2 * pad)}</div>`, bg);

  // Bandeau : symbole, nom, accroche (guide : logo couleur sur ivoire, sans dégradé)
  const banner = (w, h, o) =>
    page(
      w,
      h,
      `<div style="width:${w}px;height:${h}px;background:${C.ivoire};display:flex;align-items:center;justify-content:center;font-family:${BODY}">
  <div style="display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 40px">
    ${symbolSvg(SYMBOL, o.symbol)}
    <div style="margin-top:${o.gap}px;font-family:${TITLE};font-size:${o.title}px;line-height:1.05;color:${C.chocolat}">${esc(NAME)}</div>
    <div style="margin-top:${Math.round(o.gap * 0.8)}px;color:${C.terreCuite};font-weight:700;letter-spacing:.32em;font-size:${o.sub}px">${esc(TAGLINE.toUpperCase())}</div>
    ${o.line ? `<div style="margin-top:${o.gap}px;font-weight:500;font-size:${o.sub + 8}px;color:${C.chocolat}">${esc(o.line)}</div>` : ''}
  </div>
</div>`,
      C.ivoire
    );

  const browser = await chromium.launch();
  const shot = async (html, w, h, file, transparent = false) => {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const jpg = file.endsWith('.jpg');
    await p.screenshot({
      path: path.join(OUT, file),
      ...(jpg ? { type: 'jpeg', quality: 88 } : { omitBackground: transparent }),
    });
    await p.close();
    console.log(`${file} ${w}×${h}`);
  };
  const h = horizontalSvg();
  const hw = Number(h.match(/viewBox="0 0 (\d+) /)[1]);
  const c = compactSvg();
  const cw = Number(c.match(/viewBox="0 0 (\d+) /)[1]);

  await shot(page(hw * 2, 320, fit(h, hw * 2, 320)), hw * 2, 320, 'logo-horizontal.png', true);
  await shot(page(cw * 2, 580, fit(c, cw * 2, 580)), cw * 2, 580, 'logo-compact.png', true);
  await shot(centered(SYMBOL, 512, 0, 'transparent'), 512, 512, 'logo-icon-512.png', true);
  await shot(centered(SYMBOL, 512, 24, C.ivoire), 512, 512, 'logo-512.png');
  await shot(centered(SYMBOL_SMALL, 192, 8, 'transparent'), 192, 192, 'icon-192.png', true);
  await shot(centered(SYMBOL_SMALL, 32, 0, 'transparent'), 32, 32, 'favicon-32.png', true);
  await shot(centered(SYMBOL_SMALL, 180, 22, C.ivoire), 180, 180, 'apple-touch-icon.png');
  await shot(
    banner(1200, 630, {
      symbol: 170,
      gap: 22,
      title: 64,
      sub: 18,
      line: 'Sur commande, fait maison',
    }),
    1200,
    630,
    'og-default.jpg'
  );
  // couverture Facebook : tout dans la bande centrale (rognage différent sur mobile)
  await shot(
    banner(1640, 624, { symbol: 150, gap: 18, title: 62, sub: 18 }),
    1640,
    624,
    'facebook-cover.jpg'
  );
  await browser.close();
}

(async () => {
  writeSvgs();
  if (!svgOnly) {
    await renderRasters();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
