import Link from 'next/link';
import BrandMark from './BrandMark';
import CookieSettings from './CookieSettings';
import { getGenres } from '@/lib/api';

export default async function Footer() {
  const genres = (await getGenres()).filter((g) => g.count > 0).slice(0, 5);
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Link href="/" className="brand"><BrandMark />Enz Arcade</Link>
            <p>Original games that run in your browser. Free to play, with nothing to install.</p>
          </div>
          <nav aria-label="Play">
            <h2>Play</h2>
            <ul>
              <li><Link href="/games">All games</Link></li>
              {genres.map((g) => <li key={g.slug}><Link href={`/games/${g.slug}`}>{g.name} games</Link></li>)}
            </ul>
          </nav>
          <nav aria-label="Company">
            <h2>Enz Arcade</h2>
            <ul>
              <li><Link href="/about">About</Link></li>
              <li><Link href="/contact">Contact</Link></li>
            </ul>
          </nav>
          <nav aria-label="Legal">
            <h2>Legal</h2>
            <ul>
              <li><Link href="/privacy">Privacy</Link></li>
              <li><Link href="/terms">Terms</Link></li>
              <li><CookieSettings /></li>
            </ul>
          </nav>
        </div>
        <p className="footer-base">© {new Date().getFullYear()} Enz Arcade</p>
      </div>
    </footer>
  );
}
