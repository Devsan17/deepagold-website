import { Link } from 'react-router-dom';
import { serviceCategories } from '../site-content';

const serviceIconPaths = [
  'M12 3 21 9l-9 12L3 9 12 3Zm-9 6h18M12 3l3 6-3 12-3-12 3-6Z',
  'M14.7 6.3a5 5 0 0 0-6.4 6.4L3 18l3 3 5.3-5.3a5 5 0 0 0 6.4-6.4l-3.1 3.1-3-3 3.1-3.1Z',
  'M4 8h14l-3-3m5 11H6l3 3',
  'M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

export default function ServicesPage() {
  return (
    <section className="page content-page services-page">
      <div className="services-hero">
        <div className="services-hero-copy">
          <span className="services-eyebrow"><i aria-hidden="true" /> Personal care, made simple</span>
          <h1>Our services,<br /><em>your way.</em></h1>
          <p>From finding a piece you love to caring for it over time, our team is here to make every step feel personal.</p>
          <Link className="services-hero-action" to="/contact">
            Talk to our team <ArrowIcon />
          </Link>
          <span className="services-hero-caption">Thoughtful guidance · Trusted craftsmanship</span>
        </div>
        <aside className="services-hero-feature">
          <img
            className="services-feature-image"
            src="/assets/jewels/IMG_2051.JPG.jpeg"
            alt="Gold necklace displayed on a black bust"
          />
          <div className="services-feature-content">
            <span className="services-feature-overline">The Deepa Gold promise</span>
            <h2>Care that keeps your story shining.</h2>
            <p>Personal attention for every piece, occasion, and generation.</p>
            <Link className="services-feature-link" to="/contact">Visit our showroom <ArrowIcon /></Link>
          </div>
        </aside>
      </div>

      <section className="service-category-section" aria-labelledby="service-category-title">
        <div className="services-section-heading">
          <div>
            <span>Made for every moment</span>
            <h2 id="service-category-title">Here for every detail.</h2>
          </div>
          <p>Explore the ways we can help you choose, care for, and enjoy your jewellery.</p>
        </div>
        <div className="service-category-grid">
          {serviceCategories.map((category, index) => (
            <article className="service-category-card" key={category.title}>
              <div className="service-category-card-top">
                <span className="service-category-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d={serviceIconPaths[index % serviceIconPaths.length]} />
                  </svg>
                </span>
                <span className="service-category-index">0{index + 1} <i>/ 0{serviceCategories.length}</i></span>
              </div>
              <h3>{category.title}</h3>
              {category.description && !category.items && <p>{category.description}</p>}
              {category.items && (
                <ul>{category.items.map((item) => <li key={item}>{item}</li>)}</ul>
              )}
              <Link className="service-category-link" to="/contact">
                Explore service <ArrowIcon />
              </Link>
            </article>
          ))}
        </div>
      </section>

    </section>
  );
}
