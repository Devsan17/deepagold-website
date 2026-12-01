import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet } from '../api';
import { jewelImage, jewelImages, shopImage } from '../site-images';
import { serviceCategories } from '../site-content';
import type { Product } from '../types';

interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  product_count: number;
}

interface HomeData {
  products: Product[];
  categories: Category[];
  settings: Record<string, string>;
  error: string;
}

interface Banner {
  id: number;
  title: string;
  image_url: string;
  display_order: number;
}

const initialData: HomeData = {
  products: [], categories: [], settings: {}, error: '',
};

const trustPoints = [
  { prefix: '', value: 30, suffix: '+', grouped: false, label: ' Years of Experience', description: 'Founder B. Naresh V. Baliga brings over three decades of jewellery retail experience.' },
  { prefix: '', value: 8000, suffix: '+', grouped: true, label: ' Customers', description: 'Serving customers and families in Belthangady and the surrounding region.' },
  { prefix: 'Established in ', value: 2010, suffix: '', grouped: false, label: '', description: 'Deepa Gold has served the Belthangady community since 2010.' },
];

const categoryImages: Record<string, string> = {
  necklaces: jewelImages[1],
  earrings: jewelImages[3],
  bangles: jewelImages[7],
  bridal: jewelImages[5],
};

function AnimatedStatNumber({
  value,
  suffix = '',
  grouped = false,
  delay = 0,
}: {
  value: number;
  suffix?: string;
  grouped?: boolean;
  delay?: number;
}) {
  const [count, setCount] = useState(0);
  const numberRef = useRef<HTMLSpanElement>(null);
  const format = (number: number) => `${grouped ? number.toLocaleString('en-US') : number}${suffix}`;

  useEffect(() => {
    const numberElement = numberRef.current;
    if (!numberElement) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      setCount(value);
      return;
    }

    let frame = 0;
    let delayTimer = 0;
    const observer = new IntersectionObserver((entries, currentObserver) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      currentObserver.unobserve(numberElement);

      delayTimer = window.setTimeout(() => {
        const startTime = performance.now();
        const animate = (time: number) => {
          const progress = Math.min((time - startTime) / 1400, 1);
          const easedProgress = 1 - Math.pow(1 - progress, 3);
          setCount(Math.round(value * easedProgress));
          if (progress < 1) frame = window.requestAnimationFrame(animate);
        };
        frame = window.requestAnimationFrame(animate);
      }, delay);
    }, { threshold: 0.65 });

    observer.observe(numberElement);
    return () => {
      observer.disconnect();
      window.clearTimeout(delayTimer);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [delay, value]);

  return <span ref={numberRef} className="hero-stat-number">{format(count)}</span>;
}

