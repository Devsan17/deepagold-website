import { getFirebaseAuth, getFirebaseFirestore } from './firebase-admin';
import { getCuratedProductCategorySlug, getCuratedProductIdBySlug, presentCatalogProduct } from './catalog-presentation';
import { calculateProductPrice, formatPrice } from './pricing';

export type JsonRecord = Record<string, unknown>;

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const text = (value: unknown, fallback = '') => String(value ?? fallback).trim();
const number = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const flag = (value: unknown) => value === true || value === 1 || value === '1' ? 1 : 0;

function slugify(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `item-${Date.now()}`;
}

function publicRecord(record: JsonRecord): JsonRecord {
  const result = { ...record };
  delete result._id;
  delete result.sku;
  return result;
}

function sortRows<T extends JsonRecord>(rows: T[], field: string, direction: 'asc' | 'desc' = 'asc') {
  const sign = direction === 'asc' ? 1 : -1;
  return [...rows].sort((left, right) => {
    const a = left[field];
    const b = right[field];
    if (typeof a === 'number' && typeof b === 'number') return (a - b) * sign;
    return String(a ?? '').localeCompare(String(b ?? '')) * sign;
  });
}

async function rows(collectionName: string): Promise<JsonRecord[]> {
  const snapshot = await getFirebaseFirestore().collection(collectionName).get();
  return snapshot.docs.map((document) => document.data() as JsonRecord);
}

async function documentById(collectionName: string, id: number) {
  const snapshot = await getFirebaseFirestore().collection(collectionName).doc(String(id)).get();
  return snapshot.exists ? snapshot.data() as JsonRecord : null;
}

async function allocateIds(collectionName: string, count: number) {
  if (count < 1) return [];
  const db = getFirebaseFirestore();
  return db.runTransaction(async (transaction) => {
    const counterRef = db.collection('counters').doc(collectionName);
    const counter = await transaction.get(counterRef);
    const first = number(counter.data()?.seq) + 1;
    transaction.set(counterRef, { _id: collectionName, seq: first + count - 1 }, { merge: true });
    return Array.from({ length: count }, (_, index) => first + index);
  });
}

async function uniqueSlug(collectionName: string, initialSlug: string, exceptId?: number) {
  const existing = await rows(collectionName);
  let slug = initialSlug;
  let suffix = 1;
  while (existing.some((item) => item.slug === slug && number(item.id) !== exceptId)) {
    slug = `${initialSlug}-${suffix++}`;
  }
  return slug;
}

async function settingsRecord() {
  const settings = await rows('settings');
  return Object.fromEntries(settings.map((setting) => [
    text(setting.setting_key),
    text(setting.setting_value),
  ])) as Record<string, string>;
}

function catalogCategories(categoryRows: JsonRecord[]) {
  return categoryRows.map((category) => ({
    id: number(category.id),
    name: text(category.name),
    slug: text(category.slug),
  }));
}

function priceFor(product: JsonRecord, rates: JsonRecord[], gst: number) {
  return calculateProductPrice({
    is_fixed_price: number(product.is_fixed_price),
    fixed_price: number(product.fixed_price),
    weight_grams: number(product.weight_grams),
    purity: text(product.purity),
    metal_type: text(product.metal_type),
    making_charges_percent: number(product.making_charges_percent, 12),
    flat_making_charge: number(product.flat_making_charge),
  }, rates.map((rate) => ({
    purity: text(rate.purity),
    rate_per_gram: number(rate.rate_per_gram),
  })), gst);
}

export async function getPublicCategories() {
  const [categoryRows, productRows] = await Promise.all([rows('categories'), rows('products')]);
  const activeCategories = categoryRows.filter((item) => flag(item.is_active));
  const categoryIdBySlug = new Map(activeCategories.map((item) => [text(item.slug), number(item.id)]));
  const counts = new Map<number, number>();
  for (const product of productRows) {
    if (number(product.is_available) !== 1) continue;
    const curatedSlug = getCuratedProductCategorySlug(number(product.id));
    const categoryId = curatedSlug ? categoryIdBySlug.get(curatedSlug) ?? -1 : number(product.category_id, -1);
    counts.set(categoryId, (counts.get(categoryId) ?? 0) + 1);
  }
  const categories = sortRows(activeCategories, 'display_order')
    .map((category) => ({
      ...publicRecord(category),
      product_count: counts.get(number(category.id)) ?? 0,
    }));
  return { success: true, categories };
}

export async function getPublicServices() {
  const services = sortRows((await rows('services')).filter((item) => flag(item.is_active)), 'display_order')
    .map(publicRecord);
  return { success: true, services };
}

export async function getPublicSettings() {
  return { success: true, settings: await settingsRecord() };
}

