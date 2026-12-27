# Lancement Facebook et Instagram

Liste de contrôle pour ouvrir les pages de l'atelier et les relier au site.
Le site ne publie jamais rien tout seul, et aucun compte n'a été créé à votre place.

## 0. Décisions à prendre d'abord (identité)

Tant qu'elles ne sont pas prises, le site garde le nom provisoire **« Mariem's Sweet Kitchen »**.

- [ ] **Nom public définitif** de l'atelier (celui qui sera sur les pages, le logo, les boîtes).
- [x] **Logo** : kit de marque « Baklawa blossom » intégré (`frontend/public/brand/`).
- [ ] **Zone servie** : ville(s) ou quartiers où vous livrez ou faites retirer les commandes.
- [ ] **Numéro WhatsApp** professionnel (il sera visible par tous).
- [ ] **Retrait / livraison** : ce que vous proposez vraiment, et à quelles conditions.
- [ ] **Adresse et horaires** : seulement si vous voulez qu'ils soient publics (facultatif).

Tout se saisit ensuite dans **Paramètres → Commerce → Fiche publique du commerce** : le site,
le pied de page, les boutons de contact et les informations pour Google se mettent à jour
ensemble. Un champ vide n'est jamais affiché.

## 1. Visuels prêts à l'emploi

Dans `frontend/public/brand/` (avec le nom provisoire : à régénérer si le nom change, voir [identite-visuelle.md](identite-visuelle.md)) :

| Fichier                                                                 | Usage                                                 | Taille      |
| ----------------------------------------------------------------------- | ----------------------------------------------------- | ----------- |
| `instagram-profile.png`, `facebook-profile.png`                         | photos de profil (symbole du kit, sans nom)           | 1080 × 1080 |
| `facebook-cover.jpg`                                                    | photo de couverture Facebook                          | 1640 × 624  |
| `og-default.jpg`                                                        | aperçu quand on partage le site sans photo de produit | 1200 × 630  |
| `logo-horizontal.png`, `logo-compact.png`, `logo-icon-512.png`          | logos sur fond transparent                            | —           |
| `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png` | icône du site et des téléphones                       | —           |

La photo de profil est affichée en rond : garder le dessin au centre.
Publications, stories et couvertures de « highlights » : dossier `Pastry brand kit/` (2 Facebook, 3 Instagram), à n'utiliser qu'une fois le nom définitif choisi pour celles qui portent un nom.

## 2. Facebook

- [ ] Créer une **Page** (pas un profil) depuis votre compte personnel : catégorie
      « Pâtisserie » ou « Boulangerie-pâtisserie ».
- [ ] Nom = nom public décidé à l'étape 0. Photo de profil et couverture : fichiers ci-dessus.
- [ ] **Bouton d'action** : « Envoyer un message WhatsApp » (si le numéro est décidé)
      ou « Envoyer un message ».
- [ ] Champ **Site web** : `https://mariem-sweet-kitchen.onrender.com/`.
- [ ] Description courte : la même que dans la fiche du commerce (cohérence).
- [ ] Ajouter au moins une deuxième personne comme administrateur de la Page (sécurité).

## 3. Instagram

- [ ] Créer un compte, puis le passer en **compte professionnel** (Paramètres →
      Type de compte) → catégorie « Pâtisserie ».
- [ ] Nom d'utilisateur court et facile à dire (vérifier qu'il est libre aussi sur Facebook).
- [ ] Bio : ce que vous faites + « sur commande » + la zone servie.
- [ ] **Lien dans la bio** : le catalogue, `https://mariem-sweet-kitchen.onrender.com/catalogue`.
- [ ] Relier le compte à la Page Facebook (Centre de comptes).

## 4. Relier au site

- [ ] Coller les adresses complètes (`https://www.facebook.com/...`,
      `https://www.instagram.com/...`) dans **Paramètres → Commerce → Fiche publique**.
- [ ] Vérifier sur le site : les icônes apparaissent dans le pied de page.
- [ ] Vérifier l'aperçu de partage : <https://developers.facebook.com/tools/debug/> → coller
      l'adresse d'une création → **Récupérer à nouveau**. On doit voir la photo, le nom et
      le prix « à partir de … ».

## 5. Premières publications (conseils)

- Une création par publication, avec **sa vraie photo** et le lien direct vers sa fiche
  (`/catalogue/<nom>`, copiable depuis le bouton « Partager » du navigateur).
- Dire comment commander : « sur commande, X jours à l'avance », lien du catalogue.
- Pas de faux avis ni de note inventée, sur les réseaux comme sur le site.
- Répondre aux messages : sur Facebook et Instagram, la réactivité est visible par les clients.
