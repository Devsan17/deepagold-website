import type { Metadata, Viewport } from 'next';
import './site/styles.css';

export const metadata: Metadata = {
  title: 'Deepa Gold',
  icons: {
    icon: '/assets/logo/logo.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#171512',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=DM+Sans:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