export async function getPublicRates() {
  const rates = sortRows(await rows('rates'), 'display_order').map((rate) => {
    const result = publicRecord(rate);
    delete result.rate_change;
    delete result.change_direction;
    return {
      ...result,
      rate_per_gram_formatted: formatPrice(number(rate.rate_per_gram)),
    };
  });
  return { success: true, rates, updated_at: now() };
}

export async function listPublicProducts(params: URLSearchParams) {
  const [productRows, categoryRows, rateRows, settings] = await Promise.all([
    rows('products'),
    rows('categories'),
    rows('rates'),
    settingsRecord(),
  ]);
  const categories = catalogCategories(categoryRows);
  const search = text(params.get('search') || params.get('q')).toLowerCase();
  const categoryFilter = text(params.get('category'));
  const action = text(params.get('action'));
  const gst = number(settings.gst_percent, 3);
  const available = productRows.filter((product) => flag(product.is_available));
  const presented: JsonRecord[] = available.map((raw) => {
    const product = presentCatalogProduct({
      ...publicRecord(raw),
      id: number(raw.id),
      name: text(raw.name),
      slug: text(raw.slug),
      image_url: text(raw.image_url),
      category_id: raw.category_id === null ? null : number(raw.category_id),
      purity: text(raw.purity),
    }, categories);
    const priceData = priceFor(product, rateRows, gst);
    const publicProduct = product.details_pending_confirmation
      ? { ...product, price_data: null, final_price: null, price_formatted: '' }
      : { ...product, price_data: priceData, final_price: priceData.final_price, price_formatted: formatPrice(priceData.final_price) };
    return { ...publicProduct, calculated_price_data: priceData };
  });
  if (action === 'suggestions' && search) {
    const suggestions = presented
      .filter((product) => [
        product.name, product.slug, product.description, product.category_name,
      ].some((value) => text(value).toLowerCase().includes(search)))
      .slice(0, 6)
      .map((product) => ({
        id: product.id,
        name: product.name,
        slug: product.slug,
        image_url: product.image_url,
        price_formatted: product.price_formatted,
      }));
    return { success: true, suggestions };
  }
  let filtered = action === 'featured'
    ? presented.filter((product) => flag(product.is_featured))
    : presented;
  if (search) {
    filtered = filtered.filter((product) =>
      [product.name, product.slug, product.description, product.category_name]
        .some((value) => text(value).toLowerCase().includes(search)));
  }
  if (categoryFilter && categoryFilter !== 'all') {
    const selected = categories.find((category) => category.slug === categoryFilter || String(category.id) === categoryFilter);
    filtered = filtered.filter((product) => product.category_id === selected?.id);
  }
  const purityFilter = text(params.get('purity'));
  if (purityFilter && purityFilter !== 'all') {
    const purities = purityFilter.split(',').map((value) => value.trim()).filter(Boolean);
    filtered = filtered.filter((product) =>
      purities.some((purity) => text(product.purity).toLowerCase().includes(purity.toLowerCase())));
  }
  const metalFilter = text(params.get('metal'));
  if (metalFilter && metalFilter !== 'all') {
    filtered = filtered.filter((product) => product.metal_type === metalFilter);
  }
  const minPrice = number(params.get('min_price'));
  const maxPrice = number(params.get('max_price'));
  if (minPrice > 0) {
    filtered = filtered.filter((product) => !product.details_pending_confirmation
      && number(product.final_price) >= minPrice);
  }
  if (maxPrice > 0) {
    filtered = filtered.filter((product) => !product.details_pending_confirmation
      && number(product.final_price) <= maxPrice);
  }
  const sort = text(params.get('sort'));
  if (sort === 'featured') filtered.sort((a, b) => number(b.is_featured) - number(a.is_featured));
  else if (sort === 'price_asc') filtered.sort((a, b) => number(a.final_price) - number(b.final_price));
  else if (sort === 'price_desc') filtered.sort((a, b) => number(b.final_price) - number(a.final_price));
  else if (sort === 'name_asc') filtered.sort((a, b) => text(a.name).localeCompare(text(b.name)));
  else if (sort === 'name_desc') filtered.sort((a, b) => text(b.name).localeCompare(text(a.name)));
  else filtered = sortRows(filtered, 'created_at', 'desc');

  const page = Math.max(1, number(params.get('page') ?? 1, 1));
  const limit = Math.min(50, Math.max(1, number(params.get('limit') ?? 12, 12)));
  const start = (page - 1) * limit;
  const products = filtered.slice(start, start + limit)
    .map(({ calculated_price_data, purity, ...product }) => product);
  const total = filtered.length;
  return {
    success: true,
    products,
    data: products,
    count: total,
    total,
    page,
    limit,
    total_pages: Math.ceil(total / limit),
  };
}

