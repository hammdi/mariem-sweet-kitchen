# Identité visuelle

Source : le **kit de marque** fourni (dossier `Pastry brand kit/`, concept « Baklawa blossom » :
quatre losanges de baklawa avec leurs amandes, filets de feuilletage). Le dossier du kit n'est
pas versionné ; les fichiers utiles au site sont copiés dans `frontend/public/brand/`.

## Couleurs et typographies (guide de marque)

| Couleur     | Code      | Usage                                           |
| ----------- | --------- | ----------------------------------------------- |
| Chocolat    | `#3E2318` | textes, logo sur fond clair                     |
| Terre cuite | `#A8482A` | symbole, accroche                               |
| Caramel     | `#C07A3A` | symbole ; jamais pour du petit texte sur ivoire |
| Or miel     | `#D9A74A` | accents sur fond sombre                         |
| Semoule     | `#F1E1C6` | fonds secondaires                               |
| Ivoire      | `#FBF4E6` | fond principal, texte sur fond sombre           |

- **Elsie** (Regular) : nom de marque et grands titres (≥ 28 px).
- **Alegreya Sans** (500 / 700) : tout le reste ; accroche en capitales très espacées.
- Logo complet : 120 px minimum. En dessous, **symbole sans filets** (jusqu'à 16 px).
- Logo couleur sur ivoire / semoule ; version claire sur chocolat / terre cuite.
- Ni déformation, ni recoloriage, ni ombre, ni dégradé.

## Fichiers (`frontend/public/brand/`)

| Fichier                                                                  | Origine     | Contenu                                             |
| ------------------------------------------------------------------------ | ----------- | --------------------------------------------------- |
| `symbol.svg`, `symbol-light.svg`                                         | kit (copie) | symbole complet, fond clair / fond sombre           |
| `logo-icon.svg`, `logo-icon-light.svg`, `favicon.svg`                    | kit (copie) | symbole sans filets (petites tailles)               |
| `instagram-profile.png`, `facebook-profile.png`                          | kit (copie) | photos de profil 1080 × 1080, sans nom              |
| `logo-horizontal.svg/.png`, `logo-compact.svg/.png`                      | générés     | logo avec nom (PNG transparents)                    |
| `logo-icon-512.png`                                                      | généré      | symbole seul, PNG transparent                       |
| `favicon-32.png`, `icon-192.png`, `logo-512.png`, `apple-touch-icon.png` | générés     | icônes navigateur, téléphone, Google                |
| `og-default.jpg`                                                         | généré      | aperçu de partage 1200 × 630                        |
| `facebook-cover.jpg`                                                     | généré      | couverture 1640 × 624 (texte dans la zone centrale) |

Le kit contient aussi des publications, stories et couvertures de « highlights » Instagram,
à utiliser directement depuis le dossier du kit.

## Où c'est branché (un seul endroit par côté)

- Site : [`frontend/src/brand/brand.ts`](../frontend/src/brand/brand.ts) (couleurs, polices,
  chemins) et le composant `BrandLogo` (symbole + **nom de la fiche du commerce** en Elsie).
- Serveur (référencement, partage) : [`backend/src/config/brand.ts`](../backend/src/config/brand.ts).
- Favicon et polices : `frontend/index.html`.

Changer de logo = remplacer les fichiers en gardant leurs noms. Le nom affiché sur le site
vient de **Paramètres → Commerce → Fiche publique du commerce** : il change partout sans
toucher au code.

## Régénérer les images portant le nom

Les images avec nom ont été générées avec le nom **public actuel** (« Mariem's Sweet Kitchen »).
« Rahma's Sweet Kitchen » n'est, d'après le kit, qu'un nom de référence provisoire. Quand le
nom définitif est décidé :

```bash
npx -y playwright@1.52.0 install chromium          # une fois
npx -y -p playwright@1.52.0 node scripts/brand/generate.js --name "Nom définitif"
```

Options : `--tagline "Pâtisserie artisanale"`, `--svg-only` (sans navigateur).
Si le module n'est pas trouvé : `PLAYWRIGHT_MODULE=/chemin/node_modules/playwright`.
Les symboles copiés du kit ne portent pas de nom : ils restent valables.
