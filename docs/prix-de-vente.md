# Prix de vente, prix dégressifs et production

Comment le prix affiché au client est calculé à partir de la recette, et comment une
commande au détail se traduit en production.

## 1. Prix de la recette (inchangé)

```
coût de revient = ingrédients non apportés + électricité + eau
marge           = coût de revient × marge %         (réglage : Paramètres → Calcul et alertes)
prix recette    = coût de revient + marge = coût × (1 + marge % / 100)
```

**La marge est un pourcentage AJOUTÉ au coût** (taux de marque sur coût), pas une part du
prix de vente.

Exemple avec le réglage actuel de 97 % (Cloudy Cake) :

|                                        | Montant                        |
| -------------------------------------- | ------------------------------ |
| Coût de revient                        | 30,528 DT                      |
| Marge 97 %                             | 29,612 DT                      |
| **Prix de la recette**                 | **60,14 DT** (= 30,528 × 1,97) |
| Part de la marge dans le prix de vente | 97 ÷ 197 = **49,2 %**          |

Le formulaire de recette affiche ce calcul sous « Vente ». Le réglage de 97 % n'est jamais
modifié automatiquement.

## 2. Prix par unité vendue

Une taille peut être vendue entière, à la portion ou à la pièce (réglage « Vente » de chaque
taille). La recette garde ses portions pour les ingrédients.

```
prix unitaire normal = prix recette ÷ unités vendues par recette   (gardé précis)
total                = prix unitaire × quantité, arrondi au millime
affichage            = 2 décimales, arrondi au plus proche (moitié vers le haut)
```

Cloudy Cake : 60,14 ÷ 8 = 7,5175 DT → affiché **7,52 DT / portion** ; 3 portions = 22,5525
→ enregistré 22,553 → affiché 22,55 DT.

## 3. Prix dégressifs (paliers)

Réglés par taille, sur son unité de vente principale. Le format « entier » proposé en plus
d'une vente à la portion n'a pas de palier.

- Un palier = quantité minimum, quantité maximum (vide = « et plus »), et soit une **remise
  en %**, soit un **prix unitaire fixe**. Il peut être désactivé sans être supprimé.
- Le palier s'applique à **toute** la quantité commandée.
- La remise s'applique **après** le prix unitaire normal : le coût et la marge de la recette
  ne changent pas.

Contrôles :

| Règle                                                                          | Où                      |
| ------------------------------------------------------------------------------ | ----------------------- |
| Paliers actifs qui se chevauchent : refusés                                    | serveur + formulaire    |
| Remise > 90 %, prix ≤ 0, max < min : refusés (jamais de prix nul ou négatif)   | serveur + formulaire    |
| Palier plus grand mais moins avantageux (même type) : refusé                   | serveur + formulaire    |
| Prix remisé sous le coût de revient : enregistrement bloqué                    | formulaire (coût connu) |
| Prix fixe ≥ prix normal : ignoré, jamais affiché au client                     | serveur + formulaire    |
| Total qui baisse en passant un seuil (ex. 10 moins cher que 9) : avertissement | formulaire              |

Exemple Cloudy Cake avec 1–4 : prix normal ; 5–9 : −10 % ; 10 et plus : 6,00 DT :

| Quantité            | Prix / portion | Total | Économie |
| ------------------- | -------------- | ----- | -------- |
| 1                   | 7,52           | 7,52  | —        |
| 3                   | 7,52           | 22,55 | —        |
| 4                   | 7,52           | 30,07 | —        |
| 5 (1er seuil)       | 6,77           | 33,83 | 3,76     |
| 9 (fin du palier)   | 6,77           | 60,89 | 6,77     |
| 10 (palier suivant) | 6,00           | 60,00 | 15,18    |
| 12                  | 6,00           | 72,00 | 18,21    |

La remise appliquée est **figée sur l'article de commande** (palier + rapport prix remisé ÷
prix normal) : modifier les paliers ensuite ne change pas une commande passée. Les anciennes
commandes, sans remise, gardent leur prix.

## 4. Production et portions restantes

Pour chaque nouvel article, la commande enregistre un plan de production :

```
déjà prêtes = min(portions prêtes enregistrées, quantité)   (format principal seulement)
à produire  = quantité − déjà prêtes
fournées    = arrondi supérieur (à produire ÷ unités par fournée)
il restera  = fournées × unités par fournée − à produire
```

Exemple : fournée de 8, 3 portions prêtes, commande de 10 → 7 à produire → 1 fournée →
il restera 1 portion. Sans portions prêtes : 2 fournées, il restera 6.

- **Les ingrédients suivent les fournées** : seules les fournées à produire consomment le
  stock d'ingrédients (prévision, besoins d'achat, déduction au lancement).
- **Portions prêtes** (stock de produits finis) : rien n'y entre tout seul. Rahma les compte
  dans le formulaire de recette (« Portions déjà prêtes »), ou range les portions restantes
  d'une commande (bouton « Ranger » sur la commande, une seule fois).
- **Au lancement de la préparation** : les portions prêtes prévues sont retirées du stock,
  dans la limite de ce qui reste (si une autre commande les a prises, on produit le
  manque). Si les ingrédients manquent, rien n'est retiré.
- Le prix ne dépend pas des portions prêtes.

### Limites connues

- Une commande en attente ne réserve pas les portions prêtes : deux commandes peuvent
  prévoir les mêmes ; la seconde produira ce qui manque au lancement.
- Annuler une commande après le lancement ne remet pas les portions prêtes dans le stock
  (comme les ingrédients) : recompter si besoin.
- Pas de date de péremption sur les portions prêtes : la date du dernier comptage est
  affichée, à Rahma de juger.
- Le stock de portions prêtes est lié à la position et au nom de la taille : si une taille
  est renommée ou déplacée, l'ancien comptage n'est plus utilisé (recompter).