export async function getPublicProduct(slug: string) {
  const [productRows, categoryRows, rateRows, settings] = await Promise.all([
    rows('products'),
    rows('categories'),
    rows('rates'),
    settingsRecord(),
  ]);
  const categories = catalogCategories(categoryRows);
  const curatedId = getCuratedProductIdBySlug(slug);
  const raw = productRows.find((product) =>
    flag(product.is_available) && (curatedId ? number(product.id) === curatedId : product.slug === slug));
  if (!raw) return { success: false, product: null };
  const product = presentCatalogProduct({
    ...publicRecord(raw),
    id: number(raw.id),
    name: text(raw.name),
    slug: text(raw.slug),
    image_url: text(raw.image_url),
    category_id: raw.category_id === null ? null : number(raw.category_id),
    purity: text(raw.purity),
  }, categories);
  const priceData = priceFor(product, rateRows, number(settings.gst_percent, 3));
  const images = sortRows((await rows('product_images')).filter((image) =>
    number(image.product_id) === number(raw.id)), 'display_order').map(publicRecord);
  const result = {
    ...product,
    images,
    ...(product.details_pending_confirmation
      ? { price_data: null, final_price: null, price_formatted: '' }
      : { price_data: priceData, final_price: priceData.final_price, price_formatted: formatPrice(priceData.final_price) }),
  };
  const { purity, ...publicResult } = result;
  const categorySlug = getCuratedProductCategorySlug(number(raw.id)) ?? text(publicResult.category_slug);
  const related = sortRows(
    productRows.filter((item) => flag(item.is_available) && number(item.id) !== number(raw.id)),
    'created_at',
    'desc',
  )
    .map((item) => {
      const presented = presentCatalogProduct({
        ...publicRecord(item),
        id: number(item.id),
        name: text(item.name),
        slug: text(item.slug),
        image_url: text(item.image_url),
        category_id: item.category_id === null ? null : number(item.category_id),
        purity: text(item.purity),
      }, categories);
      const relatedPrice = priceFor(presented, rateRows, number(settings.gst_percent, 3));
      const relatedProduct = presented.details_pending_confirmation
        ? { ...presented, price_data: null, final_price: null, price_formatted: '' }
        : { ...presented, price_data: relatedPrice, final_price: relatedPrice.final_price, price_formatted: formatPrice(relatedPrice.final_price) };
      const { purity, ...publicRelatedProduct } = relatedProduct;
      return publicRelatedProduct;
    })
    .filter((item) => text(item.category_slug) === categorySlug)
    .slice(0, 4);
  return { success: true, product: result, related };
}

export async function calculateRate(params: URLSearchParams) {
  const weight = number(params.get('weight') ?? 1, 1);
  const purity = text(params.get('purity'), '22K');
  const makingPercent = number(params.get('making_percent') ?? 12, 12);
  const [rateRows, settings] = await Promise.all([rows('rates'), settingsRecord()]);
  const escapedPurity = purity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rate = rateRows.find((item) => new RegExp(escapedPurity, 'i').test(text(item.purity)));
  const ratePerGram = rate ? number(rate.rate_per_gram) : 6860;
  const goldValue = weight * ratePerGram;
  const makingCharges = goldValue * makingPercent / 100;
  const subtotal = goldValue + makingCharges;
  const gstPercent = number(settings.gst_percent, 3);
  const gstAmount = subtotal * gstPercent / 100;
  const totalEstimated = Math.round(subtotal + gstAmount);
  return {
    success: true,
    weight,
    purity,
    rate_per_gram: ratePerGram,
    rate_per_gram_formatted: formatPrice(ratePerGram),
    gold_value: goldValue,
    gold_value_formatted: formatPrice(goldValue),
    making_charges: makingCharges,
    making_charges_formatted: formatPrice(makingCharges),
    making_percent: makingPercent,
    gst_percent: gstPercent,
    gst_amount: gstAmount,
    gst_amount_formatted: formatPrice(gstAmount),
    total_estimated: totalEstimated,
    total_estimated_formatted: formatPrice(totalEstimated),
  };
}

export async function createInquiry(input: JsonRecord) {
  const customerName = text(input.name);
  const customerPhone = text(input.phone);
  if (!customerName || !customerPhone) {
    throw new ApiError('Name and phone number are required.', 400);
  }
  const id = (await allocateIds('inquiries', 1))[0];
  const createdAt = now();
  const inquiry = {
    _id: id,
    id,
    customer_name: customerName,
    customer_phone: customerPhone,
    customer_email: text(input.email),
    type: text(input.type, 'general'),
    product_id: number(input.product_id) || null,
    product_name: text(input.product_name),
    preferred_date: text(input.date),
    preferred_time: text(input.time),
    message: text(input.message),
    status: 'new',
    created_at: createdAt,
  };
  await getFirebaseFirestore().collection('inquiries').doc(String(id)).set(inquiry);
  return { success: true, message: 'Your request has been sent. Our team will be in touch soon.' };
}

