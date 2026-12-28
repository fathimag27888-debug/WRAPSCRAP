import React from 'react';
import Script from 'next/script';
import type { Metadata, Viewport } from 'next';
import { Providers } from '../components/Providers';
import { Navbar } from '../components/Navbar';
import { MobileNav } from '../components/MobileNav';
import { Footer } from '../components/Footer';
import './globals.css';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'WRAPSCRAP — Turn Your Waste Into Worth',
    template: '%s · WRAPSCRAP',
  },
  description:
    'Sell your scrap, schedule doorstep collection and make recycling effortless with WRAPSCRAP — India’s smart doorstep recycling and waste collection marketplace.',
  keywords: [
    'scrap pickup',
    'doorstep waste collection',
    'sell scrap online',
    'recycling marketplace',
    'e-waste pickup',
    'newspaper scrap',
    'WRAPSCRAP',
  ],
  openGraph: {
    title: 'WRAPSCRAP — Turn Your Waste Into Worth',
    description:
      'Sell your scrap, schedule doorstep collection and make recycling effortless with WRAPSCRAP.',
    url: SITE_URL,
    siteName: 'WRAPSCRAP',
    type: 'website',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WRAPSCRAP — Turn Your Waste Into Worth',
    description: 'India’s smart doorstep recycling and waste collection marketplace.',
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#0B6B43',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <style>{`:root{--font-inter:'Inter';--font-jakarta:'Plus Jakarta Sans'}`}</style>
      </head>
      <body>
        <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
        <Providers>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1 pb-20 md:pb-0">{children}</main>
            <Footer />
            <MobileNav />
          </div>
        </Providers>
      </body>
    </html>
  );
}
