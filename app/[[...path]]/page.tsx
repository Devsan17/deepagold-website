'use client';

import dynamic from 'next/dynamic';

const ClientApp = dynamic(() => import('../site/NextClientApp'), {
  ssr: false,
  loading: () => <p className="status-message">Loading Deepa Gold…</p>,
});

export default function Page() {
  return <ClientApp />;
}
