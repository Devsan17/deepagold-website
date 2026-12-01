import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiRequest } from '../../api';
import { jewelImage, shopImage } from '../../site-images';

type Row = Record<string, unknown> & { id?: number };
type Section = 'products' | 'categories' | 'services' | 'banners' | 'rates' | 'inquiries' | 'settings';

const titles: Record<Section, string> = {
  products: 'Jewellery inventory',
  categories: 'Collections & categories',
  services: 'Store services',
  banners: 'Homepage banners',
  rates: 'Daily bullion rates',
  inquiries: 'Customer inquiries',
  settings: 'Store settings',
};
export default function AdminManagementPage({ section }: { section: string }) {
  if (section === 'products') return <ProductsManager />;
  if (section === 'categories') return <CategoriesManager />;
  if (section === 'services') return <ServicesManager />;
  if (section === 'banners') return <BannersManager />;
  if (section === 'rates') return <RatesManager />;
  if (section === 'inquiries') return <InquiriesManager />;
  if (section === 'settings') return <SettingsManager />;
  return <p>Unknown admin section.</p>;
}

function PageFrame({
  section,
  children,
}: {
  section: Section;
  children: React.ReactNode;
}) {
  return (
    <section className="admin-page">
      <div className="admin-page-heading"><div><span>Management console</span><h1>{titles[section]}</h1></div><Link to="/admin/dashboard">← Overview</Link></div>
      {children}
    </section>
  );
}

function useAdminList<T>(path: string, key: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  async function reload() {
    setLoading(true);
    try {
      const result = await apiGet<Record<string, T[]>>(path);
      setRows(result[key] ?? []);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load data.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void reload(); }, [path, key]);
  return { rows, setRows, error, setError, message, setMessage, loading, reload };
}

