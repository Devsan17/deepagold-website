import { Document } from 'mongodb';
import { DatabaseService } from '../database/database.service';
import { formatPrice } from '../common/pricing';

interface RateRow extends Document {
  id: number;
  metal: string;
  purity: string;
  rate_per_gram: number;
  display_order: number;
  updated_at: string;
}

export class RatesService {
  constructor(private readonly database: DatabaseService) {}

  async getAll() {
    const rates = await this.database
      .collection<RateRow>('rates')
      .find({}, { projection: { _id: 0, rate_change: 0, change_direction: 0 } })
      .sort({ display_order: 1, id: 1 })
      .toArray();
    return {
      success: true,
      updated_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      rates: rates.map((rate) => ({
        ...rate,
        rate_per_gram_formatted: formatPrice(Number(rate.rate_per_gram)),
      })),
    };
  }

  async calculate(weight: number, purity: string, makingPercent: number) {
    const rateRow = await this.database
      .collection<RateRow>('rates')
      .findOne(
        { purity: new RegExp(purity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
        { projection: { _id: 0 } },
      );
    const ratePerGram = rateRow ? Number(rateRow.rate_per_gram) : 6860;
    const goldValue = weight * ratePerGram;
    const makingCharges = (goldValue * makingPercent) / 100;
    const subtotal = goldValue + makingCharges;
    const gstRow = await this.database
      .collection('settings')
      .findOne({ setting_key: 'gst_percent' }, { projection: { _id: 0 } });
    const gstPercent = gstRow ? Number(gstRow.setting_value) : 3;
    const gstAmount = (subtotal * gstPercent) / 100;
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
}
