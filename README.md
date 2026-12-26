# PokéCard Market

Catalogue réel des extensions Pokémon, avec un prix de référence Cardmarket pour les cartes et les produits scellés. Un compte peut tenir sa collection et créer des alertes de prix.

## Stack

- Frontend : Next.js, React, TypeScript, Tailwind CSS
- Backend : NestJS, TypeScript
- Base : PostgreSQL 16, Prisma
- Qualité : ESLint, Prettier, TypeScript strict
- Tests : Jest et Supertest pour l’API, Vitest pour le frontend, Playwright préparé pour le parcours navigateur
- Infrastructure : Docker, Docker Compose, GitHub Actions

## Prérequis

- Node.js 22
- pnpm 10
- Docker et Docker Compose

## Démarrage avec Docker

```bash
cp .env.example .env
docker compose up --build
```

- Application : http://localhost:3000
- API : http://localhost:3001/api/v1/health
- OpenAPI : http://localhost:3001/api/docs
- PostgreSQL : `localhost:5432`

Le conteneur API applique les migrations Prisma au démarrage. Au premier démarrage, le worker ajoute un relevé réel d’environ un mois plus tôt, pour que les tendances et les meilleures affaires aient deux dates. Ensuite, il met à jour les prix Cardmarket une fois par jour et le catalogue une fois par semaine. En local :

```bash
pnpm --filter @pokecard/api build
pnpm --filter @pokecard/api start:worker
```

## Démarrage local

```bash
cp .env.example .env
docker compose up -d postgres
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

## Authentification

Les mots de passe nouveaux sont hachés en Argon2id. Les comptes de démonstration, hachés en scrypt, restent valides et sont convertis à la première connexion. La session est un cookie `HttpOnly` nommé `pcm_session`. Seul son empreinte SHA-256 est stockée. Les routes protégées exigent ce cookie. `GET /api/v1/admin/summary` est réservé au rôle `ADMIN`.

| Méthode | Route                          |
| ------- | ------------------------------ |
| `POST`  | `/api/v1/auth/register`        |
| `POST`  | `/api/v1/auth/login`           |
| `POST`  | `/api/v1/auth/logout`          |
| `POST`  | `/api/v1/auth/password/forgot` |
| `POST`  | `/api/v1/auth/password/reset`  |
| `GET`   | `/api/v1/auth/me`              |
| `GET`   | `/api/v1/dashboard`            |
| `GET`   | `/api/v1/admin/summary`        |

Pages : `/register`, `/login`, `/forgot-password`, `/reset-password`, `/dashboard`, `/admin`, `/cards`, `/sealed`, `/collection`, `/alerts`, `/deals`, `/trends`.

La page `/deals` et l’accueil listent les cartes et produits scellés dont le prix a le plus baissé entre les deux derniers relevés. Au démarrage, le relevé précédent vient d’environ un mois plus tôt. La page `/trends` compare les deux derniers relevés Cardmarket et affiche les plus fortes hausses et baisses. Si `SMTP_HOST` et `SMTP_FROM` sont renseignés, le lien de réinitialisation part par e-mail. Sinon, `PASSWORD_RESET_SHOW_LINK=true` l’affiche dans l’application. La procédure de déploiement est dans `DEPLOY.md`. GitHub Actions lance lint, typecheck et tests.

## Catalogue

`GET /api/v1/cards` est public. Il accepte `name`, `set`, `rarity`, `language`, `variant`, `sort`, `direction`, `page` et `pageSize`. La page d’identifiants et le total partent de deux requêtes SQL, puis les cartes de la page sont chargées en une seule lecture. `GET /api/v1/cards/:id` renvoie le détail. `GET /api/v1/cards/filters` alimente les listes de filtres.

## Catalogue réel

`pnpm db:seed` est idempotent. Il charge le catalogue réel embarqué : extensions internationales en français, extensions japonaises, cartes et produits scellés. Les extensions fictives `LUM1` et `BRM1` sont retirées. Le prix de référence est le `trend` Cardmarket du guide public, ou la moyenne puis le prix bas si le trend manque. Ce guide ne sépare pas les états. La fiche carte affiche donc une estimation par état Cardmarket, de Mint à Poor, clairement marquée comme une estimation. Le guide ne sépare pas non plus les langues : le français, l’anglais et l’italien partagent souvent le même produit Cardmarket, donc le même prix. Les liens Cardmarket ouvrent les offres filtrées sur la langue de la carte. Dans la collection, un prix vérifié peut remplacer le prix de référence pour un exemplaire. Le japonais et le chinois ont parfois un autre produit. Les comptes de démonstration restent disponibles.

Pour reconstruire le fichier de catalogue à partir des sources :

```bash
node apps/api/scripts/build-real-catalog.mjs
```

| Compte                              | Mot de passe         | Rôle  |
| ----------------------------------- | -------------------- | ----- |
| `camille.admin@demo.pokecard.local` | `DemoAdmin!2026`     | ADMIN |
| `lea.martin@demo.pokecard.local`    | `DemoCollector!2026` | USER  |
| `noah.bernard@demo.pokecard.local`  | `DemoCollector!2026` | USER  |

## Vérifications

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm test:e2e
pnpm db:validate
```

Les tests d’intégration appellent la santé de l’API, l’authentification, la réinitialisation du mot de passe et les tendances contre PostgreSQL. Playwright couvre l’accueil, l’inscription, la connexion, la réinitialisation du mot de passe, le catalogue, la collection, les alertes et les tendances.

Les variables sont documentées dans `.env.example`. Ne commitez pas `.env`. `ADMIN_EMAIL`, `ADMIN_PASSWORD` et `POKEMON_TCG_API_KEY` sont réservées aux prochaines étapes.
