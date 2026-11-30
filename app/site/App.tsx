import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import SiteLayout from './components/SiteLayout';
import HomePage from './pages/HomePage';
import CatalogPage from './pages/CatalogPage';
import ProductPage from './pages/ProductPage';
import ServicesPage from './pages/ServicesPage';
import HeritagePage from './pages/HeritagePage';
import ContactPage from './pages/ContactPage';
import LegalPage from './pages/LegalPage';
import AdminApp from './pages/admin/AdminApp';

const revealSelector = [
  '.page-heading',
  '.section-heading',
  '.hero-copy',
  '.hero-image',
  '.showroom-hero-copy',
  '.showroom-hero-image',
  '.showpiece-section',
  '.showpiece-card',
  '.featured',
  '.category-section',
  '.trust-section',
  '.rates-gallery',
  '.rates-gallery-card',
  '.heritage-teaser',
  '.showroom-callout',
  '.contact-channel',
  '.showroom-map-heading',
  '.showroom-map-frame',
  '.services-hero-feature',
  '.services-hero-copy',
  '.services-section-heading',
  '.product-card',
  '.home-category',
  '.trust-grid article',
  '.service-teaser-grid article',
  '.service-card',
  '.heritage-intro > *',
  '.heritage-stats > div',
  '.heritage-copy',
  '.purity-panel',
  '.purity-grid article',
  '.collection-description',
  '.catalog-toolbar',
  '.category-pills',
  '.catalog-filters',
  '.catalog-layout > *',
  '.catalog-results > .results-count',
  '.catalog-results > .pagination',
  '.product-page > div:first-child',
  '.product-detail',
  '.detail-price-card',
  '.contact-grid',
  '.contact-card',
  '.contact-form',
  '.contact-showroom-gallery',
  '.showroom-gallery-grid img',
  '.calculator-panel',
  '.estimate-card',
  '.footer-main > div',
  '.footer-bottom',
  '.legal-content',
  '.admin-page-heading',
  '.admin-login-card',
  '.metric-card',
  '.admin-two-column > *',
  '.admin-card',
  '.admin-product-row',
  '.admin-list-row',
  '.rate-edit-row',
  '.inquiry-admin-card',
  '.service-category-card',
  '.page-heading > *',
  '.section-heading > *',
  '.collection-description > *',
  '.product-card-body > *',
  '.home-category > span > *',
  '.trust-grid article > *',
  '.service-teaser-grid article > *',
  '.service-card > *',
  '.service-category-card > *',
  '.contact-channel > *',
  '.contact-card > *',
  '.contact-form > *',
  '.showroom-callout > *',
  '.heritage-teaser > div > *',
  '.services-hero-copy > *',
  '.showroom-hero-copy > *',
  '.product-detail > *',
  '.specifications > *',
  '.inquiry-form > *',
  '.catalog-filters > *',
  '.legal-content > *',
  '.footer-main > div > *',
  '.footer-bottom > *',
  '.admin-card > *',
  '.admin-page-heading > *',
  '.admin-login-card > *',
  '.admin-product-row > *',
  '.admin-list-row > *',
  '.rate-edit-row > *',
  '.inquiry-admin-card > *',
].join(', ');

function ScrollReveal() {
  useEffect(() => {
    const root = document.getElementById('root');
    if (
      !root
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || !('IntersectionObserver' in window)
    ) {
      return;
    }

    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          currentObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -2% 0px', threshold: 0.12 });

    const observeElement = (element: Element) => {
      if (!element.classList.contains('reveal-on-scroll')) {
        element.classList.add('reveal-on-scroll');
      }
      observer.observe(element);
    };

    const observeReveals = (target: ParentNode) => {
      if (target instanceof Element && target.matches(revealSelector)) {
        observeElement(target);
      }
      target.querySelectorAll(revealSelector).forEach(observeElement);
    };

    observeReveals(root);
    const mutations = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node instanceof Element) observeReveals(node);
      }));
    });
    mutations.observe(root, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, []);

  return null;
}

export default function App() {
  return (
    <div id="root" className="app-shell">
      <ScrollReveal />
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/products/:slug" element={<ProductPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/heritage" element={<HeritagePage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy-policy" element={<LegalPage policy="privacy" />} />
          <Route path="/terms-and-conditions" element={<LegalPage policy="terms" />} />
          <Route path="/refund-policy" element={<LegalPage policy="refund" />} />
        </Route>
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
