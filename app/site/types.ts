export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  purity: string;
  metal_type: string;
  weight_grams: number;
  image_url: string;
  category_name?: string;
  category_slug?: string;
  is_featured?: number;
  is_new?: number;
  details_pending_confirmation?: boolean;
  final_price: number | null;
  price_formatted: string;
  description?: string;
  stone_details?: string;
  price_data?: Record<string, number | boolean> | null;
}

export interface Rate {
  id: number;
  metal: string;
  purity: string;
  rate_per_gram: number;
  rate_per_gram_formatted: string;
}
