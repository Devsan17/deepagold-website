import { getFirebaseFirestore } from './firebase-admin';
import { ApiError, type JsonRecord } from './firestore-api';

const maximumImageSize = 600 * 1024;
const imageDataPrefix = 'data:image/jpeg;base64,';
const maximumImageDataLength = imageDataPrefix.length + Math.ceil(maximumImageSize / 3) * 4;

function text(value: unknown, fallback = '') {
  return String(value ?? fallback).trim();
}

function number(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function publicBanner(data: JsonRecord) {
  return {
    id: number(data.id),
    title: text(data.title),
    image_url: text(data.image_data),
    display_order: number(data.display_order),
    is_active: number(data.is_active),
  };
}

async function allocateBannerId() {
  const db = getFirebaseFirestore();
  return db.runTransaction(async (transaction) => {
    const counterRef = db.collection('counters').doc('banners');
    const counter = await transaction.get(counterRef);
    const id = number(counter.data()?.seq) + 1;
    transaction.set(counterRef, { seq: id }, { merge: true });
    return id;
  });
}

function bannerImageData(formData: FormData, required: boolean) {
  const value = formData.get('image_data');
  if (value === null && !required) return null;
  if (typeof value !== 'string' || value.length > maximumImageDataLength) {
    throw new ApiError('Choose an image compressed to 600 KB or less.', 400);
  }
  if (!value.startsWith(imageDataPrefix)) {
    throw new ApiError('Banner images must be compressed as JPEG.', 400);
  }
  const encoded = value.slice(imageDataPrefix.length);
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new ApiError('The banner image data is invalid.', 400);
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length === 0 || bytes.length > maximumImageSize || bytes.toString('base64') !== encoded) {
    throw new ApiError('Choose an image compressed to 600 KB or less.', 400);
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new ApiError('The uploaded image is not a valid JPEG.', 400);
  }
  return value;
}

function formFields(formData: FormData) {
  const title = text(formData.get('title'));
  const displayOrder = number(formData.get('display_order'), -1);
  const activeValue = text(formData.get('is_active'), '1');
  if (!title || title.length > 120) throw new ApiError('Enter a banner title (up to 120 characters).', 400);
  if (!Number.isInteger(displayOrder) || displayOrder < 0) {
    throw new ApiError('Display order must be a non-negative whole number.', 400);
  }
  if (!['0', '1'].includes(activeValue)) throw new ApiError('Banner status is invalid.', 400);
  return { title, displayOrder, isActive: Number(activeValue) };
}

async function bannerById(id: number) {
  const reference = getFirebaseFirestore().collection('banners').doc(String(id));
  const snapshot = await reference.get();
  if (!snapshot.exists) throw new ApiError('Banner not found.', 404);
  return { reference, data: snapshot.data() as JsonRecord };
}

export async function listPublicBanners() {
  const snapshot = await getFirebaseFirestore().collection('banners').get();
  const banners = snapshot.docs
    .map((document) => publicBanner(document.data() as JsonRecord))
    .filter((banner) => banner.is_active === 1 && banner.image_url.startsWith(imageDataPrefix))
    .sort((left, right) => left.display_order - right.display_order || left.id - right.id);
  return { success: true, banners };
}

export async function listAdminBanners() {
  const snapshot = await getFirebaseFirestore().collection('banners').get();
  const banners = snapshot.docs
    .map((document) => publicBanner(document.data() as JsonRecord))
    .sort((left, right) => left.display_order - right.display_order || left.id - right.id);
  return { success: true, banners };
}

export async function createBanner(formData: FormData) {
  const { title, displayOrder, isActive } = formFields(formData);
  const imageData = bannerImageData(formData, true);
  if (!imageData) throw new ApiError('Choose an image file.', 400);
  const id = await allocateBannerId();
  const createdAt = new Date().toISOString();
  await getFirebaseFirestore().collection('banners').doc(String(id)).set({
    id,
    title,
    image_data: imageData,
    display_order: displayOrder,
    is_active: isActive,
    created_at: createdAt,
    updated_at: createdAt,
  });
  return { success: true, banner_id: id };
}

export async function updateBanner(id: number, formData: FormData) {
  const { title, displayOrder, isActive } = formFields(formData);
  const { reference, data } = await bannerById(id);
  const imageData = bannerImageData(formData, !text(data.image_data));
  const update: JsonRecord = {
    title,
    display_order: displayOrder,
    is_active: isActive,
    updated_at: new Date().toISOString(),
  };
  if (imageData) update.image_data = imageData;
  await reference.update(update);
  return { success: true };
}

export async function deleteBanner(id: number) {
  const { reference } = await bannerById(id);
  await reference.delete();
  return { success: true };
}
