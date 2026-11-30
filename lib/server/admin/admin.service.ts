import { Document, Filter } from 'mongodb';
import { DatabaseService } from '../database/database.service';
import { calculateProductPrice, formatPrice } from '../common/pricing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '../errors';

type JsonRecord = Record<string, unknown>;

interface ProductDocument extends Document {
  id: number;
  name: string;
  slug: string;
  sku: string;
  category_id: number | null;
  description: string;
  purity: string;
  metal_type: string;
  weight_grams: number;
  making_charges_percent: number;
  flat_making_charge: number;
  fixed_price: number;
  is_fixed_price: number;
  image_url: string;
  is_featured: number;
  is_new: number;
  is_available: number;
  created_at?: string;
  updated_at?: string;
}

interface CategoryDocument extends Document {
  id: number;
  name: string;
  slug: string;
  display_order: number;
  is_active: number;
}

export interface RateDocument extends Document {
  id: number;
  metal: string;
  purity: string;
  rate_per_gram: number;
  rate_change: number;
  change_direction: string;
  display_order: number;
  updated_at?: string;
}

function text(value: unknown, fallback = '') {
  return String(value ?? fallback).trim();
}

function number(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function flag(value: unknown) {
  return value === true || value === 1 || value === '1' ? 1 : 0;
}

function slugify(value: string) {
  return (
    value
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `item-${Date.now()}`
  );
}

function timestamp() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const publicProjection = { _id: 0 };

export class AdminService {
  constructor(private readonly db: DatabaseService) {}

  async getDashboard() {
    const [totalProducts, featuredProducts, activeCategories, pendingInquiries, rates, inquiries, products] =
      await Promise.all([
        this.db.collection('products').countDocuments({ is_available: 1 }),
        this.db.collection('products').countDocuments({ is_available: 1, is_featured: 1 }),
        this.db.collection('categories').countDocuments({ is_active: 1 }),
        this.db.collection('inquiries').countDocuments({ status: 'new' }),
        this.db
          .collection<RateDocument>('rates')
          .find({}, { projection: publicProjection })
          .sort({ display_order: 1, id: 1 })
          .toArray(),
        this.db
          .collection('inquiries')
          .find({}, { projection: publicProjection })
          .sort({ created_at: -1 })
          .limit(5)
          .toArray(),
        this.db
          .collection<ProductDocument>('products')
          .find({}, { projection: publicProjection })
          .sort({ created_at: -1 })
          .limit(5)
          .toArray(),
      ]);
    const categoryIds = [
      ...new Set(
        products
          .map((product) => product.category_id)
          .filter((id): id is number => typeof id === 'number'),
      ),
    ];
    const categories = await this.db
      .collection<CategoryDocument>('categories')
      .find({ id: { $in: categoryIds } }, { projection: publicProjection })
      .toArray();
    const categoryById = new Map(categories.map((category) => [category.id, category]));
    const gold22 = rates.find((rate) => rate.purity.includes('22K'));

    return {
      success: true,
      metrics: {
        total_products: totalProducts,
        featured_products: featuredProducts,
        active_categories: activeCategories,
        pending_inquiries: pendingInquiries,
        rate_22k: Number(gold22?.rate_per_gram ?? 6860),
      },
      rates,
      recent_inquiries: inquiries,
      recent_products: products.map((product) => ({
        ...product,
        category_name:
          product.category_id === null
            ? null
            : categoryById.get(product.category_id)?.name ?? null,
      })),
    };
  }

  async updateQuickRates(input: JsonRecord) {
    const targets = [
      ['rate_24k', '24K'],
      ['rate_22k', '22K'],
      ['rate_silver925', '925'],
    ] as const;
    for (const [key, purity] of targets) {
      const value = number(input[key]);
      if (value > 0) {
        await this.db.collection('rates').updateMany(
          { purity: new RegExp(escapeRegex(purity), 'i') },
          { $set: { rate_per_gram: value, updated_at: timestamp() } },
        );
      }
    }
    return { success: true, message: 'Bullion rates updated.' };
  }

  async listProducts(search = '', category = 'all') {
    const filter: Filter<ProductDocument> = {};
    if (search.trim()) {
      const expression = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { name: expression },
        { sku: expression },
        { description: expression },
      ];
    }
    if (category !== 'all') filter.category_id = number(category, -1);

    const rows = await this.db
      .collection<ProductDocument>('products')
      .find(filter, { projection: publicProjection })
      .sort({ created_at: -1, id: -1 })
      .toArray();
    const categoryIds = [
      ...new Set(
        rows
          .map((row) => row.category_id)
          .filter((id): id is number => typeof id === 'number'),
      ),
    ];
    const [categories, rates, gst] = await Promise.all([
      this.db
        .collection<CategoryDocument>('categories')
        .find({ id: { $in: categoryIds } }, { projection: publicProjection })
        .toArray(),
      this.db
        .collection<RateDocument>('rates')
        .find({}, { projection: publicProjection })
        .toArray(),
      this.getGst(),
    ]);
    const categoryById = new Map(categories.map((item) => [item.id, item]));
    return {
      success: true,
      products: rows.map((row) => {
        const categoryRow =
          row.category_id === null ? undefined : categoryById.get(row.category_id);
        const product = {
          ...row,
          category_name: categoryRow?.name ?? null,
        };
        const price = calculateProductPrice(product, rates, gst);
        return {
          ...product,
          final_price: price.final_price,
          price_formatted: formatPrice(price.final_price),
        };
      }),
    };
  }

  async getProduct(id: number) {
    const product = await this.db
      .collection<ProductDocument>('products')
      .findOne({ id }, { projection: publicProjection });
    if (!product) throw new NotFoundException('Product not found.');
    const images = await this.db
      .collection('product_images')
      .find({ product_id: id }, { projection: publicProjection })
      .sort({ display_order: 1, id: 1 })
      .toArray();
    return { success: true, product: { ...product, images } };
  }

  async createProduct(input: JsonRecord) {
    const name = text(input.name);
    if (!name) throw new BadRequestException('Product name is required.');
    const categoryId = number(input.category_id);
    if (!categoryId) throw new BadRequestException('Select a category.');
    const sku =
      text(input.sku) ||
      `AJ-${slugify(name).replace(/-/g, '').slice(0, 4).toUpperCase()}-${Date.now()
        .toString()
        .slice(-5)}`;
    if (await this.db.collection('products').findOne({ sku })) {
      throw new ConflictException('A product with this SKU already exists.');
    }
    const slug = await this.uniqueSlug('products', slugify(name));
    const imageUrl = text(input.image_url);
    const id = await this.db.nextId('products');
    const createdAt = timestamp();
    const product: ProductDocument = {
      _id: id,
      id,
      name,
      slug,
      sku,
      category_id: categoryId,
      subcategory: text(input.subcategory),
      description: text(input.description),
      purity: text(input.purity, '22K (91.6% Hallmark Gold)'),
      metal_type: text(input.metal_type, 'Gold'),
      weight_grams: number(input.weight_grams),
      stone_details: text(input.stone_details),
      making_charges_percent: number(input.making_charges_percent, 12),
      flat_making_charge: number(input.flat_making_charge),
      fixed_price: number(input.fixed_price),
      is_fixed_price: flag(input.is_fixed_price),
      image_url: imageUrl,
      is_featured: flag(input.is_featured),
      is_new: flag(input.is_new ?? 1),
      is_available: flag(input.is_available ?? 1),
      created_at: createdAt,
      updated_at: createdAt,
    };
    await this.db.collection<ProductDocument>('products').insertOne(product);

    const gallery = Array.isArray(input.gallery_urls) ? input.gallery_urls : [];
    const urls = [imageUrl, ...gallery.map((url) => text(url)).filter(Boolean)];
    for (const [index, url] of urls.entries()) {
      const imageId = await this.db.nextId('product_images');
      await this.db.collection<Document & { _id: number }>('product_images').insertOne({
        _id: imageId,
        id: imageId,
        product_id: id,
        image_url: url,
        display_order: index + 1,
        created_at: createdAt,
      });
    }
    return { success: true, product_id: id, slug };
  }

  async updateProduct(id: number, input: JsonRecord) {
    const products = this.db.collection<ProductDocument>('products');
    if (!(await products.findOne({ id }, { projection: { _id: 1 } }))) {
      throw new NotFoundException('Product not found.');
    }
    const name = text(input.name);
    if (!name) throw new BadRequestException('Product name is required.');
    await products.updateOne(
      { id },
      {
        $set: {
          name,
          sku: text(input.sku),
          category_id: number(input.category_id),
          subcategory: text(input.subcategory),
          description: text(input.description),
          purity: text(input.purity),
          metal_type: text(input.metal_type),
          weight_grams: number(input.weight_grams),
          stone_details: text(input.stone_details),
          making_charges_percent: number(input.making_charges_percent),
          flat_making_charge: number(input.flat_making_charge),
          fixed_price: number(input.fixed_price),
          is_fixed_price: flag(input.is_fixed_price),
          image_url: text(input.image_url),
          is_featured: flag(input.is_featured),
          is_new: flag(input.is_new),
          is_available: flag(input.is_available),
          updated_at: timestamp(),
        },
      },
    );
    if (Array.isArray(input.gallery_urls)) {
      await this.db.collection('product_images').deleteMany({ product_id: id });
      const imageUrl = text(input.image_url);
      const urls = [
        imageUrl,
        ...input.gallery_urls.map((url) => text(url)).filter(Boolean),
      ].filter(Boolean);
      for (const [index, url] of urls.entries()) {
        const imageId = await this.db.nextId('product_images');
        await this.db.collection<Document & { _id: number }>('product_images').insertOne({
          _id: imageId,
          id: imageId,
          product_id: id,
          image_url: url,
          display_order: index + 1,
          created_at: timestamp(),
        });
      }
    }
    return { success: true };
  }

  async updateProductFlags(id: number, input: JsonRecord) {
    const set: JsonRecord = {};
    for (const key of ['is_featured', 'is_available', 'is_new'] as const) {
      if (key in input) set[key] = flag(input[key]);
    }
    if (Object.keys(set).length) {
      await this.db.collection('products').updateOne({ id }, { $set: set });
    }
    return { success: true };
  }

  async deleteProduct(id: number) {
    await this.db.collection('product_images').deleteMany({ product_id: id });
    const result = await this.db.collection('products').deleteOne({ id });
    if (!result.deletedCount) throw new NotFoundException('Product not found.');
    return { success: true };
  }

  async listCategories() {
    const [categories, products] = await Promise.all([
      this.db
        .collection<CategoryDocument>('categories')
        .find({}, { projection: publicProjection })
        .sort({ display_order: 1, name: 1 })
        .toArray(),
      this.db
        .collection('products')
        .find({}, { projection: { _id: 0, category_id: 1 } })
        .toArray(),
    ]);
    const counts = new Map<number, number>();
    for (const product of products) {
      if (typeof product.category_id === 'number') {
        counts.set(
          product.category_id,
          (counts.get(product.category_id) ?? 0) + 1,
        );
      }
    }
    return {
      success: true,
      categories: categories.map((category) => ({
        ...category,
        product_count: counts.get(category.id) ?? 0,
      })),
    };
  }

  async createCategory(input: JsonRecord) {
    const name = text(input.name);
    if (!name) throw new BadRequestException('Category name is required.');
    const slug = await this.uniqueSlug(
      'categories',
      slugify(text(input.slug) || name),
    );
    const id = await this.db.nextId('categories');
    await this.db.collection<Document & { _id: number }>('categories').insertOne({
      _id: id,
      id,
      name,
      slug,
      description: text(input.description),
      image_url: text(input.image_url),
      display_order: number(input.display_order),
      is_active: flag(input.is_active ?? 1),
      created_at: timestamp(),
    });
    return { success: true, category_id: id };
  }

  async updateCategory(id: number, input: JsonRecord) {
    const slug = slugify(text(input.slug) || text(input.name));
    const duplicate = await this.db
      .collection('categories')
      .findOne({ slug, id: { $ne: id } }, { projection: { _id: 1 } });
    if (duplicate) throw new ConflictException('A category with this slug already exists.');
    const result = await this.db.collection('categories').updateOne(
      { id },
      {
        $set: {
          name: text(input.name),
          slug,
          description: text(input.description),
          image_url: text(input.image_url),
          display_order: number(input.display_order),
          is_active: flag(input.is_active),
        },
      },
    );
    if (!result.matchedCount) throw new NotFoundException('Category not found.');
    return { success: true };
  }

  async deleteCategory(id: number) {
    const productCount = await this.db
      .collection('products')
      .countDocuments({ category_id: id });
    if (productCount) {
      throw new ConflictException('Cannot delete a category that contains products.');
    }
    const result = await this.db.collection('categories').deleteOne({ id });
    if (!result.deletedCount) throw new NotFoundException('Category not found.');
    return { success: true };
  }

  async listServices() {
    const services = await this.db
      .collection('services')
      .find({}, { projection: publicProjection })
      .sort({ display_order: 1, id: 1 })
      .toArray();
    return { success: true, services };
  }

  async createService(input: JsonRecord) {
    const title = text(input.title);
    if (!title) throw new BadRequestException('Service title is required.');
    const slug = await this.uniqueSlug(
      'services',
      slugify(text(input.slug) || title),
    );
    const id = await this.db.nextId('services');
    await this.db.collection<Document & { _id: number }>('services').insertOne({
      _id: id,
      id,
      title,
      slug,
      short_description: text(input.short_description),
      full_description: text(input.full_description),
      icon: text(input.icon, 'bi-gem'),
      image_url: text(input.image_url),
      display_order: number(input.display_order),
      is_active: flag(input.is_active ?? 1),
    });
    return { success: true, service_id: id };
  }

  async updateService(id: number, input: JsonRecord) {
    const slug = slugify(text(input.slug) || text(input.title));
    const duplicate = await this.db
      .collection('services')
      .findOne({ slug, id: { $ne: id } }, { projection: { _id: 1 } });
    if (duplicate) throw new ConflictException('A service with this slug already exists.');
    const result = await this.db.collection('services').updateOne(
      { id },
      {
        $set: {
          title: text(input.title),
          slug,
          short_description: text(input.short_description),
          full_description: text(input.full_description),
          icon: text(input.icon),
          image_url: text(input.image_url),
          display_order: number(input.display_order),
          is_active: flag(input.is_active),
        },
      },
    );
    if (!result.matchedCount) throw new NotFoundException('Service not found.');
    return { success: true };
  }

  async deleteService(id: number) {
    const result = await this.db.collection('services').deleteOne({ id });
    if (!result.deletedCount) throw new NotFoundException('Service not found.');
    return { success: true };
  }

  async listAllRates() {
    const rates = await this.db
      .collection<RateDocument>('rates')
      .find({}, { projection: { ...publicProjection, rate_change: 0, change_direction: 0 } })
      .sort({ display_order: 1, id: 1 })
      .toArray();
    return { success: true, rates };
  }

  async createRate(input: JsonRecord) {
    const metalInput = text(input.metal);
    const purity = text(input.purity);
    const metal = metalInput.toLowerCase() === 'gold' ? 'Gold' : 'Silver';
    const amount = number(input.rate_per_gram, -1);
    if (!['gold', 'silver'].includes(metalInput.toLowerCase()) || !purity || purity.length > 60) {
      throw new BadRequestException('Select a metal and enter a purity label.');
    }
    if (amount <= 0) throw new BadRequestException('Rate must be greater than zero.');

    const rates = this.db.collection<RateDocument>('rates');
    const existing = await rates
      .find({}, { projection: { metal: 1, purity: 1, display_order: 1 } })
      .toArray();
    const duplicate = existing.some(
      (rate) =>
        text(rate.metal).toLowerCase() === metal.toLowerCase() &&
        text(rate.purity).toLowerCase() === purity.toLowerCase(),
    );
    if (duplicate) {
      throw new ConflictException('A rate already exists for this metal and purity.');
    }

    const id = await this.db.nextId('rates');
    const displayOrder = existing.reduce(
      (maximum, rate) => Math.max(maximum, number(rate.display_order)),
      0,
    ) + 1;
    await this.db.collection<Document & { _id: number }>('rates').insertOne({
      _id: id,
      id,
      metal,
      purity,
      rate_per_gram: amount,
      rate_change: 0,
      change_direction: 'up',
      display_order: displayOrder,
      updated_at: timestamp(),
    });
    return { success: true, rate_id: id };
  }

  async deleteRate(id: number) {
    const result = await this.db.collection('rates').deleteOne({ id });
    if (!result.deletedCount) throw new NotFoundException('Rate not found.');
    return { success: true };
  }

  async updateRates(rates: Array<JsonRecord>) {
    const rateCollection = this.db.collection<RateDocument>('rates');
    const existingRates = await rateCollection.find().toArray();
    for (const rate of rates) {
      const id = number(rate.id);
      if (!id) throw new BadRequestException('Each rate requires an id.');
      const metalInput = text(rate.metal);
      const metal = metalInput.toLowerCase() === 'gold' ? 'Gold' : 'Silver';
      const purity = text(rate.purity);
      const amount = number(rate.rate_per_gram, -1);
      if (
        !['gold', 'silver'].includes(metalInput.toLowerCase()) ||
        !purity ||
        purity.length > 60 ||
        amount <= 0
      ) {
        throw new BadRequestException('Rate details are invalid.');
      }
      const duplicate = existingRates.some(
        (existing) =>
          existing.id !== id &&
          text(existing.metal).toLowerCase() === metal.toLowerCase() &&
          text(existing.purity).toLowerCase() === purity.toLowerCase(),
      );
      if (duplicate) {
        throw new ConflictException('A rate already exists for this metal and purity.');
      }
      const result = await rateCollection.updateOne(
        { id },
        {
          $set: {
            metal,
            purity,
            rate_per_gram: amount,
            updated_at: timestamp(),
          },
        },
      );
      if (!result.matchedCount) throw new NotFoundException(`Rate ${id} not found.`);
      const current = existingRates.find((existing) => existing.id === id);
      if (current) {
        current.metal = metal;
        current.purity = purity;
      }
    }
    return { success: true };
  }

  async listInquiries(status = 'all') {
    const allowed = ['all', 'new', 'contacted', 'completed'];
    if (!allowed.includes(status)) {
      throw new BadRequestException('Invalid inquiry status filter.');
    }
    const filter = status === 'all' ? {} : { status };
    const inquiries = await this.db
      .collection('inquiries')
      .find(filter, { projection: publicProjection })
      .sort({ created_at: -1 })
      .toArray();
    return { success: true, inquiries };
  }

  async updateInquiryStatus(id: number, status: string) {
    if (!['new', 'contacted', 'completed'].includes(status)) {
      throw new BadRequestException('Status must be new, contacted, or completed.');
    }
    const result = await this.db
      .collection('inquiries')
      .updateOne({ id }, { $set: { status } });
    if (!result.matchedCount) throw new NotFoundException('Inquiry not found.');
    return { success: true };
  }

  async deleteInquiry(id: number) {
    const result = await this.db.collection('inquiries').deleteOne({ id });
    if (!result.deletedCount) throw new NotFoundException('Inquiry not found.');
    return { success: true };
  }

  async listSettings() {
    const rows = await this.db
      .collection('settings')
      .find({}, { projection: { _id: 0, setting_key: 1, setting_value: 1 } })
      .sort({ setting_key: 1 })
      .toArray();
    return {
      success: true,
      settings: Object.fromEntries(
        rows.map((item) => [item.setting_key as string, item.setting_value]),
      ),
    };
  }

  async saveSettings(input: JsonRecord) {
    const allowed = [
      'brand_name',
      'brand_tagline',
      'brand_phone',
      'brand_whatsapp',
      'brand_email',
      'brand_instagram',
      'brand_address',
      'opening_hours',
      'gst_percent',
      'announcement_bar',
      'hero_headline',
      'hero_subheadline',
    ];
    for (const key of allowed) {
      if (key in input) {
        const value = text(input[key]);
        if (
          key === 'gst_percent' &&
          (number(value, -1) < 0 || number(value, -1) > 100)
        ) {
          throw new BadRequestException('GST percent must be between 0 and 100.');
        }
        const existing = await this.db
          .collection('settings')
          .findOne({ setting_key: key }, { projection: { _id: 1 } });
        if (existing) {
          await this.db
            .collection('settings')
            .updateOne({ _id: existing._id }, { $set: { setting_value: value } });
        } else {
          const id = await this.db.nextId('settings');
          await this.db
            .collection<Document & { _id: number }>('settings')
            .insertOne({
            _id: id,
            id,
            setting_key: key,
            setting_value: value,
          });
        }
      }
    }
    return { success: true };
  }

  private async getGst() {
    const row = await this.db
      .collection('settings')
      .findOne({ setting_key: 'gst_percent' }, { projection: publicProjection });
    return row ? number(row.setting_value, 3) : 3;
  }

  private async uniqueSlug(collectionName: string, initialSlug: string) {
    const collection = this.db.collection(collectionName);
    let slug = initialSlug;
    let suffix = 1;
    while (await collection.findOne({ slug }, { projection: { _id: 1 } })) {
      slug = `${initialSlug}-${suffix++}`;
    }
    return slug;
  }
}