function ProductsManager() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [items, setItems] = useState<Row[]>([]);
  const [categories, setCategories] = useState<Row[]>([]);
  const [form, setForm] = useState<Row | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    try {
      const [products, categoryData] = await Promise.all([
        apiGet<{ products: Row[] }>(`/api/admin/products?q=${encodeURIComponent(search)}&category=${category}`),
        apiGet<{ categories: Row[] }>('/api/admin/categories'),
      ]);
      setItems(products.products);
      setCategories(categoryData.categories);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load products.');
    }
  }
  useEffect(() => { void load(); }, [search, category]);

  function startCreate() {
    setForm({
      name: '', sku: '', category_id: categories[0]?.id ?? '',
      subcategory: '', description: '', purity: '22K (91.6% Hallmark Gold)',
      metal_type: 'Gold', weight_grams: 0, stone_details: '',
      making_charges_percent: 12, flat_making_charge: 0, fixed_price: 0,
      is_fixed_price: 0, image_url: '', gallery_urls: '', is_featured: 0,
      is_new: 1, is_available: 1,
    });
  }
  async function edit(id: number) {
    try {
      const result = await apiGet<{ product: Row & { images?: Array<{ image_url: string }> } }>(`/api/admin/products/${id}`);
      setForm({
        ...result.product,
        gallery_urls: result.product.images?.slice(1).map((image) => image.image_url).filter(Boolean).join('\n') ?? '',
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open product.');
    }
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    const body = {
      ...form,
      category_id: Number(form.category_id),
      gallery_urls: String(form.gallery_urls ?? '').split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
    };
    try {
      if (form.id) await apiRequest(`/api/admin/products/${form.id}`, 'PATCH', body);
      else await apiRequest('/api/admin/products', 'POST', body);
      setForm(null);
      setMessage('Product saved.');
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save product.');
    }
  }
  async function toggle(id: number, field: string, value: unknown) {
    try {
      await apiRequest(`/api/admin/products/${id}/flags`, 'PATCH', { [field]: Number(!value) });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update product.');
    }
  }
  async function remove(id: number) {
    if (!window.confirm('Delete this product and its gallery images?')) return;
    try {
      await apiRequest(`/api/admin/products/${id}`, 'DELETE');
      setMessage('Product deleted.');
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete product.');
    }
  }

  return (
    <PageFrame section="products">
      <div className="admin-toolbar">
        <input placeholder="Search name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {categories.map((item) => <option key={item.id} value={item.id}>{String(item.name)}</option>)}
        </select>
        <button className="button primary" onClick={startCreate}>＋ Add product</button>
      </div>
      <Feedback error={error} message={message} />
      {form && <ProductForm form={form} categories={categories} onChange={setForm} onSave={save} onCancel={() => setForm(null)} />}
      <div className="admin-table-wrap">
        {items.map((item) => (
          <div className="admin-product-row" key={item.id}>
            <img src={jewelImage(Number(item.id ?? 0))} alt="" />
            <div className="grow"><strong>{String(item.name)}</strong><small>{String(item.sku)} · {String(item.category_name)}</small></div>
            <span>{String(item.purity)}</span><strong>{String(item.price_formatted)}</strong>
            <button onClick={() => void toggle(Number(item.id), 'is_featured', item.is_featured)}>{item.is_featured ? '★ Featured' : '☆ Feature'}</button>
            <button onClick={() => void toggle(Number(item.id), 'is_available', item.is_available)}>{item.is_available ? 'Available' : 'Hidden'}</button>
            <button onClick={() => void edit(Number(item.id))}>Edit</button>
            <button className="danger-link" onClick={() => void remove(Number(item.id))}>Delete</button>
          </div>
        ))}
        {!items.length && <p className="empty-state">No products match your filters.</p>}
      </div>
    </PageFrame>
  );
}

function ProductForm({
  form, categories, onChange, onSave, onCancel,
}: {
  form: Row;
  categories: Row[];
  onChange: (value: Row) => void;
  onSave: (event: FormEvent) => void;
  onCancel: () => void;
}) {
  const update = (key: string, value: unknown) => onChange({ ...form, [key]: value });
  const input = (key: string, label: string, type = 'text') => (
    <label>{label}<input required={key === 'name'} type={type} value={String(form[key] ?? '')} onChange={(e) => update(key, type === 'number' ? Number(e.target.value) : e.target.value)} /></label>
  );
  const check = (key: string, label: string) => (
    <label className="check-label"><input type="checkbox" checked={Boolean(Number(form[key]))} onChange={(e) => update(key, Number(e.target.checked))} /> {label}</label>
  );
  const standardPurities = ['22K (91.6% Hallmark Gold)', '24K (99.9% Pure Gold)', '18K (75.0% Fine Gold)', '925 Sterling Silver (1g)', '999 Fine Silver (1g)'];
  const purity = String(form.purity ?? '');
  const purityOptions = standardPurities.includes(purity) ? standardPurities : [...standardPurities, purity].filter(Boolean);
  return (
    <form className="admin-card admin-form product-editor" onSubmit={onSave}>
      <h2>{form.id ? 'Edit product' : 'Add product'}</h2>
      <div className="form-grid">
        {input('name', 'Product name')}
        {input('sku', 'SKU')}
        <label>Category<select value={String(form.category_id ?? '')} onChange={(e) => update('category_id', e.target.value)}>
          {categories.map((item) => <option key={item.id} value={item.id}>{String(item.name)}</option>)}
        </select></label>
        <label>Metal<select value={String(form.metal_type)} onChange={(e) => update('metal_type', e.target.value)}><option>Gold</option><option>Silver</option><option>Platinum</option></select></label>
        <label>Purity<select value={String(form.purity)} onChange={(e) => update('purity', e.target.value)}>
          {purityOptions.map((value) => <option key={value}>{value}</option>)}
        </select></label>
        {input('weight_grams', 'Weight in grams', 'number')}
        {input('making_charges_percent', 'Making charges %', 'number')}
        {input('flat_making_charge', 'Flat making charge', 'number')}
        {input('subcategory', 'Subcategory / style')}
        {input('fixed_price', 'Fixed price', 'number')}
        {input('image_url', 'Primary image URL', 'url')}
        <label className="full-width">Gallery image URLs (one per line)<textarea rows={3} value={String(form.gallery_urls ?? '')} onChange={(e) => update('gallery_urls', e.target.value)} /></label>
        {input('stone_details', 'Stone details')}
        <label className="full-width">Description<textarea rows={4} value={String(form.description ?? '')} onChange={(e) => update('description', e.target.value)} /></label>
        <div className="check-row">{check('is_fixed_price', 'Fixed price')}{check('is_featured', 'Featured')}{check('is_new', 'New')}{check('is_available', 'Available')}</div>
      </div>
      <div className="admin-form-actions"><button className="button primary">Save product</button><button type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function CategoriesManager() {
  const state = useAdminList<Row>('/api/admin/categories', 'categories');
  const [form, setForm] = useState<Row | null>(null);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    try {
      if (form.id) await apiRequest(`/api/admin/categories/${form.id}`, 'PATCH', form);
      else await apiRequest('/api/admin/categories', 'POST', form);
      state.setMessage('Category saved.');
      setForm(null);
      await state.reload();
    } catch (reason) {
      state.setError(reason instanceof Error ? reason.message : 'Could not save category.');
    }
  }
  async function remove(id: number) {
    if (!window.confirm('Delete this category? Categories with products cannot be deleted.')) return;
    try {
      await apiRequest(`/api/admin/categories/${id}`, 'DELETE');
      await state.reload();
    } catch (reason) { state.setError(reason instanceof Error ? reason.message : 'Could not delete category.'); }
  }
  return (
    <PageFrame section="categories">
      <Feedback error={state.error} message={state.message} />
      <button className="button primary" onClick={() => setForm({ name: '', slug: '', image_url: '', description: '', display_order: 0, is_active: 1 })}>＋ Add category</button>
      {form && <SimpleEditor title={form.id ? 'Edit category' : 'Add category'} fields={['name', 'slug', 'image_url', 'description', 'display_order', 'is_active']} form={form} onChange={setForm} onSave={save} onCancel={() => setForm(null)} />}
      <div className="admin-table-wrap">{state.rows.map((item) => <div className="admin-product-row" key={item.id}>
        <img src={jewelImage(Number(item.id ?? 0))} alt="" />
        <div className="grow"><strong>{String(item.name)}</strong><small>{String(item.slug)} · {String(item.product_count)} products</small></div>
        <span>Order {String(item.display_order)}</span><span>{Number(item.is_active) ? 'Active' : 'Hidden'}</span>
        <button onClick={() => setForm(item)}>Edit</button><button className="danger-link" onClick={() => void remove(Number(item.id))}>Delete</button>
      </div>)}</div>
    </PageFrame>
  );
}

function ServicesManager() {
  const state = useAdminList<Row>('/api/admin/services', 'services');
  const [form, setForm] = useState<Row | null>(null);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    try {
      if (form.id) await apiRequest(`/api/admin/services/${form.id}`, 'PATCH', form);
      else await apiRequest('/api/admin/services', 'POST', form);
      state.setMessage('Service saved.');
      setForm(null);
      await state.reload();
    } catch (reason) { state.setError(reason instanceof Error ? reason.message : 'Could not save service.'); }
  }
  async function remove(id: number) {
    if (!window.confirm('Remove this service?')) return;
    try { await apiRequest(`/api/admin/services/${id}`, 'DELETE'); await state.reload(); }
    catch (reason) { state.setError(reason instanceof Error ? reason.message : 'Could not remove service.'); }
  }
  return (
    <PageFrame section="services">
      <Feedback error={state.error} message={state.message} />
      <button className="button primary" onClick={() => setForm({ title: '', slug: '', icon: 'bi-gem', image_url: '', short_description: '', full_description: '', display_order: 0, is_active: 1 })}>＋ Add service</button>
      {form && <SimpleEditor title={form.id ? 'Edit service' : 'Add service'} fields={['title', 'slug', 'icon', 'image_url', 'short_description', 'full_description', 'display_order', 'is_active']} form={form} onChange={setForm} onSave={save} onCancel={() => setForm(null)} />}
      <div className="admin-table-wrap">{state.rows.map((item) => <div className="admin-product-row" key={item.id}>
        <img src={shopImage(Number(item.id ?? 0))} alt="" />
        <div className="grow"><strong>{String(item.title)}</strong><small>{String(item.short_description)}</small></div>
        <span>{Number(item.is_active) ? 'Active' : 'Hidden'}</span><button onClick={() => setForm(item)}>Edit</button><button className="danger-link" onClick={() => void remove(Number(item.id))}>Delete</button>
      </div>)}</div>
    </PageFrame>
  );
}

function SimpleEditor({
  title, fields, form, onChange, onSave, onCancel,
}: {
  title: string;
  fields: string[];
  form: Row;
  onChange: (value: Row) => void;
  onSave: (event: FormEvent) => void;
  onCancel: () => void;
}) {
  return <form className="admin-card admin-form" onSubmit={onSave}><h2>{title}</h2><div className="form-grid">
    {fields.map((field) => <label key={field}>{field.replaceAll('_', ' ')}
      {field.includes('description') && field === 'full_description' || field === 'description'
        ? <textarea rows={3} value={String(form[field] ?? '')} onChange={(e) => onChange({ ...form, [field]: e.target.value })} />
        : <input required={field === 'name' || field === 'title'} type={field === 'display_order' ? 'number' : 'text'} value={String(form[field] ?? '')} onChange={(e) => onChange({ ...form, [field]: field === 'display_order' || field === 'is_active' ? Number(e.target.value) : e.target.value })} />}
    </label>)}
  </div><div className="admin-form-actions"><button className="button primary">Save</button><button type="button" onClick={onCancel}>Cancel</button></div></form>;
}

function RatesManager() {
  const state = useAdminList<Row>('/api/admin/rates', 'rates');
  const [rates, setRates] = useState<Row[]>([]);
  const [editingRateIds, setEditingRateIds] = useState<number[]>([]);
  const [newRate, setNewRate] = useState({
    metal: 'Gold',
    purity: '',
    rate_per_gram: '',
  });
  useEffect(() => setRates(state.rows), [state.rows]);
  async function createRate(event: FormEvent) {
    event.preventDefault();
    if (editingRateIds.length) {
      state.setError('Save or delete the rate being edited before adding another.');
      return;
    }
    try {
      await apiRequest('/api/admin/rates', 'POST', {
        ...newRate,
        rate_per_gram: Number(newRate.rate_per_gram),
      });
      setNewRate({ metal: 'Gold', purity: '', rate_per_gram: '' });
      state.setMessage('Purity rate added.');
      await state.reload();
    } catch (reason) { state.setError(reason instanceof Error ? reason.message : 'Could not add purity rate.'); }
  }
  async function removeRate(rate: Row) {
    if (!window.confirm(`Delete the ${String(rate.metal)} · ${String(rate.purity)} rate?`)) return;
    try {
      await apiRequest(`/api/admin/rates/${rate.id}`, 'DELETE');
      setRates((current) => current.filter((item) => Number(item.id) !== Number(rate.id)));
      setEditingRateIds((current) => current.filter((id) => id !== Number(rate.id)));
      state.setError('');
      state.setMessage('Purity rate deleted.');
    } catch (reason) { state.setError(reason instanceof Error ? reason.message : 'Could not delete purity rate.'); }
  }
  async function saveRate(rate: Row) {
    try {
      await apiRequest('/api/admin/rates', 'PUT', {
        rates: [{
          id: rate.id,
          metal: rate.metal,
          purity: rate.purity,
          rate_per_gram: Number(rate.rate_per_gram),
        }],
      });
      setEditingRateIds((current) => current.filter((id) => id !== Number(rate.id)));
      state.setError('');
      state.setMessage(`${String(rate.metal)} · ${String(rate.purity)} rate saved.`);
    } catch (reason) { state.setError(reason instanceof Error ? reason.message : 'Could not save this rate.'); }
  }
  return <PageFrame section="rates"><Feedback error={state.error} message={state.message} />
    <form className="admin-card admin-form" onSubmit={createRate}>
      <h2>Add a bullion purity</h2>
      <div className="form-grid">
        <label>Metal<select value={newRate.metal} onChange={(e) => setNewRate({ ...newRate, metal: e.target.value })}><option>Gold</option><option>Silver</option></select></label>
        <label>Purity label<input required maxLength={60} value={newRate.purity} placeholder="e.g. 20K (83.3% Gold)" onChange={(e) => setNewRate({ ...newRate, purity: e.target.value })} /></label>
        <label>Rate / gram<input required type="number" min="0.01" step="0.01" value={newRate.rate_per_gram} onChange={(e) => setNewRate({ ...newRate, rate_per_gram: e.target.value })} /></label>
      </div>
      <button className="button primary" disabled={editingRateIds.length > 0}>＋ Add purity rate</button>
    </form>
    <div className="admin-card admin-form">
      {rates.map((rate, index) => {
        const isEditing = editingRateIds.includes(Number(rate.id));
        return <div className="rate-edit-row" key={rate.id}>
          <label>Metal<select disabled={!isEditing} value={String(rate.metal)} onChange={(e) => setRates(rates.map((item, i) => i === index ? { ...item, metal: e.target.value } : item))}><option>Gold</option><option>Silver</option></select></label>
          <label>Purity<input disabled={!isEditing} required maxLength={60} value={String(rate.purity)} onChange={(e) => setRates(rates.map((item, i) => i === index ? { ...item, purity: e.target.value } : item))} /></label>
          <label>Rate / gram<input disabled={!isEditing} required type="number" min="0.01" step="0.1" value={String(rate.rate_per_gram)} onChange={(e) => setRates(rates.map((item, i) => i === index ? { ...item, rate_per_gram: Number(e.target.value) } : item))} /></label>
          <div className="rate-edit-actions">
            <button type="button" disabled={isEditing} onClick={() => setEditingRateIds((current) => [...current, Number(rate.id)])}>Edit</button>
            <button type="button" className="button primary" disabled={!isEditing} onClick={() => void saveRate(rate)}>Save</button>
            <button type="button" className="danger-link" onClick={() => void removeRate(rate)}>Delete</button>
          </div>
        </div>;
      })}
    </div>
  </PageFrame>;
}

const maximumBannerFileSize = 5 * 1024 * 1024;
const maximumStoredBannerSize = 600 * 1024;

function blobDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the compressed banner image.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the compressed banner image.'));
    reader.readAsDataURL(blob);
  });
}

