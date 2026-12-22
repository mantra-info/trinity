import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
import './globals.css';

// Display serif for headings and figures; Manrope carries body text and the interface.
const serif = Cormorant_Garamond({ subsets: ['latin'], variable: '--font-serif', display: 'swap', weight: ['500', '600'] });
const sans = Manrope({ subsets: ['latin'], variable: '--font-sans', display: 'swap', weight: ['400', '500', '600', '700'] });

export const metadata: Metadata = {
  title: '3 & 4 BHK apartments in Kakkanad and Kundannoor | Trinity Builders',
  description:
    'Compare Trinity Nova in Kakkanad and Trinity Lakeview in Kundannoor, Kochi: 3 and 4 BHK floor plans, saleable areas, amenities and site visits.',
  robots: process.env.SITE_PUBLIC === 'true' ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FAF8F4',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${serif.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
