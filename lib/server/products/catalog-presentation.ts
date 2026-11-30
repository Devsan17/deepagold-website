export interface CatalogCategory {
  id: number;
  name: string;
  slug: string;
}

interface ProductPresentation {
  name: string;
  slug: string;
  categorySlug: string;
  fallbackCategoryName: string;
  imageUrl: string;
}

const productPresentations: Record<number, ProductPresentation> = {
  1: {
    name: 'The Maharani Polki Choker',
    slug: 'the-maharani-polki-choker',
    categorySlug: 'necklaces',
    fallbackCategoryName: 'Necklaces & Chokers',
    imageUrl: '/assets/jewels/IMG_2029.JPG.jpeg',
  },
  2: {
    name: 'Layered Gold Bead Necklace',
    slug: 'layered-gold-bead-necklace',
    categorySlug: 'necklaces',
    fallbackCategoryName: 'Necklaces & Chokers',
    imageUrl: '/assets/jewels/IMG_2032.JPG.jpeg',
  },
  3: {
    name: 'Royal Temple Heritage Jhumkas',
    slug: 'royal-temple-heritage-jhumkas',
    categorySlug: 'earrings',
    fallbackCategoryName: 'Earrings & Jhumkas',
    imageUrl: '/assets/jewels/IMG_2036.JPG.jpeg',
  },
  4: {
    name: 'Floral Gold Stud Earrings',
    slug: 'floral-gold-stud-earrings',
    categorySlug: 'earrings',
    fallbackCategoryName: 'Earrings & Jhumkas',
    imageUrl: '/assets/jewels/IMG_2040.JPG.jpeg',
  },
  5: {
    name: 'Traditional Bridal Necklace',
    slug: 'traditional-bridal-necklace',
    categorySlug: 'bridal',
    fallbackCategoryName: 'Bridal Heritage',
    imageUrl: '/assets/jewels/IMG_2051.JPG.jpeg',
  },
  6: {
    name: 'Ruby Drop Gold Necklace',
    slug: 'ruby-drop-gold-necklace',
    categorySlug: 'necklaces',
    fallbackCategoryName: 'Necklaces & Chokers',
    imageUrl: '/assets/jewels/IMG_2054.JPG.jpeg',
  },
  7: {
    name: 'Traditional Gold Bangle Pair',
    slug: 'traditional-gold-bangle-pair',
    categorySlug: 'bangles',
    fallbackCategoryName: 'Bangles & Kadas',
    imageUrl: '/assets/jewels/IMG_2059.JPG.jpeg',
  },
  8: {
    name: 'Lakshmi Temple Necklace',
    slug: 'lakshmi-temple-necklace',
    categorySlug: 'necklaces',
    fallbackCategoryName: 'Necklaces & Chokers',
    imageUrl: '/assets/jewels/IMG_2060.JPG.jpeg',
  },
};

export function getCuratedProductIdBySlug(slug: string) {
  const entry = Object.entries(productPresentations).find(([, product]) => product.slug === slug);
  return entry ? Number(entry[0]) : undefined;
}

export function getCuratedProductCategorySlug(productId: number) {
  return productPresentations[productId]?.categorySlug;
}

export function presentCatalogProduct<
  T extends {
    id: number;
    name: string;
    slug: string;
    image_url: string;
    category_id: number | null;
  },
>(product: T, categories: readonly CatalogCategory[]) {
  const presentation = productPresentations[product.id];
  if (!presentation) {
    const category = categories.find((item) => item.id === product.category_id);
    return {
      ...product,
      category_name: category?.name ?? null,
      category_slug: category?.slug ?? null,
      details_pending_confirmation: false,
    };
  }

  const category = categories.find((item) => item.slug === presentation.categorySlug);
  return {
    ...product,
    name: presentation.name,
    slug: presentation.slug,
    image_url: presentation.imageUrl,
    category_id: category?.id ?? product.category_id,
    category_name: category?.name ?? presentation.fallbackCategoryName,
    category_slug: category?.slug ?? presentation.categorySlug,
    details_pending_confirmation: true,
  };
}
