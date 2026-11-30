import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { apiGet } from '../api';
import { showroomOpeningHours, summarizeShowroomHours } from '../site-content';
import type { Rate } from '../types';

interface SiteSettings {
  brand_name?: string;
  brand_phone?: string;
  brand_whatsapp?: string;
  brand_email?: string;
  brand_instagram?: string;
  brand_address?: string;
  opening_hours?: string;
  announcement_bar?: string;
}

const primaryNavigation = [
  { to: '/', label: 'Home' },
  { to: '/catalog', label: 'Collections' },
  { to: '/services', label: 'Services' },
  { to: '/heritage', label: 'Our Heritage' },
  { to: '/contact', label: 'Showroom' },
];

export default function SiteLayout() {
  const [settings, setSettings] = useState<SiteSettings>({});
  const [rates, setRates] = useState<Rate[] | null>(null);
  const [ratesLoadError, setRatesLoadError] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [ratesChartOpen, setRatesChartOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuCloseRef = useRef<HTMLButtonElement>(null);
  const ratesChartContainerRef = useRef<HTMLDivElement>(null);
  const ratesChartButtonRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const footerEmail = (settings.brand_email || 'deepagold77@gmail.com').trim();
  const openingHours = summarizeShowroomHours(settings.opening_hours || showroomOpeningHours);
  const tickerRates = rates?.filter((rate) => {
    const purity = rate.purity.toLowerCase();
    return !purity.includes('fine silve')
      && !purity.includes('pure silver bar')
      && !purity.includes('sterling silver');
  });
  const chartRateGroups = tickerRates?.reduce((groups, rate) => {
    const unit = rate.purity.toLowerCase().includes('1 kg') ? 'kg' : 'gram';
    const groupKey = `${rate.metal} · ${unit}`;
    groups.set(groupKey, [...(groups.get(groupKey) ?? []), rate]);
    return groups;
  }, new Map<string, Rate[]>());

  useEffect(() => {
    if (!mobileMenuOpen) return;
    if (window.innerWidth > 900) {
      setMobileMenuOpen(false);
      return;
    }

    const bodyOverflow = document.body.style.overflow;
    const documentOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    const closeOnDesktop = () => {
      if (window.innerWidth > 900) setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', closeOnDesktop);
    mobileMenuCloseRef.current?.focus();

    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', closeOnDesktop);
      document.body.style.overflow = bodyOverflow;
      document.documentElement.style.overflow = documentOverflow;
      if (window.innerWidth <= 900) mobileMenuButtonRef.current?.focus();
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!ratesChartOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRatesChartOpen(false);
        ratesChartButtonRef.current?.focus();
      }
    };
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !ratesChartContainerRef.current?.contains(event.target)) {
        setRatesChartOpen(false);
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOnOutsideClick);

    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOnOutsideClick);
    };
  }, [ratesChartOpen]);

  useEffect(() => {
    apiGet<{ settings: SiteSettings }>('/api/settings')
      .then((response) => setSettings(response.settings))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    apiGet<{ rates: Rate[] }>('/api/rates')
      .then((response) => {
        if (active) setRates(response.rates);
      })
      .catch((error: unknown) => {
        console.error('Unable to load current rates for the ticker.', error);
        if (active) setRatesLoadError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const header = document.querySelector('.site-header');
    const heroImage = document.querySelector<HTMLElement>('.hero-image');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let scrollFrame = 0;

    const updateScrollEffects = () => {
      scrollFrame = 0;
      header?.classList.toggle('is-scrolled', window.scrollY > 24);
      if (!reduceMotion && heroImage) {
        heroImage.style.setProperty('--hero-parallax-y', `${Math.min(window.scrollY * 0.12, 48)}px`);
      }
    };
    const onScroll = () => {
      if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateScrollEffects);
    };

    updateScrollEffects();
    window.addEventListener('scroll', onScroll, { passive: true });

    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const onPointerMove = (event: PointerEvent) => {
      if (reduceMotion || !finePointer || !(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>('.button');
      if (!button) return;
      const bounds = button.getBoundingClientRect();
      button.style.setProperty('--magnetic-x', `${((event.clientX - bounds.left) / bounds.width - 0.5) * 6}px`);
      button.style.setProperty('--magnetic-y', `${((event.clientY - bounds.top) / bounds.height - 0.5) * 6}px`);
    };
    const onPointerOut = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>('.button');
      if (button && (!event.relatedTarget || !button.contains(event.relatedTarget as Node))) {
        button.style.removeProperty('--magnetic-x');
        button.style.removeProperty('--magnetic-y');
      }
    };
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerout', onPointerOut);

    return () => {
      window.removeEventListener('scroll', onScroll);
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerout', onPointerOut);
    };
  }, [location.pathname]);

  return (
    <>
      {settings.announcement_bar && <div className="announcement">{settings.announcement_bar}</div>}
      <header className="site-header">
        <Link className="brand" to="/">
          <img className="brand-logo" src="/assets/logo/logo.png" alt="Deepa Gold" />
        </Link>
        <nav aria-label="Primary navigation">
          {primaryNavigation.map(({ to, label }) => (
            <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>
          ))}
        </nav>
        <button
          ref={mobileMenuButtonRef}
          className="mobile-menu-toggle"
          type="button"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </header>
      {tickerRates && tickerRates.length > 0 && (
        <div className="rates-marquee" role="region" aria-label="Current gold and silver rates">
          <div className="rates-marquee-track">
            <div className="rates-marquee-content">
              {[0, 1, 2, 3].map((copyIndex) => (
                <div className="rates-marquee-group" key={`copy-${copyIndex}`} aria-hidden={copyIndex > 0}>
                  <span className="rates-marquee-kicker"><i aria-hidden="true" />Live rates</span>
                  {tickerRates.map((rate) => (
                    <span className="rates-marquee-item" key={rate.id}>
                      <strong>{rate.metal} {rate.purity.replace(/\s*\([^)]*\)/g, '')}</strong>
                      <span className="rates-marquee-price">
                        {rate.rate_per_gram_formatted}
                        <small>/ {rate.purity.toLowerCase().includes('1 kg') ? 'kg' : 'gram'}</small>
                      </span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="rates-marquee-actions" ref={ratesChartContainerRef}>
            <button
              ref={ratesChartButtonRef}
              className="rates-chart-toggle"
              type="button"
              aria-expanded={ratesChartOpen}
              aria-controls="rates-chart-panel"
              onClick={() => setRatesChartOpen((open) => !open)}
            >
              {ratesChartOpen ? 'Hide rates' : 'View rates'}
            </button>
            {ratesChartOpen && (
              <div className="rates-chart-panel" id="rates-chart-panel" role="region" aria-label="Purity rates chart">
                <div className="rates-chart-heading">
                  <div>
                    <span>Live comparison</span>
                    <h2>Purity rates</h2>
                  </div>
                  <button
                    className="rates-chart-close"
                    type="button"
                    aria-label="Close purity rates chart"
                    onClick={() => {
                      setRatesChartOpen(false);
                      ratesChartButtonRef.current?.focus();
                    }}
                  >
                    ×
                  </button>
                </div>
                <p className="rates-chart-note">Rates shown are indicative; amounts may vary at the time of purchase.</p>
                {chartRateGroups && Array.from(chartRateGroups.entries()).map(([groupName, groupRates]) => {
                  return (
                    <section className="rates-chart-group" key={groupName} aria-label={groupName}>
                      <h3>{groupName}</h3>
                      <ul>
                        {groupRates.map((rate) => (
                          <li key={rate.id}>
                            <div className="rates-chart-row">
                              <span>{rate.purity}</span>
                              <strong>{rate.rate_per_gram_formatted}</strong>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {rates && rates.length === 0 && (
        <div className="rates-marquee rates-marquee--status" role="status">Current rates are unavailable.</div>
      )}
      {ratesLoadError && (
        <div className="rates-marquee rates-marquee--status" role="status">Current rates could not be loaded.</div>
      )}
      <button
        className={`mobile-nav-backdrop${mobileMenuOpen ? ' is-open' : ''}`}
        type="button"
        aria-label="Close navigation menu"
        aria-hidden={!mobileMenuOpen}
        disabled={!mobileMenuOpen}
        onClick={() => setMobileMenuOpen(false)}
      />
      <nav
        id="mobile-navigation"
        className={`mobile-nav-drawer${mobileMenuOpen ? ' is-open' : ''}`}
        aria-label="Mobile navigation"
        aria-hidden={!mobileMenuOpen}
        inert={!mobileMenuOpen}
      >
        <div className="mobile-nav-drawer-header">
          <span>Menu</span>
          <button
            ref={mobileMenuCloseRef}
            className="mobile-nav-close"
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {primaryNavigation.map(({ to, label }) => (
          <NavLink key={to} to={to} end={to === '/'} onClick={() => setMobileMenuOpen(false)}>
            {label}
          </NavLink>
        ))}
      </nav>
      <main><div className="page-transition" key={location.pathname}><Outlet /></div></main>
      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand-block">
            <Link className="brand footer-brand" to="/">
              <img className="brand-logo" src="/assets/logo/logo.png" alt="Deepa Gold" />
            </Link>
            <img className="footer-bsi-logo" src="/assets/logo/bsi-logo.png" alt="Bureau of Indian Standards logo" />
            <p>Gold jewellery, services, and collection information from Deepa Gold in Belthangady.</p>
            <div className="footer-brand-links">
              <a className="footer-social-link" href={settings.brand_instagram || 'https://www.instagram.com/deepagold_official?dmpr=Z3hpanFvOHV2NTNs'} target="_blank" rel="noreferrer">
                Instagram <span aria-hidden="true">↗</span>
              </a>
              <Link className="footer-contact-link" to="/contact">Contact us <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <nav className="footer-link-column" aria-label="Footer navigation">
            <h3>Explore</h3>
            <Link to="/catalog">Collections</Link>
            <Link to="/services">Services</Link>
            <Link to="/heritage">Our Heritage</Link>
          </nav>
          <nav className="footer-link-column footer-legal-column" aria-label="Legal navigation">
            <h3>Legal</h3>
            <Link to="/terms-and-conditions">Terms &amp; Conditions</Link>
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/refund-policy">Refund Policy</Link>
          </nav>
          <div className="footer-showroom-column">
            <h3>Showroom</h3>
            <address className="footer-address">{settings.brand_address || '5-6/A, Viva complex, Main road Belthangady, Dakshina Kannada, Karnataka - 574214.'}</address>
            <div className="footer-contact-list">
              <a className="footer-detail" href={`tel:${(settings.brand_phone || '+91 96113 01920').replace(/[^\d+]/g, '')}`}>
                <span>Phone</span>
                <strong>{settings.brand_phone || '+91 96113 01920'}</strong>
              </a>
              <a className="footer-detail" href={`mailto:${footerEmail}`}>
                <span>Email</span>
                <strong>{footerEmail.toLowerCase()}</strong>
              </a>
            </div>
            <div className="footer-hours-block">
              <span>Opening hours</span>
              <p className="opening-hours">{openingHours.map(({ days, time }) => `${days}: ${time}`).join('\n')}</p>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {settings.brand_name || 'Deepa Gold'}. All rights reserved.</span>
          <Link className="footer-admin-link" to="/admin/login">Admin <span aria-hidden="true">↗</span></Link>
        </div>
      </footer>
      <a
        className="whatsapp-link"
        href={`https://wa.me/${(settings.brand_whatsapp || '+919611301920').replace(/\D/g, '')}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Contact us on WhatsApp"
        title="Contact us on WhatsApp"
      >
        <svg className="whatsapp-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 11.8a8.2 8.2 0 0 1-12.1 7.1L3.2 20l1.1-4.8A8.2 8.2 0 1 1 20 11.8Z" />
          <path d="M8.1 8.4c.4-.5 1.1-.6 1.5-.1l1.2 1.5c.3.4.3.8-.1 1.2l-.7.6a8.4 8.4 0 0 0 2.4 2.4l.6-.7c.4-.4.8-.4 1.2-.1l1.5 1.2c.5.4.4 1.1-.1 1.5-.8.7-2 .9-3.2.4-2.3-.9-4.2-2.8-5.1-5.1-.5-1.2-.3-2.4.4-3.2Z" />
        </svg>
        <span className="whatsapp-link-label">WhatsApp</span>
      </a>
    </>
  );
}