export default function HomePage() {
  const [data, setData] = useState(initialData);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [heroImageIndex, setHeroImageIndex] = useState(0);
  const heroSlides = banners;
  useEffect(() => {
    Promise.all([
      apiGet<{ products: Product[] }>('/api/products?action=featured&limit=8'),
      apiGet<{ categories: Category[] }>('/api/categories'),
      apiGet<{ settings: Record<string, string> }>('/api/settings'),
    ])
      .then(([products, categories, settings]) => {
        setData({ products: products.products, categories: categories.categories, settings: settings.settings, error: '' });
      })
      .catch((error: unknown) => setData({
        ...initialData,
        error: error instanceof Error ? error.message : 'Homepage information could not be loaded.',
      }));
  }, []);

  useEffect(() => {
    let active = true;
    apiGet<{ banners: Banner[] }>('/api/banners')
      .then((result) => {
        if (active) setBanners(result.banners);
      })
      .catch((error: unknown) => console.error('Unable to load homepage banners.', error));

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || heroSlides.length < 2) return;

    let nextImageIndex = 1;
    let preloadedImage = new Image();
    preloadedImage.src = heroSlides[nextImageIndex].image_url;
    const interval = window.setInterval(() => {
      setHeroImageIndex((currentIndex) => (currentIndex + 1) % heroSlides.length);
      nextImageIndex = (nextImageIndex + 1) % heroSlides.length;
      preloadedImage = new Image();
      preloadedImage.src = heroSlides[nextImageIndex].image_url;
    }, 4000);

    return () => window.clearInterval(interval);
  }, [heroSlides]);

  const settings = data.settings;
  const activeHeroIndex = heroSlides.length ? heroImageIndex % heroSlides.length : 0;
  const activeHeroSlide = heroSlides[activeHeroIndex];
  return (
    <>
      <section className={`hero hero--home${activeHeroSlide ? '' : ' hero--home-no-banners'}`}>
        <div className="hero-copy">
          <span className="eyebrow">{settings.brand_tagline || 'Gold Jewellery for Every Occasion'}</span>
          <h1>{settings.hero_headline || <>Jewellery for Life’s <em>Special Moments</em></>}</h1>
          <p>{settings.hero_subheadline || 'Explore gold jewellery for weddings, festivals, and everyday wear at Deepa Gold in Belthangady.'}</p>
          <div className="hero-actions">
            <Link className="button primary" to="/catalog">Explore Collections</Link>
            <Link className="button secondary" to="/contact">Contact the Showroom</Link>
          </div>
          <div className="hero-stats">
            <div><strong><AnimatedStatNumber value={16} suffix="+" /></strong><span>Years of Trust</span></div>
            <div><strong><AnimatedStatNumber value={8000} suffix="+" grouped delay={120} /></strong><span>Happy Customers</span></div>
            <div><strong><AnimatedStatNumber value={2010} delay={240} /></strong><span>Established in Belthangady</span></div>
          </div>
        </div>
        {activeHeroSlide && <div className="hero-image">
          <img
            key={activeHeroSlide.id}
            className="hero-image-primary"
            src={activeHeroSlide.image_url}
            alt={`${activeHeroSlide.title} from the Deepa Gold collection`}
            fetchPriority={activeHeroIndex === 0 ? 'high' : undefined}
          />
          <span className="hero-image-label"><i /> DEEPA GOLD <span>JEWELLERY</span></span>
          <div className="hero-image-note"><span aria-hidden="true">✦</span><div><strong>Made to be treasured</strong><small>Handcrafted heirlooms</small></div></div>
          <div className="hero-image-caption"><span>{String(activeHeroIndex + 1).padStart(2, '0')} <i /> {String(heroSlides.length).padStart(2, '0')}</span> {activeHeroSlide.title}</div>
        </div>}
      </section>

      <section className="showpiece-section" aria-labelledby="showpiece-title">
        <div className="section-heading">
          <span>Deepa Gold Showpieces</span>
          <h2 id="showpiece-title">A Closer Look at Our Craft</h2>
          <p>Explore handcrafted jewellery details from the Deepa Gold collection.</p>
        </div>
        <div className="showpiece-marquee">
          <div className="showpiece-track">
            <div className="showpiece-group">
              {jewelImages.map((image, index) => (
                <Link className="showpiece-card" to="/catalog" key={image}>
                  <img src={image} alt={`Deepa Gold jewellery showpiece ${index + 1}`} loading="lazy" />
                  <span>Showpiece · {String(index + 1).padStart(2, '0')}</span>
                </Link>
              ))}
            </div>
            <div className="showpiece-group showpiece-group--duplicate" aria-hidden="true">
              {jewelImages.map((image, index) => (
                <div className="showpiece-card" key={image}>
                  <img src={image} alt="" loading="lazy" />
                  <span>Showpiece · {String(index + 1).padStart(2, '0')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="showpiece-link"><Link to="/catalog">Explore all collections →</Link></div>
      </section>

      {data.error && <p className="error-message" role="alert">{data.error}</p>}

      <section className="featured featured--products">
        <div className="section-heading">
          <span>From Deepa Gold</span>
          <h2>Featured Jewellery</h2>
        </div>
        <div className="product-grid">
          {data.products.slice(0, 8).map((product) => (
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
        <div className="center-link"><Link className="button primary" to="/catalog">View Complete Catalog</Link></div>
      </section>

      <section className="category-section">
        <div className="section-heading"><span>Explore</span><h2>Shop by Category</h2></div>
        <div className="category-grid">
          {data.categories.filter((category) => category.product_count > 0).map((category) => (
            <Link className="home-category" to={`/catalog?category=${encodeURIComponent(category.slug)}`} key={category.id}>
              <img src={categoryImages[category.slug] || jewelImage(category.id)} alt={category.name} />
              <span>
                <strong>{category.name}</strong>
                <small className="home-category-description">{category.description}</small>
                {category.product_count > 0 && (
                  <small>{category.product_count} {category.product_count === 1 ? 'Product' : 'Products'} →</small>
                )}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="trust-section">
        <div className="section-heading"><span>Deepa Gold</span><h2>Experience and Trust</h2></div>
        <div className="trust-grid">
          {trustPoints.map((point, index) => (
            <article key={point.value}>
              <h3>{point.prefix}<AnimatedStatNumber value={point.value} suffix={point.suffix} grouped={point.grouped} delay={index * 120} />{point.label}</h3>
              <p>{point.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="featured">
        <div className="section-heading"><span>How We Can Help</span><h2>Our Services</h2></div>
        <div className="service-teaser-grid">
          {serviceCategories.map((service) => <article key={service.title}>
            <h3>{service.title}</h3><p>{service.description}</p><Link to="/services">View services →</Link>
          </article>)}
        </div>
      </section>

      <section className="heritage-teaser">
        <div>
          <span className="eyebrow">Our Story · Established 2010</span>
          <h2>Sixteen Years of Trust in Belthangady</h2>
          <p>Founded by B. Naresh V. Baliga, Deepa Gold is built on authentic gold jewellery, transparent dealings, and relationships that span generations.</p>
          <blockquote>“We don’t just sell jewellery; we create lasting value, memories, and relationships.”</blockquote>
          <Link className="button secondary" to="/heritage">Read Our Story</Link>
        </div>
        <img src={shopImage(0)} alt="Deepa Gold showroom" />
      </section>

      <section className="showroom-callout" id="showroom">
        <div>
          <span>Visit Us</span>
          <h2>Visit the Deepa Gold Showroom</h2>
          <p>Contact us for directions, opening hours, or product enquiries.</p>
        </div>
        <Link className="button primary" to="/contact">Showroom Details</Link>
      </section>
    </>
  );
}
