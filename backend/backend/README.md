# SEOLens

AI website audit and optimization platform. Enter a URL and get scores for SEO, performance, accessibility, content, mobile usability and security, with evidence for every issue.

## Features
- Website crawl and six-category audit with fixed severity rules
- AI explanations and report chat (Grok, xAI)
- Dashboard, audit history, comparison and PDF export
- Admin panel for users, jobs and activity

## Tech stack
React (Vite), Tailwind CSS, Node.js, Express, PostgreSQL (Neon), Prisma 7, pg-boss, Lighthouse, Puppeteer.

## Setup
Requirements: Node.js, Google Chrome and a PostgreSQL database.

```bash
cd backend
npm install
cp .env.example .env   # fill in the values
npx prisma migrate deploy
npx prisma generate
```

```bash
cd frontend
npm install
```

## Run (three terminals)
| Folder | Command | Purpose |
|---|---|---|
| backend | `npm run dev` | API on port 5000 |
| backend | `npm run worker` | Runs audits |
| frontend | `npm run dev` | Website on http://localhost:5173 |

API documentation: http://localhost:5000/api/docs

## Make an admin
Sign up, then run in the database:
```sql
UPDATE "User" SET role='admin' WHERE email='you@example.com';
```
