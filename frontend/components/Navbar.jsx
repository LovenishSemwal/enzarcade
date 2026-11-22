'use client';
import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useCart, useToast, useAuth } from '@/context/AppProviders';
import LoginModal from './LoginModal';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { cart } = useCart();
  const { showToast } = useToast();
  const { user, setUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [login, setLogin] = useState({ open: false, mode: 'login' });
  const [search, setSearch] = useState('');

  const links = [
    { href: '/', label: 'Discover', match: (p) => p === '/' },
    { href: '/browse', label: 'Browse', match: (p) => p.startsWith('/browse') },
    { href: '/jams', label: 'Jams', match: (p) => p.startsWith('/jam') },
    { href: '/community', label: 'Community', match: (p) => p.startsWith('/community') },
    { href: '/dashboard', label: 'Developers', match: (p) => p.startsWith('/dashboard') },
  ];

  const go = (href) => { router.push(href); setMobileOpen(false); };
  const onSearch = (e) => {
    if (e.key === 'Enter' && search.trim()) {
      router.push(`/browse?q=${encodeURIComponent(search.trim())}`);
    }
  };

  const openCart = () => {
    if (!cart.length) return showToast('Your cart is empty');
    showToast(`🛒 ${cart.length} item${cart.length === 1 ? '' : 's'} in cart (checkout coming soon)`);
  };

  return (
    <>
      <nav className="navbar">
        <div className="container nav-inner">
          <a className="logo" onClick={() => go('/')}>
            <span className="logo-mark">E</span>
            <span className="logo-text"><b>Enz Arcade</b><small>by enzdevelopers</small></span>
          </a>
          <div className="nav-links">
            {links.map((l) => (
              <a key={l.href} className={`nav-link ${l.match(pathname) ? 'active' : ''}`} onClick={() => go(l.href)}>
                {l.label}
              </a>
            ))}
          </div>
          <div className="search-wrap">
            <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.5" y2="16.5" />
            </svg>
            <input
              className="search-input"
              placeholder="Search games, jams, developers…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={onSearch}
            />
          </div>
          <div className="nav-actions">
            <button className="icon-btn" title="Wishlist" onClick={() => showToast('Wishlist coming soon')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </button>
            <button className="icon-btn" title="Cart" onClick={openCart}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              {cart.length > 0 && <span className="badge">{cart.length}</span>}
            </button>
            {user ? (
              <>
                <span className="btn btn-ghost">👤 {user.name}</span>
                <button className="btn btn-outline" onClick={() => setUser(null)}>Logout</button>
              </>
            ) : (
              <>
                <button className="btn btn-ghost" onClick={() => setLogin({ open: true, mode: 'login' })}>Log In</button>
                <button className="btn btn-primary" onClick={() => setLogin({ open: true, mode: 'register' })}>
                  + Join Free
                </button>
              </>
            )}
            <button className="icon-btn hamburger" onClick={() => setMobileOpen(true)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>
        </div>
      </nav>

      <div className={`mobile-menu ${mobileOpen ? 'open' : ''}`}>
        <div className="panel">
          <button className="icon-btn close" onClick={() => setMobileOpen(false)}>✕</button>
          <div className="logo" style={{ marginBottom: 10 }}>
            <span className="logo-mark">E</span>
            <span className="logo-text"><b>Enz Arcade</b></span>
          </div>
          <a className="mlink" onClick={() => go('/')}>🏠 Discover</a>
          <a className="mlink" onClick={() => go('/browse')}>🎮 Browse</a>
          <a className="mlink" onClick={() => go('/jams')}>🔥 Jams</a>
          <a className="mlink" onClick={() => go('/community')}>💬 Community</a>
          <a className="mlink" onClick={() => go('/dashboard')}>⚙️ Developer Dashboard</a>
          <a className="mlink" onClick={() => go('/upload')}>📤 Upload Game</a>
        </div>
      </div>

      <LoginModal open={login.open} mode={login.mode} onClose={() => setLogin({ open: false, mode: 'login' })} />
    </>
  );
}