export async function getAdminDashboard() {
  const [products, categories, inquiries, rates] = await Promise.all([
    rows('products'),
    rows('categories'),
    rows('inquiries'),
    rows('rates'),
  ]);
  const visibleProducts = products.filter((item) => flag(item.is_available));
  const sortedInquiries = sortRows(inquiries, 'created_at', 'desc');
  const sortedProducts = sortRows(products, 'created_at', 'desc');
  const categoryById = new Map(categories.map((item) => [number(item.id), text(item.name)]));
  const gold22 = rates.find((item) => text(item.purity).includes('22K'));
  return {
    success: true,
    metrics: {
      total_products: visibleProducts.length,
      featured_products: visibleProducts.filter((item) => flag(item.is_featured)).length,
      active_categories: categories.filter((item) => flag(item.is_active)).length,
      pending_inquiries: inquiries.filter((item) => item.status === 'new').length,
      rate_22k: number(gold22?.rate_per_gram, 6860),
    },
    rates: sortRows(rates, 'display_order').map(publicRecord),
    recent_inquiries: sortedInquiries.slice(0, 5).map(publicRecord),
    recent_products: sortedProducts.slice(0, 5).map((item) => ({
      ...publicRecord(item),
      category_name: item.category_id == null ? null : categoryById.get(number(item.category_id)) ?? null,
    })),
  };
}

export async function updateQuickRates(input: JsonRecord) {
  const allRates = await rows('rates');
  const db = getFirebaseFirestore();
  for (const [field, purity] of [['rate_24k', '24K'], ['rate_22k', '22K'], ['rate_silver925', '925']]) {
    const value = number(input[field]);
    if (value <= 0) continue;
    const matching = allRates.filter((rate) => text(rate.purity).toLowerCase().includes(purity.toLowerCase()));
    await Promise.all(matching.map((rate) =>
      db.collection('rates').doc(String(number(rate.id))).update({ rate_per_gram: value, updated_at: now() })));
  }
  return { success: true, message: 'Bullion rates updated.' };
}

export async function listAdminProducts(search = '', category = 'all') {
  const [productRows, categoryRows, rateRows, settings] = await Promise.all([
    rows('products'), rows('categories'), rows('rates'), settingsRecord(),
  ]);
  const categoryById = new Map(categoryRows.map((item) => [number(item.id), text(item.name)]));
  const query = search.trim().toLowerCase();
  const filtered = productRows.filter((product) => {
    const matchesText = !query || [product.name, product.description]
      .some((value) => text(value).toLowerCase().includes(query));
    const matchesCategory = category === 'all' || number(product.category_id, -1) === number(category, -2);
    return matchesText && matchesCategory;
  });
  return {
    success: true,
    products: sortRows(filtered, 'created_at', 'desc').map((raw) => {
      const product = publicRecord(raw);
      const priceData = priceFor(product, rateRows, number(settings.gst_percent, 3));
      return {
        ...product,
        category_name: raw.category_id == null ? null : categoryById.get(number(raw.category_id)) ?? null,
        final_price: priceData.final_price,
        price_formatted: formatPrice(priceData.final_price),
      };
    }),
  };
}

export async function getAdminProduct(id: number) {
  const product = await documentById('products', id);
  if (!product) throw new ApiError('Product not found.', 404);
  const images = sortRows((await rows('product_images')).filter((image) => number(image.product_id) === id), 'display_order');
  return { success: true, product: { ...publicRecord(product), images: images.map(publicRecord) } };
}

const adminImageDataPrefix = 'data:image/jpeg;base64,';
const maximumAdminImageSize = 600 * 1024;

function adminImageData(input: FormData, required: boolean) {
  const value = input.get('image_data');
  if (value === null) {
    if (required) throw new ApiError('Choose an image file.', 400);
    return null;
  }
  if (typeof value !== 'string' || !value.startsWith(adminImageDataPrefix)) {
    throw new ApiError('Images must be compressed as JPEG.', 400);
  }
  const encoded = value.slice(adminImageDataPrefix.length);
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new ApiError('The image data is invalid.', 400);
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length === 0 || bytes.length > maximumAdminImageSize || bytes.toString('base64') !== encoded) {
    throw new ApiError('Choose an image compressed to 600 KB or less.', 400);
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new ApiError('The uploaded image is not a valid JPEG.', 400);
  }
  return value;
}

