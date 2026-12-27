/**
 * Textes du site client. Seulement des faits vrais sur le fonctionnement de
 * l'atelier (sur commande, recettes maison, formats, délai, paiement) : pas de
 * date de création, d'avis, de diplôme ni d'adresse inventés. L'histoire réelle
 * se saisit dans Paramètres → Commerce → « Notre histoire ».
 * Les moteurs de recherche reçoivent les mêmes textes : backend/src/config/publicPages.ts.
 */
export const STORY_DEFAULT = [
  'Une pâtisserie artisanale faite maison, où chaque création est préparée sur commande, pour la date que vous choisissez.',
  'Les recettes sont celles de la maison et restent un secret d’atelier. Chaque taille a ses propres quantités, ajustées une à une.',
];

export const CRAFT_POINTS = [
  {
    key: 'order',
    title: 'Préparé sur commande',
    text: 'Vous choisissez la création, le format et la date : elle est préparée pour ce jour-là.',
  },
  {
    key: 'secret',
    title: 'Des recettes de la maison',
    text: 'Les recettes et leurs étapes restent un secret d’atelier.',
  },
  {
    key: 'size',
    title: 'Chaque taille a ses quantités',
    text: 'Pas de simple règle de trois : les ingrédients sont ajustés pour chaque format.',
  },
  {
    key: 'time',
    title: 'Un délai annoncé',
    text: 'Le délai de préparation est indiqué sur la fiche de chaque création.',
  },
  {
    key: 'price',
    title: 'Le prix annoncé avant',
    text: 'Le total, et la remise quand elle existe, s’affichent avant d’envoyer la demande.',
  },
] as const;

export const ORDER_STEPS = [
  { title: 'Choisissez', text: 'Une création, son format et la quantité.' },
  { title: 'Indiquez la date', text: 'Le jour où vous souhaitez la récupérer.' },
  { title: 'Nous confirmons', text: 'Nous vous rappelons pour confirmer la commande.' },
  { title: 'Payez sur place', text: 'En espèces, à la récupération.' },
];

export const faq = (defaultLeadTimeHours: number | null) => [
  {
    q: 'Comment commander ?',
    a: 'Choisissez une création dans le catalogue, son format (entier, à la portion ou à la pièce selon la création), la quantité et la date souhaitée. Nous vous rappelons pour confirmer.',
  },
  {
    q: 'Combien de temps à l’avance ?',
    a: defaultLeadTimeHours
      ? `Au moins ${defaultLeadTimeHours} heures à l’avance. Certaines créations demandent plus de temps : le délai est indiqué sur leur fiche.`
      : 'Le délai de préparation est indiqué sur la fiche de chaque création.',
  },
  { q: 'Comment payer ?', a: 'En espèces, au moment de la récupération.' },
  {
    q: 'Les prix sont-ils fixes ?',
    a: 'Le prix affiché correspond au format et à la quantité choisis. Il est confirmé avec vous au téléphone avant la préparation.',
  },
];

/** Libellés des catégories (codes saisis dans l'admin). Inconnu : le code, en capitale. */
const CATEGORY_LABELS: Record<string, string> = {
  gateau: 'Gâteaux',
  tarte: 'Tartes',
  biscuit: 'Biscuits',
  muffin: 'Muffins',
  patisserie: 'Pâtisseries',
  cake: 'Cakes',
  crepe: 'Crêpes',
  chocolat: 'Chocolat',
  fruits: 'Aux fruits',
  traditionnel: 'Traditionnel',
  anniversaire: 'Anniversaire',
  autre: 'Autres',
};
export const categoryLabel = (c: string) =>
  CATEGORY_LABELS[c.toLowerCase()] || c.charAt(0).toUpperCase() + c.slice(1);

/** Paragraphes d'un texte saisi (lignes vides ou retours à la ligne). */
export const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n|\n/)
    .map((t) => t.trim())
    .filter(Boolean);

/** Vraie photo (pas une illustration SVG d'exemple). */
export const isPhoto = (url?: string) => !!url && !/\.svg($|\?)/i.test(url);

/**
 * Photo d'ouverture par défaut (tant qu'aucune photo de l'atelier n'est envoyée depuis
 * Paramètres → Commerce → Site client). Photo d'illustration : Việt Anh Nguyễn sur Pexels
 * (licence Pexels : usage commercial autorisé, attribution facultative), recadrée et
 * compressée en WebP. Ce n'est pas l'atelier : elle est signalée « Photo d’illustration ».
 */
export const HERO_PHOTO = {
  landscape: [1024, 1600, 2400].map((w) => `/images/hero/atelier-${w}.webp ${w}w`).join(', '),
  landscapeSrc: '/images/hero/atelier-1600.webp',
  portrait: [720, 1080].map((w) => `/images/hero/atelier-portrait-${w}.webp ${w}w`).join(', '),
  portraitSrc: '/images/hero/atelier-portrait-1080.webp',
  alt: 'Intérieur chaleureux d’une boulangerie-pâtisserie artisanale : étagères en bois garnies de pains et de viennoiseries',
};
