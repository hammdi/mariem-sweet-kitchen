# Référencement : Google Search Console

Guide pour faire connaître le site public à Google et suivre son indexation.
Rien de tout cela ne garantit un classement : Search Console sert à **vérifier** que Google
voit correctement les pages, et à corriger ce qui bloque.

## 1. Ce que le site fournit déjà

| Élément                         | Adresse                                         | Contenu                                                                                                                                      |
| ------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Plan du site                    | `/sitemap.xml`                                  | accueil, `/catalogue`, `/notre-histoire`, `/savoir-faire`, `/contact`, une ligne par création publique (`/catalogue/<nom>`), avec ses photos |
| Règles d'exploration            | `/robots.txt`                                   | tout est autorisé sauf `/admin`, `/auth` et `/api/` (les photos `/api/files/` restent autorisées)                                            |
| Adresse canonique               | balise `<link rel="canonical">` sur chaque page | toujours l'adresse propre, en minuscules, sans `/` final                                                                                     |
| Pages privées                   | `/admin/*`, `/auth/*`                           | `noindex` dans la page **et** en-tête HTTP `X-Robots-Tag: noindex`                                                                           |
| Anciennes adresses              | `/recipes`, `/recipes/<id>`, `/catalogue/<id>`  | redirection 301 vers l'adresse propre                                                                                                        |
| Page inconnue                   | n'importe quelle autre adresse                  | vraie erreur 404, `noindex`                                                                                                                  |
| Contenu lisible sans JavaScript | toutes les pages publiques                      | le serveur insère titre, description, prix et données structurées (JSON-LD) dans le HTML envoyé                                              |

L'adresse de base utilisée dans ces fichiers vient de la variable `PUBLIC_SITE_URL`
(dans `render.yaml` : `https://mariem-sweet-kitchen.onrender.com`).
**Si un nom de domaine est acheté un jour**, changer cette variable dans Render, puis refaire
l'étape 2 avec le nouveau domaine.

## 2. Ajouter le site dans Search Console

1. Ouvrir <https://search.google.com/search-console> avec le compte Google de l'entreprise
   (pas un compte personnel qu'on risque de perdre).
2. **Ajouter une propriété** → choisir **Préfixe de l'URL** → saisir
   `https://mariem-sweet-kitchen.onrender.com/` (avec `https://` et le `/` final).
   - Le type **Domaine** n'est possible qu'avec un nom de domaine à vous : il demande
     d'ajouter un enregistrement DNS, ce qu'on ne peut pas faire sur `onrender.com`.
3. **Vérification de propriété** : choisir **Balise HTML**. Google affiche une balise
   `<meta name="google-site-verification" content="XXXX">`.
   - Copier seulement la valeur `XXXX` et l'envoyer au développeur : elle sera ajoutée dans
     `frontend/index.html`, puis publiée (push → Render redéploie tout seul).
   - Revenir dans Search Console et cliquer **Vérifier**. Ne pas retirer la balise ensuite :
     la vérification serait perdue.
   - Avec un vrai domaine plus tard : préférer la vérification **DNS** (enregistrement TXT).

## 3. Envoyer le plan du site

1. Menu de gauche → **Sitemaps**.
2. Saisir `sitemap.xml` → **Envoyer**.
3. L'état doit passer à **Opération effectuée** et indiquer le nombre d'adresses découvertes
   (accueil + catalogue + une par création active).

Le plan du site se met à jour tout seul : une création ajoutée, désactivée ou renommée
dans l'espace de gestion est prise en compte à la visite suivante de Google.

## 4. Inspecter une adresse

1. Barre de recherche en haut → coller par exemple
   `https://mariem-sweet-kitchen.onrender.com/catalogue/cloudy-cake`.
2. **Tester l'URL en direct** → vérifier :
   - « L'URL peut être indexée » ;
   - **Afficher la page testée** → capture et HTML : le nom, la description et le prix doivent
     apparaître ;
   - **Données structurées** : « Produits » et « Fil d'Ariane » détectés, sans erreur.
3. Si tout est correct : **Demander l'indexation** (quota limité par jour : le faire pour
   l'accueil, le catalogue et les créations principales).

Le site est sur l'offre gratuite de Render : après 15 minutes sans visite, la première réponse
peut prendre jusqu'à une minute. Si le test en direct échoue par délai dépassé, ouvrir le site
une fois dans un navigateur, puis relancer le test.

## 5. Valider les données structurées

- <https://search.google.com/test/rich-results> → coller l'adresse d'une création.
- <https://validator.schema.org/> → même adresse (contrôle plus large que Google).

Règle du projet : les données structurées décrivent **seulement** ce qui est visible et vrai.
Pas de note, d'avis, de disponibilité, d'adresse ni d'horaires tant qu'ils ne sont pas
confirmés et saisis dans **Paramètres → Commerce → Fiche publique du commerce**.

## 6. Suivre l'indexation

À regarder une fois par semaine au début, puis une fois par mois :

| Rapport                                     | Ce qu'on cherche                                          | Que faire                                                                                       |
| ------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **Pages** (Indexation)                      | les adresses `/catalogue/...` dans « Indexées »           | « Explorée, actuellement non indexée » est normal au début : patienter, enrichir la description |
|                                             | `/admin` ou `/auth` dans « Exclue par la balise noindex » | normal, c'est voulu                                                                             |
|                                             | « Erreur serveur (5xx) »                                  | le site était peut-être en veille ou en panne : vérifier Render                                 |
|                                             | « Introuvable (404) »                                     | une création supprimée ou renommée ; normal si c'est voulu                                      |
| **Sitemaps**                                | état « Opération effectuée »                              | si erreur : ouvrir `/sitemap.xml` dans un navigateur                                            |
| **Améliorations → Produits / Fil d'Ariane** | 0 erreur                                                  | corriger la fiche concernée                                                                     |
| **Performances**                            | requêtes tapées, clics, impressions                       | n'apparaît qu'après plusieurs semaines                                                          |
| **Signaux Web essentiels**                  | « Bonnes URL »                                            | ne s'affiche qu'avec assez de visites réelles                                                   |

**À ne pas annoncer trop tôt** : une page n'est indexée que lorsque l'inspection d'URL
affiche « L'URL est sur Google ». L'apparition dans les résultats et la position dépendent
de Google et prennent en général plusieurs semaines.

## 7. Bing (facultatif)

<https://www.bing.com/webmasters> → **Importer depuis Google Search Console** : récupère la
propriété et le plan du site sans nouvelle vérification.
