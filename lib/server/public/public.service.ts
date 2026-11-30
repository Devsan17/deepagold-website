import { Document } from 'mongodb';
import { DatabaseService } from '../database/database.service';
import { getCuratedProductCategorySlug } from '../products/catalog-presentation';

interface CategoryRow extends Document {
  id: number;
  name: string;
  slug: string;
  is_active: number;
  display_order: number;
  product_count?: number;
}

export class PublicService {
  constructor(private readonly database: DatabaseService) {}

  async getCategories() {
    const [categories, products] = await Promise.all([
      this.database
        .collection<CategoryRow>('categories')
        .find({ is_active: 1 }, { projection: { _id: 0 } })
        .sort({ display_order: 1, name: 1 })
        .toArray(),
      this.database
        .collection('products')
        .find({ is_available: 1 }, { projection: { _id: 0, id: 1, category_id: 1 } })
        .toArray(),
    ]);
    const categoryIdBySlug = new Map(categories.map((category) => [category.slug, category.id]));
    const productCounts = new Map<number, number>();
    for (const product of products) {
      const curatedCategorySlug = getCuratedProductCategorySlug(Number(product.id));
      const categoryId = curatedCategorySlug
        ? categoryIdBySlug.get(curatedCategorySlug)
        : product.category_id;
      if (typeof categoryId === 'number') {
        productCounts.set(
          categoryId,
          (productCounts.get(categoryId) ?? 0) + 1,
        );
      }
    }

    return {
      success: true,
      categories: categories.map((category) => ({
        ...category,
        product_count: productCounts.get(category.id) ?? 0,
      })),
    };
  }

  async getServices() {
    const services = await this.database
      .collection('services')
      .find({ is_active: 1 }, { projection: { _id: 0 } })
      .sort({ display_order: 1, id: 1 })
      .toArray();
    return { success: true, services };
  }

  async getSettings() {
    const rows = await this.database
      .collection('settings')
      .find({}, { projection: { _id: 0, setting_key: 1, setting_value: 1 } })
      .toArray();
    return {
      success: true,
      settings: Object.fromEntries(
        rows.map((row) => [row.setting_key as string, row.setting_value]),
      ),
    };
  }
}
