'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import BrandMark from './BrandMark';

export default function Navbar() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const cur = (href, exact) => ((exact ? path === href : path.startsWith(href)) ? 'page' : undefined);
  // On the home page the header floats over the hero video until you scroll.
  const over = path === '/' && !scrolled;
  return (
    <header className={`site-header${over ? ' over' : ''}`}>
      <div className="wrap header-row">
        <Link href="/" className="brand" aria-label="Enz Arcade home">
          <BrandMark />
          Enz Arcade
        </Link>
        <nav className="nav" aria-label="Main">
          <Link href="/" aria-current={cur('/', true)}>Home</Link>
          <Link href="/games" aria-current={cur('/games')}>Games</Link>
        </nav>
        <form className="search" action="/games" role="search">
          <label className="sr-only" htmlFor="q">Search games</label>
          <input id="q" name="q" type="search" placeholder="Search games" autoComplete="off" />
        </form>
      </div>
    </header>
  );
}
