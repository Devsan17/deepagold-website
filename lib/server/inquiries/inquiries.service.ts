import { Document } from 'mongodb';
import { DatabaseService } from '../database/database.service';

interface InquiryDocument extends Document {
  id: number;
  type: string;
  product_id: number | null;
  product_name: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  preferred_date: string | null;
  preferred_time: string | null;
  message: string;
  status: string;
  created_at: string;
}

export class InquiriesService {
  constructor(private readonly database: DatabaseService) {}

  async create(input: {
    type?: string;
    name?: string;
    phone?: string;
    email?: string;
    date?: string;
    time?: string;
    message?: string;
    product_id?: number | string;
    product_name?: string;
  }) {
    const clean = (value: unknown) =>
      String(value ?? '').trim().replace(/[<>]/g, '');
    const productId =
      input.product_id === undefined ||
      input.product_id === null ||
      input.product_id === ''
        ? null
        : Number(input.product_id);
    const id = await this.database.nextId('inquiries');
    const inquiry: InquiryDocument = {
      _id: id,
      id,
      type: clean(input.type || 'general'),
      product_id: Number.isFinite(productId) ? productId : null,
      product_name: clean(input.product_name || '') || null,
      customer_name: clean(input.name),
      customer_email: clean(input.email),
      customer_phone: clean(input.phone),
      preferred_date: clean(input.date) || null,
      preferred_time: clean(input.time) || null,
      message: clean(input.message),
      status: 'new',
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
    await this.database.collection<InquiryDocument>('inquiries').insertOne(inquiry);

    return {
      success: true,
      message:
        'Thank you. Your request has been received, and the Deepa Gold team will contact you shortly.',
      inquiry_id: id,
    };
  }
}
