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
use Cloud Firestore.

## Firebase admin sign-in

1. Set `FIREBASE_PROJECT_ID` and `FIREBASE_API_KEY` to the project ID and Web API
   key from the same Firebase project. Existing deployments can also use
   `NEXT_PUBLIC_FIREBASE_API_KEY`.
2. Locally, set `GOOGLE_APPLICATION_CREDENTIALS` to the path to a service
   account JSON file. Application Default Credentials also work when authorized
   for both Firestore and Firebase Authentication. On Vercel, set
   `FIREBASE_SERVICE_ACCOUNT_JSON` to the full service account JSON as a sensitive
   environment variable and redeploy the application.
3. In Firebase Authentication, enable Email/Password and create the admin user.
   In Firestore, ensure the `admins` collection contains a profile whose `email`
   matches that user's email. The profile's `username` also works on the login
   form when it is set.

On Vercel, include `--experimental-require-module` in `NODE_OPTIONS` and
redeploy. Firebase Admin 14 currently loads the ES module `jose` through
CommonJS `require()`. Vercel disables this interop by default.
[Vercel Node.js runtime configuration](https://vercel.com/docs/functions/runtimes/node-js/advanced-node-configuration#experimental-nodejs-require-of-es-module)

## Homepage banners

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