export async function createProduct(input: FormData) {
  const name = text(input.get('name'));
  if (!name) throw new ApiError('Product name is required.', 400);
  const categoryId = number(input.get('category_id'));
  if (!categoryId) throw new ApiError('Select a category.', 400);
  const slug = await uniqueSlug('products', slugify(name));
  const imageUrl = adminImageData(input, true) ?? '';
  const urls = [imageUrl].filter(Boolean);
  const [id] = await allocateIds('products', 1);
  const imageIds = await allocateIds('product_images', urls.length);
  const createdAt = now();
  const product = {
    _id: id, id, name, slug, category_id: categoryId,
    subcategory: '', description: text(input.get('description')),
    purity: text(input.get('purity'), '22K (91.6% Hallmark Gold)'),
    metal_type: text(input.get('metal_type'), 'Gold'),
    weight_grams: number(input.get('weight_grams')),
    stone_details: '',
    making_charges_percent: number(input.get('making_charges_percent'), 12),
    flat_making_charge: 0,
    fixed_price: 0,
    is_fixed_price: 0,
    image_url: imageUrl,
    is_featured: flag(input.get('is_featured')),
    is_new: flag(input.get('is_new') ?? 1),
    is_available: flag(input.get('is_available') ?? 1),
    created_at: createdAt,
    updated_at: createdAt,
  };
  const db = getFirebaseFirestore();
  const batch = db.batch();
  batch.set(db.collection('products').doc(String(id)), product);
  urls.forEach((url, index) => {
    batch.set(db.collection('product_images').doc(String(imageIds[index])), {
      _id: imageIds[index], id: imageIds[index], product_id: id,
      image_url: url, display_order: index + 1, created_at: createdAt,
    });
  });
  await batch.commit();
  return { success: true, product_id: id, slug };
}

export async function updateProduct(id: number, input: FormData) {
  const ref = getFirebaseFirestore().collection('products').doc(String(id));
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new ApiError('Product not found.', 404);
  const name = text(input.get('name'));
  if (!name) throw new ApiError('Product name is required.', 400);
  const imageData = adminImageData(input, false);
  const existing = snapshot.data() as JsonRecord;
  const update = {
    name,
    category_id: number(input.get('category_id')),
    subcategory: text(existing.subcategory),
    description: text(input.get('description')),
    purity: text(input.get('purity')),
    metal_type: text(input.get('metal_type')),
    weight_grams: number(input.get('weight_grams')),
    stone_details: text(existing.stone_details),
    making_charges_percent: number(input.get('making_charges_percent')),
    flat_making_charge: number(existing.flat_making_charge),
    fixed_price: number(existing.fixed_price),
    is_fixed_price: number(existing.is_fixed_price),
    image_url: imageData ?? text(existing.image_url),
    is_featured: flag(input.get('is_featured')),
    is_new: flag(input.get('is_new')),
    is_available: flag(input.get('is_available')),
    updated_at: now(),
  };
  await ref.update(update);
  {
    const existingImages = (await rows('product_images')).filter((image) => number(image.product_id) === id);
    const primaryUrl = imageData ?? text(existing.image_url);
    const urls = [primaryUrl].filter(Boolean);
    const imageIds = await allocateIds('product_images', urls.length);
    const db = getFirebaseFirestore();
    const batch = db.batch();
    existingImages.forEach((image) => batch.delete(db.collection('product_images').doc(String(number(image.id)))));
    urls.forEach((url, index) => batch.set(db.collection('product_images').doc(String(imageIds[index])), {
      _id: imageIds[index], id: imageIds[index], product_id: id,
      image_url: url, display_order: index + 1, created_at: now(),
    }));
    await batch.commit();
  }
  return { success: true };
}

export async function updateProductFlags(id: number, input: JsonRecord) {
  const ref = getFirebaseFirestore().collection('products').doc(String(id));
  if (!(await ref.get()).exists) throw new ApiError('Product not found.', 404);
  const update: JsonRecord = {};
  for (const key of ['is_featured', 'is_available', 'is_new']) {
    if (key in input) update[key] = flag(input[key]);
  }
  if (Object.keys(update).length) await ref.update(update);
  return { success: true };
}

export async function deleteProduct(id: number) {
  const db = getFirebaseFirestore();
  const ref = db.collection('products').doc(String(id));
  if (!(await ref.get()).exists) throw new ApiError('Product not found.', 404);
  const images = (await rows('product_images')).filter((image) => number(image.product_id) === id);
  const batch = db.batch();
  batch.delete(ref);
  images.forEach((image) => batch.delete(db.collection('product_images').doc(String(number(image.id)))));
  await batch.commit();
  return { success: true };
}

