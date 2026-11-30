export const jewelImages = [
  'IMG_2024.JPG.jpeg',
  'IMG_2029.JPG.jpeg',
  'IMG_2032.JPG.jpeg',
  'IMG_2036.JPG.jpeg',
  'IMG_2040.JPG.jpeg',
  'IMG_2051.JPG.jpeg',
  'IMG_2054.JPG.jpeg',
  'IMG_2059.JPG.jpeg',
  'IMG_2060.JPG.jpeg',
  'IMG_2063.JPG.jpeg',
  'IMG_2076.JPG.jpeg',
  'IMG_2081.JPG.jpeg',
].map((image) => `/assets/jewels/${image}`);

export const shopImages = [
  'IMG_2087.jpg',
  'IMG_2088.jpg',
  'IMG_2092.jpg',
  'IMG_2093.jpg',
  'IMG_2095.jpg',
  'IMG_2097.jpg',
  'IMG_2104.jpg',
].map((image) => `/assets/shop/${image}`);

function imageAt(images: string[], index: number) {
  return images[Math.abs(Math.trunc(index)) % images.length];
}

export function jewelImage(index: number) {
  return imageAt(jewelImages, index);
}

export function shopImage(index: number) {
  return imageAt(shopImages, index);
}
