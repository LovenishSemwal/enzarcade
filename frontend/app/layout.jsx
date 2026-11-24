import { Barlow, Barlow_Condensed } from 'next/font/google';
import './globals.css';
import { SITE_URL, SITE_NAME } from '@/lib/site';
import { getSettings } from '@/lib/api';
import AdsProvider from '@/components/AdsProvider';

const display = Barlow_Condensed({ subsets: ['latin'], variable: '--f-display', weight: ['700', '800'], display: 'swap' });
const body = Barlow({ subsets: ['latin'], variable: '--f-body', weight: ['400', '500', '600', '700'], display: 'swap' });

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: free browser games you can play instantly`, template: `%s | ${SITE_NAME}` },
  description: 'Play free browser games on desktop and mobile. No download, no sign-up. New games added regularly.',
  applicationName: SITE_NAME,
  openGraph: { siteName: SITE_NAME, type: 'website', locale: 'en_US', images: [{ url: '/og.jpg', width: 1200, height: 630, alt: SITE_NAME }] },
  twitter: { card: 'summary_large_image' },
};

export const viewport = { themeColor: '#090d16', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }) {
  const settings = await getSettings();
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <AdsProvider settings={settings}>{children}</AdsProvider>
      </body>
    </html>
  );
}