async function compressBannerImage(file: File) {
  if (file.size > maximumBannerFileSize) {
    throw new Error('Choose an image smaller than 5 MB.');
  }

  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not prepare the banner image.');

    for (const maximumDimension of [1600, 1280, 1024, 800]) {
      const scale = Math.min(1, maximumDimension / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45]) {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, 'image/jpeg', quality);
        });
        if (!blob || blob.type !== 'image/jpeg') {
          throw new Error('Your browser could not compress the banner image.');
        }
        if (blob.size <= maximumStoredBannerSize) return blobDataUrl(blob);
      }
    }
  } finally {
    bitmap.close();
  }

  throw new Error('This image cannot be compressed below 600 KB. Choose another image.');
}

function BannersManager() {
  const state = useAdminList<Row>('/api/admin/banners', 'banners');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [image, setImage] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [hasImageData, setHasImageData] = useState(false);

  function startCreate() {
    setFormOpen(true);
    setEditingId(null);
    setTitle('');
    setDisplayOrder(String(Math.max(0, ...state.rows.map((row) => Number(row.display_order) || 0)) + 1));
    setIsActive(true);
    setImage(null);
    setHasImageData(false);
    setFileInputKey((key) => key + 1);
    state.setError('');
  }

  function startEdit(banner: Row) {
    setFormOpen(true);
    setEditingId(Number(banner.id));
    setTitle(String(banner.title ?? ''));
    setDisplayOrder(String(banner.display_order ?? 0));
    setIsActive(Boolean(Number(banner.is_active)));
    setImage(null);
    setHasImageData(String(banner.image_url ?? '').startsWith('data:image/jpeg;base64,'));
    setFileInputKey((key) => key + 1);
    state.setError('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if ((!editingId || !hasImageData) && !image) {
      state.setError('Choose an image for the new banner.');
      return;
    }
    const formData = new FormData();
    formData.set('title', title);
    formData.set('display_order', displayOrder);
    formData.set('is_active', isActive ? '1' : '0');
    try {
      if (image) formData.set('image_data', await compressBannerImage(image));
      const path = editingId ? `/api/admin/banners/${editingId}` : '/api/admin/banners';
      await apiRequest(path, editingId ? 'PATCH' : 'POST', formData);
      state.setMessage(editingId ? 'Banner updated.' : 'Banner uploaded.');
      setFormOpen(false);
      setEditingId(null);
      setImage(null);
      setHasImageData(false);
      await state.reload();
    } catch (reason) {
      state.setError(reason instanceof Error ? reason.message : 'Could not save banner.');
    }
  }

  async function remove(banner: Row) {
    if (!window.confirm(`Delete the "${String(banner.title)}" banner and its image?`)) return;
    try {
      await apiRequest(`/api/admin/banners/${banner.id}`, 'DELETE');
      state.setMessage('Banner deleted.');
      if (editingId === Number(banner.id)) {
        setEditingId(null);
        setFormOpen(false);
      }
      await state.reload();
    } catch (reason) {
      state.setError(reason instanceof Error ? reason.message : 'Could not delete banner.');
    }
  }

  return <PageFrame section="banners">
    <Feedback error={state.error} message={state.message} />
    <p>Banner images are compressed and stored directly in the Firestore <code>banners</code> collection (up to 600 KB each). JPG, PNG, and WebP uploads up to 5 MB are supported.</p>
    {!formOpen && <button className="button primary" type="button" onClick={startCreate}>＋ Add banner</button>}
    {formOpen && <form className="admin-card admin-form" onSubmit={save}>
      <h2>{editingId ? 'Edit banner' : 'Add banner'}</h2>
      <div className="form-grid">
        <label>Banner title<input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>Display order<input required type="number" min="0" step="1" value={displayOrder} onChange={(event) => setDisplayOrder(event.target.value)} /></label>
        <label className="full-width">Image {editingId && hasImageData ? '(optional; choose a new file to replace it)' : ''}
          <input key={fileInputKey} required={!editingId || !hasImageData} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0] ?? null)} />
        </label>
        <label className="check-label"><input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} /> Active on homepage</label>
      </div>
      <div className="admin-form-actions">
        <button className="button primary">{editingId ? 'Save banner' : 'Upload banner'}</button>
        <button type="button" onClick={() => { setEditingId(null); setImage(null); setFormOpen(false); }}>Cancel</button>
      </div>
    </form>}
    <div className="admin-table-wrap">{state.rows.map((banner) => (
      <div className="admin-product-row" key={banner.id}>
        {banner.image_url
          ? <img src={String(banner.image_url)} alt="" />
          : <span>Upload an image to replace this banner.</span>}
        <div className="grow"><strong>{String(banner.title ?? '')}</strong><small>Order {String(banner.display_order)} · {Number(banner.is_active) ? 'Active' : 'Hidden'}</small></div>
        <button type="button" onClick={() => startEdit(banner)}>Edit</button>
        <button type="button" className="danger-link" onClick={() => void remove(banner)}>Delete</button>
      </div>
    ))}{!state.rows.length && !state.loading && <p className="empty-state">No banners added yet.</p>}</div>
  </PageFrame>;
}

