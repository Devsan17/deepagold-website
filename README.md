# Deepa Gold

Deepa Gold is a Next.js application for the jewellery showroom. The website
and its `/api` route handlers run together on Node.js and connect to MongoDB.

## Set up locally

1. Install the project dependencies with `npm ci`.
2. Copy `.env.example` to `.env` and set your MongoDB connection, database name,
   and a unique, long `JWT_SECRET`.
3. Start the website and API with `npm run dev`.
4. Open `http://localhost:3000`.

If port 3000 is already in use, set `PORT` before starting the server.

For production, run `npm run build` and then `npm start`.

The API is available under `/api` on the same origin. `/api/health` reports
application status.

## Database maintenance

The SQLite migration source is local-only and is not included in Git. Provide
`data/deepa_gold_fallback.sqlite` separately if you need to run the optional
`npm run migrate:sqlite` command. The admin password reset is available through
`npm run reset:admin-password`. See [scripts/README.md](./scripts/README.md)
for details.

## GitHub

Use `.env.example` as the configuration template. Never commit `.env`, database
files, `node_modules`, or generated build output; these are excluded by
`.gitignore`.
