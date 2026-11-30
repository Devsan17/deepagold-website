import { FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiGet } from '../api';
import { jewelImage } from '../site-images';
import type { Product } from '../types';

interface ProductResponse {
  success: boolean;
  data: Product[];
  count: number;
  total: number;
  page: number;
  total_pages: number;
}

interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  product_count: number;
}

export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState(params.get('search') ?? '');
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sort = params.get('sort') ?? 'newest';
  const category = params.get('category') ?? 'all';
  const selectedCategory = categories.find((item) => item.slug === category);

  useEffect(() => {
    apiGet<{ categories: Category[] }>('/api/categories')
      .then((result) => setCategories(result.categories))
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Categories could not be loaded.'));
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(params);
    if (!query.has('limit')) query.set('limit', '12');
    setLoading(true);
    apiGet<ProductResponse>(`/api/products?${query}`)
      .then((result) => {
        setProducts(result.data);
        setTotal(result.total);
        setTotalPages(result.total_pages);
        setError('');
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : 'Products could not be loaded.'))
      .finally(() => setLoading(false));
  }, [params]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  function submitFilters(event: FormEvent) {
    event.preventDefault();
    const next = new URLSearchParams(params);
    if (search.trim()) next.set('search', search.trim());
    else next.delete('search');
    next.delete('page');
    setParams(next);
  }

  return (
    <section className="page catalog-page">
      <div className="page-heading">
        <span>Deepa Gold</span>
        <h1>Jewellery Collections</h1>
        <p>Browse jewellery by its collection and style.</p>
      </div>
      <div className="catalog-toolbar">
        <form onSubmit={submitFilters}>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, gemstone or SKU" aria-label="Search products" />
          <button type="submit">Search</button>
        </form>
        <select value={sort} onChange={(event) => updateParam('sort', event.target.value)} aria-label="Sort products">
          <option value="newest">Newest arrivals</option>
          <option value="featured">Featured products</option>
          <option value="name_asc">Name: A to Z</option>
          <option value="name_desc">Name: Z to A</option>
        </select>
      </div>
      <div className="category-pills">
        <button className={category === 'all' ? 'active' : ''} onClick={() => updateParam('category', 'all')}>All Collections</button>
        {categories.filter((item) => item.product_count > 0).map((item) => (
          <button key={item.id} className={category === item.slug ? 'active' : ''} onClick={() => updateParam('category', item.slug)}>{item.name}</button>
        ))}
      </div>
      <div className="collection-description" aria-live="polite">
        <h2>{selectedCategory?.name ?? 'Explore Our Collections'}</h2>
        <p>{selectedCategory?.description ?? 'Browse products from Deepa Gold.'}</p>
      </div>
      <div className="catalog-layout">
        <aside className="catalog-filters">
          <h2>Product details</h2>
          <p>Prices and specifications are confirmed when you enquire with the showroom.</p>
          <button className="clear-filters" onClick={() => { setSearch(''); setParams(new URLSearchParams()); }}>Reset search</button>
        </aside>
        <div className="catalog-results">
          <p className="results-count">{loading ? 'Loading products…' : `${total} product${total === 1 ? '' : 's'}`}</p>
          {error && <p className="error-message" role="alert">{error}</p>}
          {loading ? <p className="status-message">Loading products...</p> : products.length ? (
            <div className="product-grid">
              {products.map((product) => (
                <article className="product-card" key={product.id}>
                  <Link to={`/products/${product.slug}`}>
                    <img src={product.image_url || jewelImage(product.id)} alt={product.name} />
                    <div className="product-card-body">
                      <span className="category">{product.category_name || 'Jewellery'}</span>
                      <h2>{product.name}</h2>
                      <p>{product.details_pending_confirmation ? 'Specifications available on enquiry' : `${product.purity} · ${Number(product.weight_grams).toFixed(2)}g`}</p>
                      <strong>{product.price_formatted}</strong>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          ) : !error ? <p className="empty-state">No products match these filters.</p> : null}
          {totalPages > 1 && <div className="pagination">
            <button disabled={Number(params.get('page') ?? 1) <= 1} onClick={() => updateParam('page', String(Math.max(1, Number(params.get('page') ?? 1) - 1)))}>Previous</button>
            <span>Page {params.get('page') ?? 1} of {totalPages}</span>
            <button disabled={Number(params.get('page') ?? 1) >= totalPages} onClick={() => updateParam('page', String(Math.min(totalPages, Number(params.get('page') ?? 1) + 1)))}>Next</button>
          </div>}
        </div>
      </div>
    </section>
  );
}
