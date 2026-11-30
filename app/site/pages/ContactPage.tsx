import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../api';
import { shopImage } from '../site-images';
import { showroomOpeningHours, summarizeShowroomHours } from '../site-content';

interface Settings {
  brand_address?: string;
  brand_phone?: string;
  brand_email?: string;
  brand_instagram?: string;
  opening_hours?: string;
}

export default function ContactPage() {
  const [settings, setSettings] = useState<Settings>({});
  const [status, setStatus] = useState('');
  const [form, setForm] = useState({
    name: '', phone: '', email: '', date: '', time: '', message: '', type: 'showroom_visit',
  });
  const openingHours = summarizeShowroomHours(settings.opening_hours || showroomOpeningHours);
  const phone = settings.brand_phone || '9611301920';
  const phoneDigits = phone.replace(/\D/g, '');
  const phoneHref = `+${phoneDigits.startsWith('91') ? phoneDigits : `91${phoneDigits}`}`;
  const phoneDisplay = phoneDigits.length === 10
    ? `+91 ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`
    : phone;
  const email = (settings.brand_email || 'deepagold77@gmail.com').trim();
  const emailDisplay = email.toLowerCase();
  const instagramUrl = settings.brand_instagram || 'https://www.instagram.com/deepagold_official?dmpr=Z3hpanFvOHV2NTNs';
  const address = settings.brand_address || '5-6/A, Viva complex, Main road Belthangady, Dakshina Kannada, Karnataka - 574214.';
  const showroomMapUrl = 'https://www.google.com/maps/place/deepa+gold+belthangady/data=!4m2!3m1!1s0x3ba4b6e5066a41d3:0x5681a6a5cd1686bb?sa=X&ved=1t:242&ictx=111';
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`Deepa Gold, ${address}`)}&output=embed`;

  useEffect(() => {
    apiGet<{ settings: Settings }>('/api/settings')
      .then((result) => setSettings(result.settings))
      .catch(() => undefined);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStatus('Sending your request...');
    try {
      const result = await apiPost<{ message: string }>('/api/inquiries', form);
      setStatus(result.message);
      setForm({ name: '', phone: '', email: '', date: '', time: '', message: '', type: 'showroom_visit' });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not submit your request.');
    }
  }

  return (
    <section className="page content-page contact-page">
      <section className="showroom-hero" aria-labelledby="showroom-title">
        <div className="showroom-hero-copy">
          <span className="eyebrow">Showroom · Belthangady</span>
          <h1 id="showroom-title">Visit Deepa Gold</h1>
          <p>Explore our jewellery in person at our Belthangady showroom.</p>
          <div className="showroom-hero-actions">
            <a className="button primary" href="#showroom-map">Get directions</a>
            <a className="showroom-secondary-link" href="#showroom-enquiry">Plan your visit <span aria-hidden="true">→</span></a>
          </div>
        </div>
        <figure className="showroom-hero-image">
          <img src={shopImage(1)} alt="Deepa Gold showroom" fetchPriority="high" />
          <figcaption><span>Visit us in</span><strong>Belthangady, Karnataka</strong></figcaption>
        </figure>
      </section>
      <section className="contact-channel-grid" aria-label="Contact Deepa Gold">
        <a className="contact-channel" href={`tel:${phoneHref}`}>
          <span>Phone</span>
          <strong>{phoneDisplay}</strong>
          <small>Call the showroom <i aria-hidden="true">↗</i></small>
        </a>
        <a className="contact-channel" href={`mailto:${email}`}>
          <span>Email</span>
          <strong>{emailDisplay}</strong>
          <small>Send us an email <i aria-hidden="true">↗</i></small>
        </a>
        <a className="contact-channel" href={instagramUrl} target="_blank" rel="noreferrer">
          <span>Instagram</span>
          <strong>@deepagold_official</strong>
          <small>Follow Deepa Gold <i aria-hidden="true">↗</i></small>
        </a>
      </section>
      <div className="contact-grid">
        <aside className="contact-card">
          <span className="eyebrow">Find us</span>
          <h2>Address &amp; hours</h2>
          <div className="contact-location-details">
            <div className="contact-location-address">
              <span className="contact-detail-label">Address</span>
              <address>{address}</address>
            </div>
            <div className="contact-location-hours">
              <span className="contact-detail-label">Opening hours</span>
              <ul className="opening-hours-list">
                {openingHours.map(({ days, time }) => (
                  <li key={days}><span>{days}</span><span>{time}</span></li>
                ))}
              </ul>
            </div>
          </div>
          <p className="security-note">For directions or product enquiries, contact our showroom team.</p>
        </aside>
        <form id="showroom-enquiry" className="inquiry-form contact-form" onSubmit={submit}>
          <span className="eyebrow">Get in touch</span>
          <h2>Plan your visit</h2>
          <p>Leave your details and our team will get back to you.</p>
          <div className="form-grid">
            <label className="contact-field">
              <span>Full name <i>*</i></span>
              <input autoComplete="name" required placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="contact-field">
              <span>Phone number <i>*</i></span>
              <input autoComplete="tel" required type="tel" placeholder="+91" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <label className="contact-field">
              <span>Preferred date</span>
              <input type="date" min={new Date().toISOString().slice(0, 10)} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </label>
            <label className="contact-field">
              <span>Preferred time</span>
              <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </label>
            <label className="contact-field full-width">
              <span>Email address</span>
              <input autoComplete="email" type="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
            <label className="contact-field full-width">
              <span>How can we help?</span>
              <textarea rows={4} placeholder="Tell us what you are looking for" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            </label>
          </div>
          <button className="button primary" type="submit">Send Enquiry</button>
          {status && <p role="status">{status}</p>}
        </form>
      </div>
      <section id="showroom-map" className="showroom-map-section" aria-labelledby="showroom-map-title">
        <div className="showroom-map-heading">
          <div>
            <span className="eyebrow">Find your way</span>
            <h2 id="showroom-map-title">Find us on the map</h2>
          </div>
          <a className="button secondary showroom-map-link" href={showroomMapUrl} target="_blank" rel="noreferrer">
            Open in Google Maps <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="showroom-map-frame">
          <iframe
            title="Deepa Gold Belthangady on Google Maps"
            src={mapEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </section>
      <section className="contact-showroom-gallery" aria-labelledby="showroom-gallery-title">
        <div className="section-heading">
          <span>Visit Deepa Gold</span>
          <h2 id="showroom-gallery-title">Our Showroom</h2>
        </div>
        <div className="showroom-gallery-grid">
          {[0, 2, 4, 6].map((index) => (
            <img key={index} src={shopImage(index)} alt={`Deepa Gold showroom view ${index + 1}`} loading="lazy" />
          ))}
        </div>
      </section>
    </section>
  );
}
