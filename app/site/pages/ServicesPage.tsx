import { Link } from 'react-router-dom';
import { serviceCategories } from '../site-content';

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
