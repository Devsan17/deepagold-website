import { Link } from 'react-router-dom';

type PolicyId = 'privacy' | 'terms' | 'refund';

interface PolicySection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

interface PolicyContent {
  title: string;
  introduction: string;
  sections: PolicySection[];
}

const policies: Record<PolicyId, PolicyContent> = {
  privacy: {
    title: 'Privacy Policy',
    introduction: 'We respect your privacy and take reasonable steps to protect the personal information you share with Deepa Gold.',
    sections: [
      {
        heading: '1. Information We Collect',
        paragraphs: [
          'When you contact us through this website, we may collect your name, phone number, email address, preferred showroom visit date or time, message, and details of the products or services you ask about. If you make a purchase or arrange a service at our showroom, we may also collect information needed to complete that transaction.',
        ],
      },
      {
        heading: '2. How We Use Your Information',
        paragraphs: ['We use the information you provide to:'],
        bullets: [
          'Respond to product, service, and showroom enquiries.',
          'Arrange showroom visits and follow up on requests.',
          'Provide purchases and services you request, where applicable.',
          'Maintain and improve our website and customer experience.',
        ],
      },
      {
        heading: '3. Cookies and Website Use',
        paragraphs: [
          'Our website or its service providers may use cookies or similar browser technologies to support website functions and understand how the site is used. You can manage cookies through your browser settings; disabling them may affect some features.',
        ],
      },
      {
        heading: '4. Marketing Communications',
        paragraphs: [
          'We send promotional communications only where you have chosen to receive them. You may opt out at any time by contacting us using the details below.',
        ],
      },
      {
        heading: '5. Sharing of Information',
        paragraphs: [
          'We do not sell or rent your personal information. We may share it with service providers that help us operate the website, respond to enquiries, or provide a service you have requested, and where disclosure is required by law.',
        ],
      },
      {
        heading: '6. Data Security and Retention',
        paragraphs: [
          'We use reasonable technical and organisational safeguards to protect personal information. We retain information only for as long as needed to respond to you, provide requested services, or meet applicable legal and business requirements.',
        ],
      },
      {
        heading: '7. Your Choices',
        paragraphs: [
          'You may ask us to access, correct, or delete personal information you have provided, subject to applicable legal requirements. Contact us using the details below and tell us how we can assist.',
        ],
      },
      {
        heading: '8. Changes to This Policy',
        paragraphs: [
          'We may update this Privacy Policy from time to time. The “Last updated” date indicates when this page was most recently revised.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    introduction: 'Please read these terms before using this website or arranging a purchase or service with Deepa Gold.',
    sections: [
      {
        heading: '1. Acceptance of Terms',
        paragraphs: [
          'By browsing this website, contacting us, visiting our showroom, or purchasing a product or service from Deepa Gold, you agree to these Terms & Conditions. If you do not agree, please do not use the website or services.',
        ],
      },
      {
        heading: '2. Product Information and Pricing',
        paragraphs: [
          'Product details, images, availability, and prices on this website are provided for general information and may change without notice. Live metal rates and displayed product prices are indicative; the final price, including applicable charges and taxes, will be confirmed by our showroom at the time of purchase.',
        ],
      },
      {
        heading: '3. Enquiries and Purchases',
        paragraphs: [
          'This website allows you to browse products and submit enquiries; submitting an enquiry does not itself create or confirm an order, reserve an item, or set a final price. Purchases and any applicable payment, collection, or delivery arrangements are confirmed separately by the showroom.',
        ],
      },
      {
        heading: '4. Custom Orders and Services',
        paragraphs: [
          'Specifications, pricing, deposits, cancellation terms, and timelines for a custom order or other service will be discussed and confirmed with you before work begins. Handmade items may have minor variations in weight, finish, or detailing.',
        ],
      },
      {
        heading: '5. Product Details and Certification',
        paragraphs: [
          'Purity, hallmark, certification, and other product-specific details are provided with the relevant item or its purchase documentation, where applicable. Please ask our showroom team if you need clarification before purchase.',
        ],
      },
      {
        heading: '6. Website Use',
        paragraphs: [
          'Website content is provided for personal, informational use. You must not misuse the website, interfere with its operation, or copy and use its content in a way that violates applicable law or another party’s rights.',
        ],
      },
      {
        heading: '7. Liability',
        paragraphs: [
          'We take reasonable care to keep website information current, but cannot guarantee that all content is complete, error-free, or continuously available. Nothing in these terms excludes rights or liability that cannot be excluded under applicable law.',
        ],
      },
      {
        heading: '8. Governing Law',
        paragraphs: [
          'These terms are governed by the laws of India. Disputes are subject to the jurisdiction of the courts in Karnataka, subject to applicable law.',
        ],
      },
      {
        heading: '9. Changes to These Terms',
        paragraphs: [
          'We may revise these Terms & Conditions from time to time. The updated version will be posted on this page with a revised “Last updated” date.',
        ],
      },
    ],
  },
  refund: {
    title: 'Refund Policy',
    introduction: 'This policy explains how to ask about a refund or exchange for a purchase made from Deepa Gold.',
    sections: [
      {
        heading: '1. Website Enquiries',
        paragraphs: [
          'This website supports product and showroom enquiries and does not take online orders or payments. An enquiry submitted through the website is not a purchase and does not require a website payment refund.',
        ],
      },
      {
        heading: '2. Showroom Purchases',
        paragraphs: [
          'For a purchase made at our showroom, the terms on your invoice and the purchase terms communicated at the time of sale apply. Please contact the showroom before returning or exchanging an item.',
        ],
      },
      {
        heading: '3. Requesting a Review',
        paragraphs: [
          'Refund or exchange requests are reviewed against the invoice, the condition and type of item, the terms communicated at purchase, and applicable law. Please provide your invoice and explain the issue when you contact us. A request does not automatically qualify for a refund or exchange.',
        ],
      },
      {
        heading: '4. Approved Requests',
        paragraphs: [
          'If a request is approved, our team will confirm the applicable return or exchange steps, refund method, and timing with you. Any specific terms agreed for a custom order or service will also apply.',
        ],
      },
    ],
  },
};

export default function LegalPage({ policy }: { policy: PolicyId }) {
  const content = policies[policy];

  return (
    <section className="page content-page legal-page">
      <div className="page-heading">
        <span>Deepa Gold · Belthangady</span>
        <h1>{content.title}</h1>
        <p>{content.introduction}</p>
      </div>
      <article className="legal-content">
        <p className="legal-updated">Last updated: 30 November 2026</p>
        {content.sections.map((section) => (
          <section className="legal-section" key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {section.bullets && (
              <ul>
                {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            )}
          </section>
        ))}
        <section className="legal-section">
          <h2>Contact Deepa Gold</h2>
          <p>
            For questions about this policy, email <a href="mailto:deepagold77@gmail.com">deepagold77@gmail.com</a>
            {' '}or call <a href="tel:+919611301920">+91 96113 01920</a>. You can also <Link to="/contact">contact our showroom</Link>.
          </p>
        </section>
      </article>
    </section>
  );
}