function InquiriesManager() {
  const [status, setStatus] = useState('all');
  const state = useAdminList<Row>(`/api/admin/inquiries?status=${status}`, 'inquiries');
  async function update(id: number, value: string) {
    try { await apiRequest(`/api/admin/inquiries/${id}`, 'PATCH', { status: value }); await state.reload(); }
    catch (reason) { state.setError(reason instanceof Error ? reason.message : 'Could not update inquiry.'); }
  }
  async function remove(id: number) {
    if (!window.confirm('Permanently delete this inquiry?')) return;
    try { await apiRequest(`/api/admin/inquiries/${id}`, 'DELETE'); await state.reload(); }
    catch (reason) { state.setError(reason instanceof Error ? reason.message : 'Could not delete inquiry.'); }
  }
  return <PageFrame section="inquiries"><Feedback error={state.error} message={state.message} />
    <div className="admin-toolbar"><label>Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All</option><option value="new">New</option><option value="contacted">Contacted</option><option value="completed">Completed</option></select></label></div>
    <div className="admin-table-wrap">{state.rows.map((item) => <article className="inquiry-admin-card" key={item.id}>
      <div><h2>{String(item.customer_name)}</h2><p>{String(item.customer_phone)} · {String(item.customer_email || 'No email')}</p><small>{String(item.preferred_date || item.created_at)} · {String(item.preferred_time || 'Anytime')}</small></div>
      <div><strong>{String(item.type)}{item.product_name ? ` · ${String(item.product_name)}` : ''}</strong><p>{String(item.message || 'No message provided.')}</p></div>
      <label>Status<select value={String(item.status)} onChange={(e) => void update(Number(item.id), e.target.value)}><option value="new">New</option><option value="contacted">Contacted</option><option value="completed">Completed</option></select></label>
      <a href={`https://wa.me/${String(item.customer_phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp</a>
      <button className="danger-link" onClick={() => void remove(Number(item.id))}>Delete</button>
    </article>)}</div>
  </PageFrame>;
}

function SettingsManager() {
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [settings, setSettings] = useState<Record<string, string>>({});
  useEffect(() => {
    apiGet<{ settings: Record<string, string> }>('/api/admin/settings')
      .then((result) => setSettings(result.settings))
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Could not load settings.'));
  }, []);
  const fields = [
    ['brand_name', 'Brand name'], ['brand_tagline', 'Brand tagline'],
    ['brand_phone', 'Store phone'], ['brand_whatsapp', 'WhatsApp number'],
    ['brand_email', 'Store email'], ['brand_instagram', 'Instagram URL'],
    ['gst_percent', 'Jewellery GST (%)'],
    ['brand_address', 'Showroom address'], ['opening_hours', 'Visiting hours'],
    ['announcement_bar', 'Announcement bar'], ['hero_headline', 'Hero headline'],
    ['hero_subheadline', 'Hero subheadline'],
  ];
  async function save(event: FormEvent) {
    event.preventDefault();
    try { await apiRequest('/api/admin/settings', 'PUT', settings); setMessage('Store settings saved.'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save settings.'); }
  }
  return <PageFrame section="settings"><Feedback error={error} message={message} />
    <form className="admin-card admin-form" onSubmit={save}><div className="form-grid">
      {fields.map(([key, label]) => <label key={key}>{label}
        {['brand_address', 'hero_subheadline', 'opening_hours'].includes(key)
          ? <textarea rows={3} value={settings[key] ?? ''} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />
          : <input type={key === 'brand_email' ? 'email' : 'text'} value={settings[key] ?? ''} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />}
      </label>)}
    </div><button className="button primary">Save store settings</button></form>
  </PageFrame>;
}

function Feedback({ error, message }: { error: string; message: string }) {
  return <>{error && <p className="error-message" role="alert">{error}</p>}{message && <p className="success-message" role="status">{message}</p>}</>;
}
