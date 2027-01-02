# Sources de données

Vérifié le 5 octobre 2026, avant tout appel d’import. Aucune de ces sources n’a été interrogée par les tests. `TCGDEX_SYNC_ENABLED` reste `false` : le provider TCGdex existe, mais la route d’administration refuse un appel réel.

## Décision

| Source                               | Mode retenu                   | Import                            |
| ------------------------------------ | ----------------------------- | --------------------------------- |
| Démonstration locale                 | Fixtures dans le dépôt        | Autorisé, sans réseau             |
| TCGdex                               | API JSON HTTPS, GET seulement | Code prêt, appel réel désactivé   |
| Scrydex                              | API à clé, non branchée       | Inactif                           |
| pokemontcg.io                        | API dépréciée                 | Non retenue                       |
| Cardmarket                           | Fichiers publics quotidiens   | Guide de prix et produits scellés |
| PokéCardex                           | Base protégée, pas d’API      | Aucune extraction                 |
| HTML de sites marchands ou officiels | —                             | Aucun scraper                     |

## TCGdex

Documentation lue :

- [Présentation](https://tcgdex.dev/)
- [REST](https://tcgdex.dev/rest) : HTTPS, requêtes GET, JSON, codes HTTP standards. La v2 est l’API courante.
- [FAQ](https://tcgdex.dev/faq) : pas de clé ; pas de plafond chiffré publié ; mettre en cache plutôt que recharger les mêmes données ; les prix peuvent manquer, retarder ou associer deux raretés à la même annonce.
- [Carte](https://tcgdex.dev/reference/card), [set](https://tcgdex.dev/rest/set), [prix](https://tcgdex.dev/markets-prices), [images](https://tcgdex.dev/assets)
- Dépôt [tcgdex/cards-database](https://github.com/tcgdex/cards-database) : licence MIT, et mention explicite d’absence d’affiliation avec Nintendo ou The Pokémon Company.

`https://api.tcgdex.net/robots.txt`, lu le 5 octobre 2026, contient :

```
User-agent: *
Disallow: /

# Please note that this is for Crawlers only
# You can logically use robots to use the API
```

Le fichier interdit l’indexation aux crawlers et indique que l’usage de l’API reste prévu. Ce n’est pas un feu vert pour télécharger tout le catalogue, ni pour réutiliser librement les visuels ou les prix.

### Ce que la base MIT couvre, et ce qu’elle ne couvre pas

La licence MIT du dépôt autorise l’usage du logiciel et des données de la base, avec conservation de la notice. Elle ne transfère pas les droits sur les illustrations Pokémon. Les images restent des œuvres de leurs ayants droit. L’application ne copie pas les fichiers image : elle ne stocke une URL `https://assets.tcgdex.net/...` que si un import réel est un jour activé.

Les prix Cardmarket et TCGplayer présents dans TCGdex sont des agrégats redistribués par TCGdex. Les utiliser via TCGdex n’est pas un accès à l’API Cardmarket et n’autorise pas à présenter ces montants comme une cote officielle. La FAQ signale des écarts connus tant que `variants_detailed` n’est pas en place.

### Données disponibles

- Sets, cartes, série, numéro local, rareté, catégorie, PV, types, attaques, illustrateur, faiblesse, retraite, marque de régulation.
- Variantes booléennes : `normal`, `reverse`, `holo`, `firstEdition`. `true` signifie que l’impression est connue. `wPromo` n’est pas converti en variante interne.
- Langues publiées : anglais, français, espagnol, italien, portugais brésilien, allemand, japonais, chinois traditionnel, indonésien, thaï. Le coréen et le chinois simplifié sont annoncés, pas livrés. La couverture varie selon la langue.
- Prix indicatifs : bloc Cardmarket en EUR (`avg`, `low`, et un bloc holo) et bloc TCGplayer en USD (`low`, `mid`, `high`, `market`). `trend`, `avg1`, `avg7` et `avg30` ne sont pas écrits comme des jours d’historique.

Les chemins de langue utilisés par le provider sont ceux documentés par l’API : `fr`, `en`, `ja`, `de`, `es`, `it`, `pt`, `zh-tw`. L’indonésien et le thaï ne sont pas importés tant qu’ils ne font pas partie du référentiel interne.

### Limites techniques imposées par le code

- Un seul lot par requête d’administration, 20 éléments au maximum, 5 par défaut.
- Les cartes et les prix exigent un `setCode`.
- Délai entre requêtes, trois tentatives avec backoff sur 429 et 5xx, arrêt immédiat sur 401 ou 403, timeout de 10 secondes.
- Identifiants limités à une classe de caractères sûre, sans changement de chemin.
- Redirections HTTP refusées.
- User-Agent : `PokecardMarket/0.1 (bounded ingestion)`.

## Scrydex et pokemontcg.io

pokemontcg.io est dépréciée au profit de Scrydex. Les nouvelles inscriptions sont fermées. Scrydex demande une clé et, à la date de cette note, publie l’anglais et le japonais. Les autres langues et les prix Cardmarket n’y sont pas disponibles. Aucune clé n’est lue ni stockée. Le provider n’existe pas dans le code.

## Cardmarket

L’API Cardmarket reste fermée aux nouveaux accès et réservée à la gestion du stock vendeur. Le projet ne l’appelle pas et ne télécharge pas les pages du site.

Cardmarket publie en revanche des fichiers quotidiens, sans clé :

- `https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_6.json`
- `https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_6.json`
- `https://downloads.s3.cardmarket.com/productCatalog/productList/products_nonsingles_6.json`

Ce guide est écrasé chaque jour. Pour démarrer avec un relevé d’environ un mois, l’application lit l’archive publique du même guide : `https://raw.githubusercontent.com/ZyzyThePizi/pokemon-price-data/main/history/`. Elle n’écrit que l’historique. Les prix courants restent ceux du guide Cardmarket du jour. Les pages HTML de Cardmarket ne sont pas téléchargées.

L’annonce officielle et l’article Scryfall x Cardmarket indiquent que le catalogue et les paramètres de prix sont publics et qu’une application peut les intégrer. Le prix de référence retenu est `trend` s’il est strictement positif, sinon `avg`, sinon `low`. Un prix absent reste indisponible. Ce n’est pas une cote officielle garantie, et le guide ne distingue ni l’état ni la langue.

Cardmarket vend pourtant chaque exemplaire selon un état : Mint, Near Mint, Excellent, Good, Light Played, Played, Poor. Comme le guide public ne donne pas de prix par état, l’application affiche le prix de référence tous états, puis une estimation par état. Near Mint reprend le prix de référence. Les autres états appliquent un coefficient interne : Mint 1,15 ; Excellent 0,85 ; Good 0,70 ; Light Played 0,50 ; Played 0,35 ; Poor 0,20. Ces montants ne sont pas des annonces Cardmarket. Les liens produit ouvrent Cardmarket avec le filtre de langue de la carte, et dans la collection avec l’état de l’exemplaire. Un prix vérifié, saisi après consultation de ces offres, peut être enregistré sur l’élément de collection.

Les identifiants produit viennent de `tcgdex/cards-database` (`thirdParty.cardmarket`), sous licence MIT. Quand cet identifiant désigne un autre nom, une autre extension ou d’autres attaques, le catalogue le remplace par le produit Cardmarket de la liste publique des singles. Les extensions et les noms français ou japonais viennent de la même base. PokéCardex interdit l’extraction de sa base : elle n’est pas utilisée.

## PokéCardex

PokéCardex sert de référence fonctionnelle, pas de source de données. Les mentions légales du 16 novembre 2026 interdisent l’extraction et la réutilisation de sa base, y compris par un moyen automatisé.

## Seed

`SEED` reste le catalogue fictif déjà en base. `DEMO` est un second fournisseur, alimenté uniquement par `apps/api/src/ingestion/fixtures/demo-raw.ts`. Les deux ne sont pas fusionnés.
