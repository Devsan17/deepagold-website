import { jewelImage } from '../site-images';

export default function HeritagePage() {
  return (
    <section className="page content-page heritage-page">
      <div className="page-heading">
        <span>Deepa Gold · Belthangady</span>
        <h1>Trust, Purity & Craftsmanship Since 2010</h1>
        <p>Authentic gold jewellery and heartfelt customer relationships, built one generation at a time.</p>
      </div>
      <div className="heritage-intro">
        <div>
          <span className="eyebrow">Company Background and Growth</span>
          <h2>Rooted in Belthangady, trusted across generations</h2>
          <p>From its inception, Deepa Gold has followed a simple philosophy: offer pure, authentic gold jewellery that celebrates tradition while embracing contemporary designs. Under the leadership of Mr. B. Naresh V. Baliga, the brand has grown organically through lasting relationships, transparent practices, ethical sourcing, and uncompromising quality.</p>
          <p>Located in the heart of Belthangady, Deepa Gold serves generations of families with honesty, personalized service, and timeless designs. We stay true to our roots while evolving with modern tastes—creating lasting value, memories, and relationships.</p>
          <div className="heritage-stats">
            <div><strong>2010</strong><span>Year Established</span></div>
            <div><strong>8,000+</strong><span>Happy Customers</span></div>
          </div>
        </div>
        <img src={jewelImage(2)} alt="Gold jewellery from Deepa Gold in Belthangady" />
      </div>

      <section className="heritage-copy">
        <span className="eyebrow">Company History</span>
        <h2>A modest beginning in 2010</h2>
        <p>Deepa Gold was founded in 2010 by Mr. B. Naresh V. Baliga, an entrepreneur from Bantwal, with a dream to build a jewellery brand rooted in trust, purity, and craftsmanship. What began as a modest venture in Belthangady has grown into a name associated with quality gold jewellery and customer confidence.</p>
        <p>With deep respect for cultural values and a keen understanding of customer preferences, Deepa Gold creates jewellery for life’s most cherished moments.</p>
      </section>

      <section className="purity-panel">
        <div className="section-heading">
          <span>Achievements and Experience</span>
          <h2>Built on experience, earned through trust</h2>
        </div>
        <div className="purity-grid">
          <article><span>✧</span><h3>45+ Years of Industry Mastery</h3><p>Founder B. Naresh V. Baliga brings three decades of retail jewellery experience, product knowledge, market insight, and quality assurance.</p></article>
          <article><span>◇</span><h3>8,000+ Happy Customers</h3><p>A loyal community of patrons and multi-generational families trusts Deepa Gold for weddings, festivals, and everyday elegance.</p></article>
          <article><span>↻</span><h3>16-Year Legacy of Trust</h3><p>Since 2010, we have served Belthangady with consistent excellence, ethical business standards, and no compromise on gold purity.</p></article>
        </div>
      </section>

      <section className="purity-panel heritage-values">
        <div className="section-heading">
          <span>What Guides Us</span>
          <h2>Our Vision and Mission</h2>
        </div>
        <div className="purity-grid vision-mission-grid">
          <article><h3>Our Vision</h3><p>To be the region’s most trusted and admired jewellery destination, celebrated across generations for uncompromising purity, timeless artistry, and heartfelt customer relationships.</p></article>
          <article><h3>Our Mission</h3><p>To craft and deliver authentic, high-quality gold jewellery through ethical practices and transparent dealings—turning every purchase into a lasting memory and every customer into a lifelong patron.</p></article>
        </div>
      </section>
    </section>
  );
}
