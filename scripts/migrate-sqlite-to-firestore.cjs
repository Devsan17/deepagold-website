require('dotenv').config({ path: require('node:path').resolve(__dirname, '..', '.env') });

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const databasePath = path.resolve(__dirname, '..', 'data', 'deepa_gold_fallback.sqlite');
const tables = [
  'admins',
  'banners',
  'categories',
  'inquiries',
  'product_images',
  'products',
  'rates',
  'services',
  'settings',
];
const args = new Set(process.argv.slice(2));
const allowedArgs = new Set(['--inspect', '--dry-run', '--apply']);

function usage() {
  console.log([
    'Usage:',
    '  npm run migrate:firestore -- --inspect',
    '  npm run migrate:firestore -- --dry-run',
    '  npm run migrate:firestore -- --apply',
  ].join('\n'));
}

function readSource() {
  if (!fs.existsSync(databasePath)) {
    throw new Error(`SQLite source file was not found: ${databasePath}`);
  }

  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const availableTables = new Set(
      database.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
      ).all().map(({ name }) => name),
    );
    const missingTables = tables.filter((table) => !availableTables.has(table));
    if (missingTables.length > 0) {
      throw new Error(`SQLite source is missing expected tables: ${missingTables.join(', ')}`);
    }

    return new Map(tables.map((table) => {
      const rows = database.prepare(`SELECT * FROM "${table}" ORDER BY id`).all();
      return [table, rows];
    }));
  } finally {
    database.close();
  }
}

function printSourceSummary(rowsByTable) {
  let total = 0;
  for (const [table, rows] of rowsByTable) {
    console.log(`${table}: ${rows.length} row(s)`);
    total += rows.length;
  }
  console.log(`Total source rows: ${total}`);
  console.log('Admin password hashes are excluded from the Firestore import.');
}

function firestoreData(table, row) {
  if (row.id === null || row.id === undefined) {
    throw new Error(`A row in "${table}" has no id; refusing to guess its Firestore document ID.`);
  }
  if (String(row.id).includes('/')) {
    throw new Error(`A row in "${table}" has an invalid document ID.`);
  }

  const data = { ...row };
  if (table === 'admins') {
    delete data.password;
  }
  return data;
}

async function main() {
  for (const arg of args) {
    if (!allowedArgs.has(arg)) {
      usage();
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  const selectedModes = ['--inspect', '--dry-run', '--apply'].filter((arg) => args.has(arg));
  if (selectedModes.length > 1) {
    usage();
    throw new Error('Choose only one mode.');
  }
  const mode = selectedModes[0] || '--dry-run';
  const rowsByTable = readSource();
  printSourceSummary(rowsByTable);

  if (mode === '--inspect') {
    return;
  }

  const totalRows = [...rowsByTable.values()].reduce((total, rows) => total + rows.length, 0);
  if (totalRows > 500) {
    throw new Error(`This import has ${totalRows} rows; it exceeds Firestore's 500-write batch limit.`);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId || projectId === 'your-firebase-project-id') {
    throw new Error('Set FIREBASE_PROJECT_ID in the project-root .env before connecting to Firestore.');
  }

  const { applicationDefault, initializeApp } = require('firebase-admin/app');
  const { getFirestore } = require('firebase-admin/firestore');
  const app = initializeApp({
    credential: applicationDefault(),
    projectId,
  });
  const firestore = getFirestore(app);

  const destinationState = new Map();
  for (const table of tables) {
    const snapshot = await firestore.collection(table).limit(1).get();
    destinationState.set(table, snapshot.empty);
    console.log(`Firestore ${table}: ${snapshot.empty ? 'empty' : 'already contains documents'}`);
  }

  if (mode === '--dry-run') {
    console.log('Dry run only. No Firestore data was written.');
    console.log('Apply only when every destination collection above is empty.');
    return;
  }

  const nonEmptyCollections = [...destinationState]
    .filter(([, isEmpty]) => !isEmpty)
    .map(([table]) => table);
  if (nonEmptyCollections.length > 0) {
    throw new Error(
      `Refusing to overwrite or mix existing data. Non-empty collections: ${nonEmptyCollections.join(', ')}`,
    );
  }

  const batch = firestore.batch();
  let documentCount = 0;
  for (const [table, rows] of rowsByTable) {
    for (const row of rows) {
      batch.create(
        firestore.collection(table).doc(String(row.id)),
        firestoreData(table, row),
      );
      documentCount += 1;
    }
  }

  if (documentCount > 0) {
    await batch.commit();
  }
  console.log(`Import complete: ${documentCount} document(s) written to project ${projectId}.`);
  console.log('The SQLite source file was opened read-only and was not changed.');
}

main().catch((error) => {
  console.error(`Firestore migration failed: ${error.message}`);
  process.exitCode = 1;
});
