/**
 * IDENTITÉ VISUELLE — un seul endroit à modifier.
 *
 * Les fichiers d'images sont dans frontend/public/brand/ (symboles du kit de marque
 * + images générées par scripts/brand/generate.js). Pour changer de logo : remplacer ces fichiers en
 * gardant leurs noms, ou régénérer avec le nom définitif. Le NOM affiché sur le
 * site vient de la fiche du commerce (Paramètres → Commerce), pas d'ici.
 */
export const BRAND = {
  // couleurs du guide de marque (Pastry brand kit → 4 Brand guide)
  palette: {
    chocolate: '#3E2318', // Chocolat : textes, logo sur fond clair
    terracotta: '#A8482A', // Terre cuite : couleur principale du symbole, accroche
    caramel: '#C07A3A', // Caramel : jamais pour du petit texte sur ivoire
    honey: '#D9A74A', // Or miel : accents sur fond sombre
    semolina: '#F1E1C6', // Semoule : fonds secondaires
    cream: '#FBF4E6', // Ivoire : fond principal, texte sur fond sombre
  },
  fonts: {
    // Elsie : nom de marque et grands titres (≥ 28 px) ; Alegreya Sans : tout le reste
    display: "Elsie, Georgia, 'Times New Roman', serif",
    body: "'Alegreya Sans', 'Helvetica Neue', Arial, sans-serif",
  },
  // décrit l'activité (pas l'identité) : sous le nom, en capitales espacées
  tagline: 'Pâtisserie artisanale',
  assets: {
    // symbole sans filets : lisible de 16 à 120 px (guide de marque)
    icon: '/brand/logo-icon.svg',
    iconLight: '/brand/logo-icon-light.svg', // sur fond chocolat / terre cuite
    symbol: '/brand/symbol.svg', // avec filets : ≥ 120 px
    symbolLight: '/brand/symbol-light.svg',
    horizontal: '/brand/logo-horizontal.svg',
    compact: '/brand/logo-compact.svg',
    favicon: '/brand/favicon.svg',
    share: '/brand/og-default.jpg',
    pattern: '/brand/pattern.svg', // motif du kit (losanges et amandes), répétable
  },
} as const;