export async function listAdminCategories() {
  const [categoryRows, productRows] = await Promise.all([rows('categories'), rows('products')]);
  const counts = new Map<number, number>();
  productRows.forEach((product) => {
    if (product.category_id != null) {
      const id = number(product.category_id);
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  });
  return {
    success: true,
    categories: sortRows(categoryRows, 'display_order').map((category) => ({
      ...publicRecord(category), product_count: counts.get(number(category.id)) ?? 0,
    })),
  };
}

export async function createCategory(input: FormData) {
  const name = text(input.get('name'));
  if (!name) throw new ApiError('Category name is required.', 400);
  const slug = await uniqueSlug('categories', slugify(text(input.get('slug')) || name));
  const imageData = adminImageData(input, true) ?? '';
  const [id] = await allocateIds('categories', 1);
  await getFirebaseFirestore().collection('categories').doc(String(id)).set({
    _id: id, id, name, slug, description: text(input.get('description')), image_url: imageData,
    display_order: number(input.get('display_order')), is_active: flag(input.get('is_active') ?? 1), created_at: now(),
  });
  return { success: true, category_id: id };
}

export async function updateCategory(id: number, input: FormData) {
  const ref = getFirebaseFirestore().collection('categories').doc(String(id));
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new ApiError('Category not found.', 404);
  const name = text(input.get('name'));
  const slug = slugify(text(input.get('slug')) || name);
  if ((await rows('categories')).some((item) => item.slug === slug && number(item.id) !== id)) {
    throw new ApiError('A category with this slug already exists.', 409);
  }
  const existing = snapshot.data() as JsonRecord;
  const imageData = adminImageData(input, false);
  await ref.update({
    name, slug, description: text(input.get('description')), image_url: imageData ?? text(existing.image_url),
    display_order: number(input.get('display_order')), is_active: flag(input.get('is_active')),
  });
  return { success: true };
}

export async function deleteCategory(id: number) {
  if ((await rows('products')).some((product) => number(product.category_id) === id)) {
    throw new ApiError('Cannot delete a category that contains products.', 409);
  }
  const ref = getFirebaseFirestore().collection('categories').doc(String(id));
  if (!(await ref.get()).exists) throw new ApiError('Category not found.', 404);
  await ref.delete();
  return { success: true };
}

export async function listAdminServices() {
  return { success: true, services: sortRows(await rows('services'), 'display_order').map(publicRecord) };
}

const serviceImageDataPrefix = 'data:image/jpeg;base64,';
const maximumServiceImageSize = 600 * 1024;

function serviceFormFields(input: FormData) {
  const title = text(input.get('title'));
  const displayOrder = number(input.get('display_order'), -1);
  const activeValue = text(input.get('is_active'), '1');
  if (!title) throw new ApiError('Service title is required.', 400);
  if (!Number.isInteger(displayOrder) || displayOrder < 0) {
    throw new ApiError('Display order must be a non-negative whole number.', 400);
  }
  if (!['0', '1'].includes(activeValue)) throw new ApiError('Service status is invalid.', 400);
  return {
    title,
    slug: '',
    shortDescription: text(input.get('short_description')),
    fullDescription: text(input.get('full_description')),
    displayOrder,
    isActive: Number(activeValue),
  };
}

function serviceImageData(input: FormData, required: boolean) {
  const value = input.get('image_data');
  if (value === null) {
    if (required) throw new ApiError('Choose an image file.', 400);
    return null;
  }
  if (typeof value !== 'string' || !value.startsWith(serviceImageDataPrefix)) {
    throw new ApiError('Service images must be compressed as JPEG.', 400);
  }
  const encoded = value.slice(serviceImageDataPrefix.length);
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new ApiError('The service image data is invalid.', 400);
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length === 0 || bytes.length > maximumServiceImageSize || bytes.toString('base64') !== encoded) {
    throw new ApiError('Choose an image compressed to 600 KB or less.', 400);
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new ApiError('The uploaded image is not a valid JPEG.', 400);
  }
  return value;
}

export async function createService(input: FormData) {
  const fields = serviceFormFields(input);
  const title = fields.title;
  if (!title) throw new ApiError('Service title is required.', 400);
  const slug = await uniqueSlug('services', slugify(title));
  const imageData = serviceImageData(input, true);
  const [id] = await allocateIds('services', 1);
  await getFirebaseFirestore().collection('services').doc(String(id)).set({
    _id: id, id, title, slug, short_description: fields.shortDescription,
    full_description: fields.fullDescription,
    image_url: imageData, display_order: fields.displayOrder,
    is_active: fields.isActive,
  });
  return { success: true, service_id: id };
}

