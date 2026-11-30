import { Document, Filter } from 'mongodb';
import { DatabaseService } from '../database/database.service';
import { calculateProductPrice, formatPrice } from '../common/pricing';
import {
  CatalogCategory,
  getCuratedProductIdBySlug,
  presentCatalogProduct,
} from './catalog-presentation';

interface ProductRow extends Document {
  id: number;
  name: string;
  slug: string;
  sku: string;
  image_url: string;
  purity: string;
  category_id: number | null;
  category_name?: string | null;
  category_slug?: string | null;
  is_fixed_price: number;
  fixed_price: number;
  weight_grams: number;
  metal_type: string;
  making_charges_percent: number;
  flat_making_charge: number;
  is_featured?: number;
}

interface CategoryRow extends Document {
  id: number;
  name: string;
  slug: string;
}

interface RateRow extends Document {
  purity: string;
  rate_per_gram: number;
}

const publicProjection = { _id: 0 };

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function addPublicPricing<T extends { details_pending_confirmation: boolean }>(
  product: T,
  priceData: ReturnType<typeof calculateProductPrice>,
) {
  return product.details_pending_confirmation
    ? {
        ...product,
        price_data: null,
        final_price: null,
        price_formatted: 'Enquire for current price',
      }
    : {
        ...product,
        price_data: priceData,
        final_price: priceData.final_price,
        price_formatted: formatPrice(priceData.final_price),
      };
}

export class ProductsService {
  constructor(private readonly database: DatabaseService) {}

  async getBySlug(slug: string) {
    const products = this.database.collection<ProductRow>('products');
    const curatedId = getCuratedProductIdBySlug(slug);
    const product = await products.findOne(
      curatedId === undefined ? { slug, is_available: 1 } : { id: curatedId, is_available: 1 },
      { projection: publicProjection },
    );
    if (!product) return { success: false, product: null };

    const [categories, images, rates, gst] = await Promise.all([
      this.database
        .collection<CategoryRow>('categories')
        .find({}, { projection: publicProjection })
        .toArray(),
      this.database
        .collection('product_images')
        .find({ product_id: product.id }, { projection: publicProjection })
        .sort({ display_order: 1, id: 1 })
        .toArray(),
      this.database
        .collection<RateRow>('rates')
        .find({}, { projection: publicProjection })
        .toArray(),
      this.getGstPercent(),
    ]);

    const categoryList: CatalogCategory[] = categories;
    const enrichedProduct = presentCatalogProduct(product, categoryList);
    const priceData = calculateProductPrice(enrichedProduct, rates, gst);
    const relatedRows = await products
      .find(
        {
          id: { $ne: product.id },
          is_available: 1,
        },
        { projection: publicProjection },
      )
      .sort({ created_at: -1 })
      .toArray();
    const relatedProducts = relatedRows
      .map((item) => presentCatalogProduct(item, categoryList))
      .filter((item) => item.category_slug === enrichedProduct.category_slug)
      .slice(0, 4);

    return {
      success: true,
      product: {
        ...enrichedProduct,
        images,
        ...addPublicPricing(enrichedProduct, priceData),
      },
      related: relatedProducts.map((item) => {
        const price = calculateProductPrice(item, rates, gst);
        return addPublicPricing(item, price);
      }),
    };
  }

