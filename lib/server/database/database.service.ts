import { Collection, Db, Document, MongoClient } from 'mongodb';

interface CounterDocument extends Document {
  _id: string;
  seq: number;
}

export class DatabaseService {
  private client?: MongoClient;
  private database?: Db;

  async initialize() {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('MONGODB_URI must be set before the backend can start.');
    }

    this.client = new MongoClient(uri);
    await this.client.connect();
    this.database = this.client.db(process.env.MONGODB_DB_NAME || 'deepa_gold');
    await this.database.command({ ping: 1 });
    await Promise.all([
      this.database.collection('admins').createIndex({ username: 1 }, { unique: true }),
      this.database.collection('banners').createIndex({ id: 1 }, { unique: true }),
      this.database.collection('categories').createIndex({ id: 1 }, { unique: true }),
      this.database.collection('categories').createIndex({ slug: 1 }, { unique: true }),
      this.database.collection('inquiries').createIndex({ id: 1 }, { unique: true }),
      this.database.collection('inquiries').createIndex({ status: 1, created_at: -1 }),
      this.database.collection('product_images').createIndex(
        { id: 1 },
        { unique: true },
      ),
      this.database.collection('product_images').createIndex({
        product_id: 1,
        display_order: 1,
        id: 1,
      }),
      this.database.collection('products').createIndex({ id: 1 }, { unique: true }),
      this.database.collection('products').createIndex({ slug: 1 }, { unique: true }),
      this.database.collection('products').createIndex(
        { sku: 1 },
        {
          unique: true,
          partialFilterExpression: { sku: { $type: 'string' } },
        },
      ),
      this.database.collection('products').createIndex({
        is_available: 1,
        category_id: 1,
        created_at: -1,
      }),
      this.database.collection('rates').createIndex({ id: 1 }, { unique: true }),
      this.database.collection('services').createIndex({ id: 1 }, { unique: true }),
      this.database.collection('services').createIndex(
        { slug: 1 },
        {
          unique: true,
          partialFilterExpression: { slug: { $type: 'string' } },
        },
      ),
      this.database.collection('settings').createIndex(
        { setting_key: 1 },
        { unique: true },
      ),
      this.database.collection('settings').createIndex({ id: 1 }, { unique: true }),
    ]);
  }

  async close() {
    await this.client?.close();
  }

  collection<T extends Document = Document>(name: string): Collection<T> {
    if (!this.database) {
      throw new Error('MongoDB has not been initialized.');
    }
    return this.database.collection<T>(name);
  }

  async nextId(collectionName: string) {
    const counter = await this.collection<CounterDocument>('counters').findOneAndUpdate(
      { _id: collectionName },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' },
    );
    if (!counter) {
      throw new Error(`Could not allocate an ID for ${collectionName}.`);
    }
    return counter.seq;
  }
}
