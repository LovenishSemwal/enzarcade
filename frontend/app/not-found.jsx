import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="wrap page">
        <div className="empty">
          <h2>That page does not exist</h2>
          <p style={{ marginBottom: 18 }}>The game may have moved or the link is wrong.</p>
          <Link href="/games" className="btn btn-play">Browse all games</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
