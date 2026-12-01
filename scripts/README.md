# SQLite to Firebase Firestore migration

This migration copies `data/deepa_gold_fallback.sqlite` into the default
Cloud Firestore database of a Firebase project. It does not host the website,
or delete SQLite data.

The script opens SQLite in read-only mode. It preserves each row's numeric
`id` field and uses its string form as the Firestore document ID. SQLite values
are copied without reshaping. The `password` field in `admins` is deliberately
excluded; create admin sign-in accounts separately with Firebase Authentication.

The inspected local backup currently contains:

| Collection | Rows |
| --- | ---: |
| admins | 1 |
| banners | 0 |
| categories | 8 |
| inquiries | 0 |
| product_images | 16 |
| products | 8 |
| rates | 6 |
| services | 6 |
| settings | 12 |

These counts describe this local SQLite backup only.

## Steps

1. In the [Firebase Console](https://console.firebase.google.com/), create or
   select a Firebase project.
2. Open **Build → Firestore Database → Create database**. Choose **Production
   mode**, select a location, and create the default `(default)` database.
   The location cannot be changed later. This creates a database only; it does
   not host the website.
3. Add the Firebase project ID to the project-root `.env`:

   ```dotenv
   FIREBASE_PROJECT_ID=your-firebase-project-id
   ```

4. Configure local server credentials. Recommended for local development:
   install the Google Cloud CLI and run:

   ```powershell
   gcloud auth application-default login
   ```

   The signed-in Google account must have permission to write Firestore data
   in this project. Alternatively, use a service-account JSON file kept outside
   the repository and set `GOOGLE_APPLICATION_CREDENTIALS` in `.env` to its
   path. Never commit or share the service-account key.
5. In PowerShell, inspect the source counts without connecting to Firebase:

   ```powershell
   npm.cmd run migrate:firestore -- --inspect
   ```

6. Check Firebase credentials and confirm the destination collections are
   empty. This command does not write any records:

   ```powershell
   npm.cmd run migrate:firestore -- --dry-run
   ```

   The script refuses to overwrite data. If a target collection is not empty,
   stop and decide how to handle it before importing.
7. When the dry run is correct, perform the import:

   ```powershell
   npm.cmd run migrate:firestore -- --apply
   ```

8. In Firebase Console, open **Firestore Database → Data** and verify the
   collection document counts match the SQLite summary above. Keep the SQLite
   backup until you have verified the imported data.

The import uses a single Firestore batch and is limited to 500 rows; this
backup contains 57. `--dry-run` is the default if no mode is supplied.

This script imports data only. The website's data/admin API routes remain
disabled until a separate Firebase-backed API implementation is added.
