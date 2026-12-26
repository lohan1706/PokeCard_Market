# Déploiement

PokéCard Market se déploie avec Docker Compose. La même procédure sert en local et sur un serveur qui a Docker et Docker Compose.

## Prérequis

- Docker et Docker Compose
- Un fichier `.env` créé depuis `.env.example`

Changez `POSTGRES_PASSWORD` avant un déploiement accessible depuis l’extérieur. `WEB_ORIGIN` doit être l’adresse publique du site, par exemple `https://pokecard.example`.

## Lancer l’application

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec api ./node_modules/.bin/tsx prisma/seed.ts
```

Le conteneur API applique les migrations au démarrage. Le seed charge le catalogue réel. Il peut être relancé : il ne duplique pas les prix. Sur Windows, reconstruisez les images après une mise à jour du projet : `docker compose up --build -d`.

- Application : port 3000
- API : port 3001, santé sur `/api/v1/health`
- Documentation OpenAPI : `/api/docs`

Le worker met à jour les prix chaque jour, le catalogue chaque semaine, puis réévalue les alertes.

## Vérifier

```bash
docker compose ps
curl -fsS http://localhost:3001/api/v1/health
curl -fsS -o /dev/null -w '%{http_code}\n' http://localhost:3000/cards
```

La santé doit répondre `{"status":"ok"}` ou un objet dont le statut indique que la base répond. La page cartes doit répondre `200`.

## Arrêter

```bash
docker compose down
```

Les données restent dans le volume `postgres_data`. `docker compose down -v` les supprime.

## Mot de passe oublié

Si `SMTP_HOST` et `SMTP_FROM` sont renseignés, le lien part par e-mail. Sans serveur d’e-mail, `PASSWORD_RESET_SHOW_LINK=true` affiche le lien dans l’application. En production publique, renseignez le serveur SMTP et laissez `PASSWORD_RESET_SHOW_LINK=false`.
