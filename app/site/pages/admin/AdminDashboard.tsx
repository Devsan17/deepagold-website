import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiRequest } from '../../api';

interface DashboardData {
  metrics: {
    total_products: number;
    featured_products: number;
    active_categories: number;
    pending_inquiries: number;
    rate_22k: number;
  };
  rates: Array<{ id: number; purity: string; rate_per_gram: number }>;
  recent_inquiries: Array<{ id: number; customer_name: string; customer_phone: string; type: string; status: string }>;
  recent_products: Array<{ id: number; name: string; category_name: string }>;
}

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    try {
      const result = await apiGet<DashboardData>('/api/admin/dashboard');
      setData(result);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load dashboard.');
    }
  }
  useEffect(() => { void load(); }, []);

  async function updateQuickRates(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest('/api/admin/dashboard/rates', 'PATCH', {
        rate_24k: Number(form.get('rate_24k')),
        rate_22k: Number(form.get('rate_22k')),
        rate_silver925: Number(form.get('rate_silver925')),
      });
      setMessage('Rates updated.');
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update rates.');
    }
  }

  if (!data && !error) return <p>Loading dashboard…</p>;
  return (
    <section className="admin-page">
      <div className="admin-page-heading"><div><span>Store overview</span><h1>Dashboard</h1></div><Link className="button primary" to="/admin/products">Manage inventory</Link></div>
      {error && <p className="error-message" role="alert">{error}</p>}
      {message && <p className="success-message" role="status">{message}</p>}
      {data && <>
        <div className="metric-grid">
          <Metric title="Live inventory" value={data.metrics.total_products} note={`${data.metrics.featured_products} featured`} />
          <Metric title="New inquiries" value={data.metrics.pending_inquiries} note="Awaiting response" />
          <Metric title="Active collections" value={data.metrics.active_categories} note="Categories" />
          <Metric title="22K gold rate" value={`₹${data.metrics.rate_22k.toLocaleString('en-IN')}`} note="Per gram" />
        </div>
        <div className="admin-two-column">
          <section className="admin-card">
            <h2>Quick daily rates update</h2>
            <form className="admin-form" onSubmit={updateQuickRates}>
              <label>24K per gram<input type="number" step="0.1" name="rate_24k" defaultValue={data.rates.find((item) => item.purity.includes('24K'))?.rate_per_gram ?? ''} required /></label>
              <label>22K per gram<input type="number" step="0.1" name="rate_22k" defaultValue={data.rates.find((item) => item.purity.includes('22K'))?.rate_per_gram ?? ''} required /></label>
              <label>925 silver per gram<input type="number" step="0.1" name="rate_silver925" defaultValue={data.rates.find((item) => item.purity.includes('925'))?.rate_per_gram ?? ''} required /></label>
              <button className="button primary">Save rates</button>
            </form>
          </section>
          <section className="admin-card"><h2>Recent inquiries</h2>
            {data.recent_inquiries.map((item) => <p className="admin-list-row" key={item.id}><strong>{item.customer_name}</strong><span>{item.type} · {item.status}</span></p>)}
            <Link to="/admin/inquiries">View all inquiries →</Link>
          </section>
        </div>
        <section className="admin-card"><h2>Recently added products</h2>
          {data.recent_products.map((item) => <p className="admin-list-row" key={item.id}><strong>{item.name}</strong><span>{item.category_name}</span></p>)}
        </section>
      </>}
    </section>
  );
}

function Metric({ title, value, note }: { title: string; value: string | number; note: string }) {
  return <article className="metric-card"><span>{title}</span><strong>{value}</strong><small>{note}</small></article>;
}