export async function updateService(id: number, input: FormData) {
  const ref = getFirebaseFirestore().collection('services').doc(String(id));
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new ApiError('Service not found.', 404);
  const fields = serviceFormFields(input);
  const slug = await uniqueSlug('services', slugify(fields.title), id);
  if ((await rows('services')).some((item) => item.slug === slug && number(item.id) !== id)) {
    throw new ApiError('A service with this slug already exists.', 409);
  }
  const imageData = serviceImageData(input, false);
  const update: JsonRecord = {
    title: fields.title,
    slug,
    short_description: fields.shortDescription,
    full_description: fields.fullDescription,
    display_order: fields.displayOrder,
    is_active: fields.isActive,
  };
  if (imageData) update.image_url = imageData;
  await ref.update(update);
  return { success: true };
}

export async function deleteService(id: number) {
  const ref = getFirebaseFirestore().collection('services').doc(String(id));
  if (!(await ref.get()).exists) throw new ApiError('Service not found.', 404);
  await ref.delete();
  return { success: true };
}

export async function listAdminRates() {
  const rates = sortRows(await rows('rates'), 'display_order').map((rate) => {
    const result = publicRecord(rate);
    delete result.rate_change;
    delete result.change_direction;
    return result;
  });
  return { success: true, rates };
}

function validateRate(metalValue: unknown, purityValue: unknown, amountValue: unknown) {
  const metalInput = text(metalValue).toLowerCase();
  const purity = text(purityValue);
  const amount = number(amountValue, -1);
  if (!['gold', 'silver'].includes(metalInput) || !purity || purity.length > 60) {
    throw new ApiError('Select a metal and enter a purity label.', 400);
  }
  if (amount <= 0) throw new ApiError('Rate must be greater than zero.', 400);
  return { metal: metalInput === 'gold' ? 'Gold' : 'Silver', purity, amount };
}

export async function createRate(input: JsonRecord) {
  const value = validateRate(input.metal, input.purity, input.rate_per_gram);
  const existing = await rows('rates');
  if (existing.some((rate) => text(rate.metal).toLowerCase() === value.metal.toLowerCase()
    && text(rate.purity).toLowerCase() === value.purity.toLowerCase())) {
    throw new ApiError('A rate already exists for this metal and purity.', 409);
  }
  const [id] = await allocateIds('rates', 1);
  await getFirebaseFirestore().collection('rates').doc(String(id)).set({
    _id: id, id, metal: value.metal, purity: value.purity, rate_per_gram: value.amount,
    rate_change: 0, change_direction: 'up',
    display_order: Math.max(0, ...existing.map((rate) => number(rate.display_order))) + 1,
    updated_at: now(),
  });
  return { success: true, rate_id: id };
}

export async function updateRates(input: JsonRecord) {
  if (!Array.isArray(input.rates)) throw new ApiError('Rates must be provided as a list.', 400);
  const existing = await rows('rates');
  const updates = input.rates.map((item) => {
    if (!item || typeof item !== 'object') throw new ApiError('Rate details are invalid.', 400);
    const rate = item as JsonRecord;
    const id = number(rate.id);
    if (!id) throw new ApiError('Each rate requires an id.', 400);
    const value = validateRate(rate.metal, rate.purity, rate.rate_per_gram);
    if (existing.some((other) => number(other.id) !== id
      && text(other.metal).toLowerCase() === value.metal.toLowerCase()
      && text(other.purity).toLowerCase() === value.purity.toLowerCase())) {
      throw new ApiError('A rate already exists for this metal and purity.', 409);
    }
    return { id, ...value };
  });
  const db = getFirebaseFirestore();
  for (const rate of updates) {
    const ref = db.collection('rates').doc(String(rate.id));
    if (!(await ref.get()).exists) throw new ApiError(`Rate ${rate.id} not found.`, 404);
    await ref.update({
      metal: rate.metal, purity: rate.purity, rate_per_gram: rate.amount, updated_at: now(),
    });
  }
  return { success: true };
}

export async function deleteRate(id: number) {
  const ref = getFirebaseFirestore().collection('rates').doc(String(id));
  if (!(await ref.get()).exists) throw new ApiError('Rate not found.', 404);
  await ref.delete();
  return { success: true };
}

export async function listInquiries(status = 'all') {
  if (!['all', 'new', 'contacted', 'completed'].includes(status)) {
    throw new ApiError('Invalid inquiry status filter.', 400);
  }
  const filtered = (await rows('inquiries')).filter((item) => status === 'all' || item.status === status);
  return { success: true, inquiries: sortRows(filtered, 'created_at', 'desc').map(publicRecord) };
}

