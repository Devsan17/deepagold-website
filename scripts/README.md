# Database maintenance scripts

The application is a single Next.js project. Its Node.js route handlers use
MongoDB; configure `MONGODB_URI`, `MONGODB_DB_NAME`, and `JWT_SECRET` in the
project-root `.env`. Do not commit that file or share its
connection URI. Use the Atlas **Drivers** URI (not the `mongosh` command), and
URL-encode reserved characters in the password.

From the repository root:

1. Install dependencies with `npm install`.
2. Start the website and API together with `npm run dev`.
3. Open `http://localhost:3000`.

For production, run `npm run build` followed by `npm start`. Set `PORT` if
port 3000 is already in use.

The website and API run together using Next.js on Node.js. The API is served
on the same origin under `/api`; its health endpoint is `/api/health`.

## Migrate SQLite data

Keep `SQLITE_DB_PATH` pointed at the existing SQLite file for the one-time
migration. Review source counts without connecting to Atlas using
`npm run migrate:sqlite -- --dry-run`, then import with `npm run migrate:sqlite`.

The migration preserves SQLite numeric IDs and admin password hashes, uses
MongoDB upserts so rerunning it does not overwrite existing Atlas documents,
and does not delete or modify the SQLite source. Review the counts in Atlas
before switching production traffic. The Next.js application creates MongoDB
indexes when its API initializes.

## Reset an admin password

Run `npm run reset:admin-password` from the repository root. The command
prompts for the admin username and a new password without displaying the
password as you type. It updates that account in MongoDB using the connection
settings in `.env`.
