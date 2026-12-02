# Deepa Gold

Deepa Gold is a Next.js application for the jewellery showroom. The website
and its `/api` route handlers run together on Node.js.

## Set up locally

1. Install the project dependencies with `npm ci`.
2. Start the website with `npm run dev`.
3. Open `http://localhost:3000`.

If port 3000 is already in use, set `PORT` before starting the server.

For production, run `npm run build` and then `npm start`.

The API health check is available at `/api/health`. Public data and admin APIs
use Cloud Firestore. Configure `FIREBASE_PROJECT_ID` and Google Application
Default Credentials (or `GOOGLE_APPLICATION_CREDENTIALS`) for server access,
and set `NEXT_PUBLIC_FIREBASE_API_KEY` for Firebase Authentication sign-in.
Enable Email/Password in Firebase Authentication and ensure the sign-in email
matches an admin profile in the Firestore `admins` collection.

Homepage banner images are compressed and stored directly in each Firestore
document in the `banners` collection, with their title, order, and active status.
No Firebase Storage bucket is required. Admin uploads are converted to JPEG and
limited to 600 KB per image to stay within Firestore's 1 MiB document limit.
The homepage displays no banner image until an active Firestore banner is available.

To copy the local SQLite backup into Firebase Firestore, follow
[scripts/README.md](./scripts/README.md). The migration script is read-only
with respect to SQLite and defaults to a dry run.

## GitHub

Use `.env.example` as the configuration template. Never commit `.env`,
`node_modules`, or generated build output; these are excluded by `.gitignore`.

updated 1