  async list(options: {
    action: string;
    search: string;
    category: string;
    purity: string;
    metal: string;
    minPrice: number;
    maxPrice: number;
    sort: string;
    page: number;
    limit: number;
  }) {
    const search = options.search.trim();
    const products = this.database.collection<ProductRow>('products');
    const categories = await this.database
      .collection<CategoryRow>('categories')
      .find({}, { projection: publicProjection })
      .toArray();
    const categoryList: CatalogCategory[] = categories;

    if (options.action === 'suggestions' && search) {
      const expression = new RegExp(escapeRegex(search), 'i');
      const items = await products
        .find(
          { is_available: 1 },
          { projection: publicProjection },
        )
        .sort({ created_at: -1 })
        .toArray();
      const [rates, gst] = await Promise.all([
        this.database
          .collection<RateRow>('rates')
          .find({}, { projection: publicProjection })
          .toArray(),
        this.getGstPercent(),
      ]);
      const suggestions = items
        .map((item) => presentCatalogProduct(item, categoryList))
        .filter((item) =>
          [item.name, item.slug, item.sku, item.description, item.category_name]
            .filter((value): value is string => typeof value === 'string')
            .some((value) => expression.test(value)),
        )
        .slice(0, 6)
        .map((item) => {
          const price = calculateProductPrice(item, rates, gst);
          return {
            id: item.id,
            name: item.name,
            slug: item.slug,
            image_url: item.image_url,
            purity: item.details_pending_confirmation ? null : item.purity,
            price_formatted: addPublicPricing(item, price).price_formatted,
          };
        });
      return { success: true, suggestions };
    }

    const baseFilters: Filter<ProductRow>[] = [{ is_available: 1 }];
    if (options.action === 'featured') baseFilters.push({ is_featured: 1 });
    const rows = await products
      .find({ $and: baseFilters }, { projection: publicProjection })
      .sort({ created_at: -1, id: -1 })
      .toArray();
    const [rates, gst] = await Promise.all([
      this.database
        .collection<RateRow>('rates')
        .find({}, { projection: publicProjection })
        .toArray(),
      this.getGstPercent(),
    ]);
    const expression = search ? new RegExp(escapeRegex(search), 'i') : null;
    const selectedCategory = options.category && options.category !== 'all'
      ? categories.find((item) => item.slug === options.category || String(item.id) === options.category)
      : undefined;
    const enriched = rows
      .map((product) => presentCatalogProduct(product, categoryList))
      .filter((product) => {
        if (expression && ![
          product.name,
          product.slug,
          product.sku,
          product.description,
          product.category_name,
        ].some((value) => typeof value === 'string' && expression.test(value))) return false;
        if (options.category && options.category !== 'all' && product.category_id !== selectedCategory?.id) return false;
        if (options.purity && options.purity !== 'all') {
          const purities = options.purity.split(',').map((value) => value.trim()).filter(Boolean);
          if (!purities.some((purity) => new RegExp(escapeRegex(purity), 'i').test(product.purity))) return false;
        }
        if (options.metal && options.metal !== 'all' && product.metal_type !== options.metal) return false;
        return true;
      })
      .map((product) => {
        const priceData = calculateProductPrice(product, rates, gst);
        return {
          ...product,
          calculated_price_data: priceData,
        };
      })
      .filter((product) => {
        if (product.details_pending_confirmation && (options.minPrice > 0 || options.maxPrice > 0)) return false;
        if (options.minPrice > 0 && product.calculated_price_data.final_price < options.minPrice) return false;
        if (options.maxPrice > 0 && product.calculated_price_data.final_price > options.maxPrice) return false;
        return true;
      });

    if (options.sort === 'featured') {
      enriched.sort((a, b) => Number(b.is_featured ?? 0) - Number(a.is_featured ?? 0));
    } else if (options.sort === 'price_asc') {
      enriched.sort((a, b) => a.calculated_price_data.final_price - b.calculated_price_data.final_price);
    } else if (options.sort === 'price_desc') {
      enriched.sort((a, b) => b.calculated_price_data.final_price - a.calculated_price_data.final_price);
    } else if (options.sort === 'name_asc') {
      enriched.sort((a, b) => a.name.localeCompare(b.name));
    } else if (options.sort === 'name_desc') {
      enriched.sort((a, b) => b.name.localeCompare(a.name));
    }

    const totalCount = enriched.length;
    const offset = (options.page - 1) * options.limit;
    const pageProducts = enriched.slice(offset, offset + options.limit);
    const results = pageProducts.map(({ calculated_price_data, ...item }) =>
      addPublicPricing(item, calculated_price_data),
    );

    return {
      success: true,
      total: totalCount,
      count: totalCount,
      page: options.page,
      limit: options.limit,
      total_pages: Math.ceil(totalCount / options.limit),
      products: results,
      data: results,
    };
  }

  private async getGstPercent() {
    const row = await this.database
      .collection('settings')
      .findOne({ setting_key: 'gst_percent' }, { projection: publicProjection });
    return row ? Number(row.setting_value) : 3;
  }
}
