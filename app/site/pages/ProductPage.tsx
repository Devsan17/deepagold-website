import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiGet, apiPost } from '../api';
import { jewelImage } from '../site-images';
import type { Product } from '../types';

export default function ProductPage() {
  const { slug } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [status, setStatus] = useState('');
  const [whatsapp, setWhatsapp] = useState('919611301920');
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    setNotFound(false);
    setError('');
    apiGet<{ success: boolean; product: Product | null; related: Product[] }>(
      `/api/products/${encodeURIComponent(slug)}`,
    )
      .then((result) => {
        setProduct(result.product);
        setRelated(result.related);
        setNotFound(!result.product);
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Product could not be loaded.'));
    apiGet<{ settings: { brand_whatsapp?: string } }>('/api/settings')
      .then((result) => {
        if (result.settings.brand_whatsapp) {
          setWhatsapp(result.settings.brand_whatsapp.replace(/\D/g, ''));
        }
      })
      .catch(() => undefined);
  }, [slug]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!product) return;
    setStatus('Sending...');
    try {
      const result = await apiPost<{ message: string }>('/api/inquiries', {
        ...form, type: 'product', product_id: product.id, product_name: product.name,
      });
      setStatus(result.message);
      setForm({ name: '', phone: '', email: '', message: '' });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not send inquiry.');
    }
  }

  if (error) return <section className="page status-message"><p role="alert">{error}</p><Link to="/catalog">Browse collections</Link></section>;
  if (notFound) return <section className="page status-message">This creation is no longer available. <Link to="/catalog">Browse collections</Link></section>;
  if (!product) return <p className="status-message">Loading product...</p>;

  const priceDetail = (key: string) => {
    const value = product.price_data?.[key];
    return typeof value === 'number' ? value : null;
  };
  const whatsappMessage = encodeURIComponent(
    product.details_pending_confirmation
      ? `Hello Deepa Gold, I would like to enquire about ${product.name}. Please share its current price and specifications.`
      : `Hello Deepa Gold, I would like to inquire about ${product.name} (${product.sku}) - ${product.price_formatted}.`,
  );
  return (
    <>
      <section className="page product-page">
        <div>
          <img className="product-detail-image" src={product.image_url || jewelImage(product.id)} alt={product.name} />
        </div>
        <div className="product-detail">
          <span className="category">{product.category_name || 'Jewellery'}</span>
          {!product.details_pending_confirmation && <span className="product-sku">SKU: {product.sku}</span>}
          <h1>{product.name}</h1>
          {!product.details_pending_confirmation && <p className="product-meta">{product.purity} · {Number(product.weight_grams).toFixed(2)}g</p>}
          <div className="detail-price-card">
            <span>{product.details_pending_confirmation ? 'Current price' : 'Price estimate'}</span>
            <strong className="product-price">{product.price_formatted}</strong>
            {!product.details_pending_confirmation && product.price_data?.is_estimated && (
              <p>
                Metal: {Number(product.weight_grams).toFixed(3)}g @ ₹{Number(priceDetail('metal_rate')).toLocaleString('en-IN')}/g
                {' · '}Making: {Number(priceDetail('making_percent')).toFixed(1)}%
                {' · '}GST: {Number(priceDetail('gst_percent')).toFixed(1)}%
              </p>
            )}
          </div>
          <p>{product.details_pending_confirmation
            ? 'Please contact Deepa Gold to confirm the current price and product specifications.'
            : 'Contact Deepa Gold for product details and current availability.'}</p>
          <div className="product-actions">
            <a className="button primary" href={`https://wa.me/${whatsapp}?text=${whatsappMessage}`} target="_blank" rel="noreferrer">Inquire via WhatsApp</a>
            <Link className="button secondary" to="/contact">Contact the Showroom</Link>
          </div>
          <div className="specifications">
            <h2>Product Details</h2>
            {product.details_pending_confirmation ? (
              <p>Product specifications are available on enquiry.</p>
            ) : <dl>
              <dt>Metal type</dt><dd>{product.metal_type}</dd>
              <dt>Purity standard</dt><dd>{product.purity}</dd>
              <dt>Gross weight</dt><dd>{Number(product.weight_grams).toFixed(3)} grams</dd>
            </dl>}
          </div>
          <form className="inquiry-form" onSubmit={submit}>
            <h2>Enquire about this product</h2>
            <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input required type="tel" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <textarea placeholder="Message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            <button className="button primary" type="submit">Send Inquiry</button>
            {status && <p role="status">{status}</p>}
          </form>
        </div>
      </section>
      {related.length > 0 && (
        <section className="featured">
          <div className="section-heading"><span>More from Deepa Gold</span><h2>Related Products</h2></div>
          <div className="product-grid">
            {related.map((item) => (
              <article className="product-card" key={item.id}>
                <Link to={`/products/${item.slug}`}>
                <img src={item.image_url || jewelImage(item.id)} alt={item.name} />
                  <div className="product-card-body"><h2>{item.name}</h2><strong>{item.price_formatted}</strong></div>
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
