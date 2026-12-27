/**
 * Textes des pages éditoriales du site (Notre histoire, Savoir-faire, Contact) pour
 * les moteurs de recherche. Le site affiche les mêmes textes
 * (frontend/src/storefront/content.ts) : garder les deux en phase.
 * Seulement des faits vérifiables sur le fonctionnement de l'atelier : pas de date
 * de création, de prix, d'avis ni de diplôme inventés.
 */
export const STORY_DEFAULT = [
  'Une pâtisserie artisanale faite maison, où chaque création est préparée sur commande, pour la date que vous choisissez.',
  'Les recettes sont celles de la maison et restent un secret d’atelier. Chaque taille a ses propres quantités, ajustées une à une.',
];

export const CRAFT_POINTS = [
  {
    title: 'Préparé sur commande',
    text: 'Vous choisissez la création, le format et la date : elle est préparée pour ce jour-là.',
  },
  {
    title: 'Des recettes de la maison',
    text: 'Les recettes et leurs étapes restent un secret d’atelier.',
  },
  {
    title: 'Chaque taille a ses quantités',
    text: 'Pas de simple règle de trois : les ingrédients sont ajustés pour chaque format.',
  },
  {
    title: 'Un délai annoncé',
    text: 'Le délai de préparation est indiqué sur la fiche de chaque création.',
  },
  {
    title: 'Le prix annoncé avant',
    text: 'Le total, et la remise quand elle existe, s’affichent avant d’envoyer la demande.',
  },
];
