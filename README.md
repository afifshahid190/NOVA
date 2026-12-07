# NOVA — online clothing shop

Labs 3–4: Node.js + Express + MongoDB (Mongoose) web application, deployed to the internet.

## Run locally

```bash
npm install
cp .env.example .env     # then edit the values
npm start                # http://localhost:3000
```

## Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | Port (the hosting sets it automatically) |
| `MONGODB_URI` | MongoDB connection string (MongoDB Atlas in production) |
| `SESSION_SECRET` | Long random string for signing session cookies |
| `NODE_ENV` | `production` on the hosting (enables secure cookies) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Optional: first admin account |

Secrets are never committed: `.env` is listed in `.gitignore`.

## Project structure

- `server/` — Express backend (API, models, validation, tests)
- `public/` — frontend served by Express (HTML, CSS, JS, images)

## Deployment

- Hosting: Netrun (PaaS), start command `npm start`
- Database: MongoDB Atlas (free M0 cluster)
- HTTPS: provided automatically by the platform

## Tests

```bash
npm test           # unit tests (Jest)
npm run coverage   # coverage report
```

Health check: `GET /api/health` returns `{"ok":true,"database":"connected"}`.

See `README.txt` for the full feature list and API routes.