export async function updateInquiryStatus(id: number, status: string) {
  if (!['new', 'contacted', 'completed'].includes(status)) {
    throw new ApiError('Status must be new, contacted, or completed.', 400);
  }
  const ref = getFirebaseFirestore().collection('inquiries').doc(String(id));
  if (!(await ref.get()).exists) throw new ApiError('Inquiry not found.', 404);
  await ref.update({ status });
  return { success: true };
}

export async function deleteInquiry(id: number) {
  const ref = getFirebaseFirestore().collection('inquiries').doc(String(id));
  if (!(await ref.get()).exists) throw new ApiError('Inquiry not found.', 404);
  await ref.delete();
  return { success: true };
}

export async function getAdminSettings() {
  return { success: true, settings: await settingsRecord() };
}

export async function saveSettings(input: JsonRecord) {
  const allowed = [
    'brand_name', 'brand_tagline', 'brand_phone', 'brand_whatsapp', 'brand_email',
    'brand_instagram', 'brand_address', 'opening_hours', 'gst_percent',
    'announcement_bar', 'hero_headline', 'hero_subheadline',
  ];
  const settingRows = await rows('settings');
  const db = getFirebaseFirestore();
  for (const key of allowed) {
    if (!(key in input)) continue;
    const value = text(input[key]);
    if (key === 'gst_percent' && (number(value, -1) < 0 || number(value, -1) > 100)) {
      throw new ApiError('GST percent must be between 0 and 100.', 400);
    }
    const existing = settingRows.find((setting) => setting.setting_key === key);
    if (existing) {
      await db.collection('settings').doc(String(number(existing.id))).update({ setting_value: value });
    } else {
      const [id] = await allocateIds('settings', 1);
      await db.collection('settings').doc(String(id)).set({
        _id: id, id, setting_key: key, setting_value: value,
      });
    }
  }
  return { success: true };
}

export interface AdminIdentity {
  id: number;
  name: string;
  username: string;
  role: string;
}

function adminIdentity(profile: JsonRecord): AdminIdentity {
  return {
    id: number(profile.id),
    name: text(profile.name),
    username: text(profile.username),
    role: text(profile.role),
  };
}

async function adminProfile(email: string) {
  const profiles = await rows('admins');
  return profiles.find((profile) => text(profile.email).toLowerCase() === email.toLowerCase()) ?? null;
}

export async function signInAdmin(username: string, password: string) {
  const { FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_API_KEY } = process.env;
  const apiKey = FIREBASE_API_KEY?.trim() || NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) throw new ApiError('Firebase Authentication API key is not configured.', 500);
  let email = text(username);
  if (!email.includes('@')) {
    const profile = (await rows('admins')).find((item) => text(item.username).toLowerCase() === email.toLowerCase());
    email = text(profile?.email);
  }
  if (!email || !password) throw new ApiError('Invalid username or password.', 401);

  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    switch (failure?.error?.message) {
      case 'EMAIL_NOT_FOUND':
      case 'INVALID_EMAIL':
      case 'INVALID_PASSWORD':
      case 'INVALID_LOGIN_CREDENTIALS':
      case 'USER_DISABLED':
        throw new ApiError('Invalid username or password.', 401);
      case 'OPERATION_NOT_ALLOWED':
      case 'PASSWORD_LOGIN_DISABLED':
        throw new ApiError('Enable Email/Password sign-in in Firebase Authentication.', 503);
      case 'TOO_MANY_ATTEMPTS_TRY_LATER':
        throw new ApiError('Too many sign-in attempts. Try again later.', 429);
    }
    if (response.status === 429) {
      throw new ApiError('Too many sign-in attempts. Try again later.', 429);
    }
    console.error('Firebase password sign-in request failed with status', response.status);
    throw new ApiError('Firebase Authentication is unavailable. Contact the site administrator.', 502);
  }
  const result = await response.json() as { idToken?: unknown; email?: unknown };
  const idToken = text(result.idToken);
  const authEmail = text(result.email, email);
  const profile = await adminProfile(authEmail);
  if (!idToken || !profile) throw new ApiError('This account is not authorized for admin access.', 403);
  const sessionCookie = await getFirebaseAuth().createSessionCookie(idToken, {
    expiresIn: 8 * 60 * 60 * 1000,
  });
  return { sessionCookie, admin: adminIdentity(profile) };
}

export async function verifyAdminSession(sessionCookie: string | undefined) {
  if (!sessionCookie) throw new ApiError('Authentication required.', 401);
  let decoded;
  try {
    decoded = await getFirebaseAuth().verifySessionCookie(sessionCookie, true);
  } catch {
    throw new ApiError('Authentication required.', 401);
  }
  const email = text(decoded.email);
  const profile = email ? await adminProfile(email) : null;
  if (!profile) throw new ApiError('Admin access is not authorized.', 403);
  return adminIdentity(profile);
}
