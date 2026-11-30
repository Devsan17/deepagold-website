const path = require('path');
const sqlite3 = require('sqlite3');
const { MongoClient } = require('mongodb');

const TABLES = [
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

function all(database, sql) {
  return new Promise((resolve, reject) => {
    database.all(sql, (error, rows) => (error ? reject(error) : resolve(rows)));
  });
}

function openSqlite(databasePath) {
  return new Promise((resolve, reject) => {
    const database = new sqlite3.Database(
      databasePath,
      sqlite3.OPEN_READONLY,
      (error) => (error ? reject(error) : resolve(database)),
    );
  });
}

function closeSqlite(database) {
  return new Promise((resolve, reject) => {
    database.close((error) => (error ? reject(error) : resolve()));
  });
}

async function main() {
  const sqlitePath = path.resolve(
    process.cwd(),
    process.env.SQLITE_DB_PATH || 'data/deepa_gold_fallback.sqlite',
  );
  const sqlite = await openSqlite(sqlitePath);

  let client;
  try {
    const tableRows = new Map();
    for (const table of TABLES) {
      tableRows.set(table, await all(sqlite, `SELECT * FROM "${table}"`));
    }
    const sequences = new Map(
      (await all(sqlite, 'SELECT name, seq FROM sqlite_sequence')).map((row) => [
        row.name,
        Number(row.seq) || 0,
      ]),
    );

    if (process.argv.includes('--dry-run')) {
      for (const [table, rows] of tableRows) {
        console.log(`${table}: ${rows.length} row(s)`);
      }
      return;
    }

    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('Set MONGODB_URI in .env before running the migration.');
    }

    client = new MongoClient(uri);
    await client.connect();
    const database = client.db(process.env.MONGODB_DB_NAME || 'deepa_gold');

    for (const [table, rows] of tableRows) {
      if (rows.length) {
        await database.collection(table).bulkWrite(
          rows.map((row) => ({
            updateOne: {
              filter: { _id: row.id },
              update: { $setOnInsert: row },
              upsert: true,
            },
          })),
          { ordered: true },
        );
      }
      const maxId = rows.reduce(
        (maximum, row) => Math.max(maximum, Number(row.id) || 0),
        sequences.get(table) || 0,
      );
      await database.collection('counters').updateOne(
        { _id: table },
        { $max: { seq: maxId } },
        { upsert: true },
      );
      console.log(`${table}: migrated ${rows.length} row(s)`);
    }

    console.log(`SQLite data migrated to MongoDB database "${database.databaseName}".`);
  } finally {
    if (client) await client.close();
    await closeSqlite(sqlite);
  }
}

main().catch((error) => {
  console.error('SQLite to MongoDB migration failed:', error.message);
  process.exitCode = 1;
});
