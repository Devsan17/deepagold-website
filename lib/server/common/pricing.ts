export function formatPrice(amount: number) {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export interface ProductPriceInput {
  is_fixed_price: number | boolean;
  fixed_price: number | string;
  weight_grams: number | string;
  purity: string;
  metal_type: string;
  making_charges_percent: number | string;
  flat_making_charge: number | string;
}

function getPurityLevel(purity: string, metalType: string) {
  const pattern = metalType.toLowerCase() === 'gold'
    ? /(\d{1,2})\s*k\b/i
    : metalType.toLowerCase() === 'silver'
      ? /\b(925|999)\b/i
      : null;
  const match = pattern ? purity.match(pattern) : null;
  return match?.[0].replace(/\s/g, '').toLowerCase() ?? null;
}

export function calculateProductPrice(
  product: ProductPriceInput,
  rates: Array<{ purity: string; rate_per_gram: number }>,
  gstPercent: number,
) {
  if (Number(product.is_fixed_price) && Number(product.fixed_price) > 0) {
    const base = Number(product.fixed_price);
    const gstAmount = (base * gstPercent) / 100;
    return {
      metal_rate: 0,
      metal_value: base,
      making_charges: 0,
      subtotal: base,
      gst_percent: gstPercent,
      gst_amount: gstAmount,
      final_price: Math.round(base + gstAmount),
      is_estimated: false,
    };
  }

  const weight = Number(product.weight_grams ?? 0);
  const purity = String(product.purity ?? '').trim().toLowerCase();
  const purityLevel = getPurityLevel(purity, product.metal_type);
  const matchingRate = purity
    ? rates.find((rate) => {
        const ratePurity = String(rate.purity).toLowerCase();
        return ratePurity.includes(purity)
          || Boolean(purityLevel && getPurityLevel(ratePurity, product.metal_type) === purityLevel);
      })
    : undefined;
  const metalRate = matchingRate
    ? Number(matchingRate.rate_per_gram)
    : product.metal_type === 'Silver'
      ? 85
      : 6860;
  const metalValue = weight * metalRate;
  const makingPercent = Number(product.making_charges_percent ?? 12);
  const flatMaking = Number(product.flat_making_charge ?? 0);
  const makingAmount = (metalValue * makingPercent) / 100 + flatMaking;
  const subtotal = metalValue + makingAmount;
  const gstAmount = (subtotal * gstPercent) / 100;

  return {
    metal_rate: metalRate,
    metal_value: metalValue,
    making_charges: makingAmount,
    making_percent: makingPercent,
    subtotal,
    gst_percent: gstPercent,
    gst_amount: gstAmount,
    final_price: Math.round(subtotal + gstAmount),
    is_estimated: true,
  };
}
