/**
 * Fichiers de l'identité visuelle utilisés par le serveur (référencement, partage).
 * Ils sont servis depuis frontend/public/brand/ — mêmes noms que
 * frontend/src/brand/brand.ts : remplacer les fichiers suffit pour changer de logo.
 */
export const BRAND_FILES = {
  logo: '/brand/logo-512.png', // carré, pour les données structurées (Google)
  share: '/brand/og-default.jpg', // aperçu de partage par défaut (1200 × 630)
} as const;
