import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import AppProviders from '@/context/AppProviders';

export const metadata = {
  title: 'Enz Arcade — Indie Games, Jams & Dev Community',
  description: 'Discover thousands of indie games from solo devs and small studios. Build, share and play.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AppProviders>
          <Navbar />
          <main id="app">{children}</main>
          <Footer />
        </AppProviders>
      </body>
    </html>
  );
}
