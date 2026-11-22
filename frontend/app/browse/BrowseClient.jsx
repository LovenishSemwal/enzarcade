'use client';
import { useState, useMemo, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import GameCard from '@/components/GameCard';
import { platIcon } from '@/lib/constants';

export default function BrowseClient({ allGames, categories, developers }) {
  const sp = useSearchParams();
  const router = useRouter();

  const [genre, setGenre] = useState(sp.get('genre') || '');
  const [price, setPrice] = useState('');
  const [sort, setSort] = useState(sp.get('sort') || 'featured');
  const [q, setQ] = useState(sp.get('q') || '');
  const [platforms, setPlatforms] = useState(new Set());
  const [tags, setTags] = useState(new Set());

  useEffect(() => {
    setGenre(sp.get('genre') || '');
    setSort(sp.get('sort') || 'featured');
    setQ(sp.get('q') || '');
  }, [sp]);

  const genreCounts = useMemo(() => {
    const m = {};
    allGames.forEach((g) => { m[g.genre] = (m[g.genre] || 0) + 1; });
    return m;
  }, [allGames]);

  const topTags = useMemo(() => {
    const m = {};
    allGames.forEach((g) => g.tags.forEach((t) => { m[t] = (m[t] || 0) + 1; }));
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [allGames]);

  const list = useMemo(() => {
    let L = [...allGames];
    if (genre) L = L.filter((g) => g.genre === genre);
    if (price === 'free') L = L.filter((g) => g.price === 0 && !g.payWhat);
    if (price === 'paid') L = L.filter((g) => g.price > 0);
    if (price === 'pwyw') L = L.filter((g) => g.payWhat);
    if (platforms.size) L = L.filter((g) => [...platforms].every((p) => g.platforms.includes(p)));
    if (tags.size) L = L.filter((g) => [...tags].every((t) => g.tags.includes(t)));
    if (q) {
      const needle = q.toLowerCase();
      L = L.filter((g) => (g.title + ' ' + g.tags.join(' ') + ' ' + g.genre).toLowerCase().includes(needle));
    }
    if (sort === 'new') L.sort((a, b) => (b.new ? 1 : 0) - (a.new ? 1 : 0));
    else if (sort === 'hot') L.sort((a, b) => b.reviews - a.reviews);
    else if (sort === 'top') L.sort((a, b) => b.rating - a.rating);
    else if (sort === 'price-asc') L.sort((a, b) => a.price - b.price);
    else if (sort === 'price-desc') L.sort((a, b) => b.price - a.price);
    else L.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    return L;
  }, [allGames, genre, price, sort, q, platforms, tags]);

  const togglePlatform = (p) => {
    const n = new Set(platforms);
    n.has(p) ? n.delete(p) : n.add(p);
    setPlatforms(n);
  };
  const toggleTag = (t) => {
    const n = new Set(tags);
    n.has(t) ? n.delete(t) : n.add(t);
    setTags(n);
  };
  const reset = () => {
    setGenre(''); setPrice(''); setSort('featured'); setQ('');
    setPlatforms(new Set()); setTags(new Set());
  };

  return (
    <div className="container" style={{ padding: '30px 0 60px' }}>
      <div className="breadcrumb">
        <a onClick={() => router.push('/')}>Home</a><span className="sep">›</span>Browse games
      </div>
      <div className="section-head">
        <div><h2><span className="emoji">🎮</span> Browse Games</h2><p>{list.length} games match your filters</p></div>
      </div>
      <div className="browse-layout">
        <aside className="filter-panel">
          <div className="filter-group">
            <h4>Genre</h4>
            <label className="filter-opt">
              <input type="radio" name="genre" checked={!genre} onChange={() => setGenre('')} /> All genres
              <span className="count">{allGames.length}</span>
            </label>
            {categories.map((c) => (
              <label className="filter-opt" key={c.name}>
                <input type="radio" name="genre" checked={genre === c.name} onChange={() => setGenre(c.name)} />
                {c.icon} {c.name} <span className="count">{genreCounts[c.name] || 0}</span>
              </label>
            ))}
          </div>
          <div className="filter-group">
            <h4>Price</h4>
            <div className="price-chips">
              {['', 'free', 'paid', 'pwyw'].map((p) => (
                <div key={p || 'any'}
                  className={`price-chip ${price === p ? 'active' : ''}`}
                  onClick={() => setPrice(p)}
                >{p === '' ? 'Any' : p === 'free' ? 'Free' : p === 'paid' ? 'Paid' : 'PWYW'}</div>
              ))}
            </div>
          </div>
          <div className="filter-group">
            <h4>Platform</h4>
            {['win', 'mac', 'linux', 'web', 'android'].map((p) => (
              <label key={p} className="filter-opt">
                <input type="checkbox" checked={platforms.has(p)} onChange={() => togglePlatform(p)} />
                {platIcon(p)} {p === 'win' ? 'Windows' : p === 'mac' ? 'macOS' : p === 'linux' ? 'Linux' : p === 'web' ? 'Browser' : 'Android'}
              </label>
            ))}
          </div>
          <div className="filter-group">
            <h4>Popular Tags</h4>
            <div className="price-chips">
              {topTags.map(([t]) => (
                <div key={t}
                  className={`price-chip ${tags.has(t) ? 'active' : ''}`}
                  onClick={() => toggleTag(t)}
                >{t}</div>
              ))}
            </div>
          </div>
          <button className="btn btn-ghost" style={{ width: '100%' }} onClick={reset}>Reset filters</button>
        </aside>

        <div>
          <div className="browse-toolbar">
            <span className="count">Showing <b>{list.length}</b> of {allGames.length} games</span>
            <div style={{ display: 'flex', gap: 10 }}>
              <select className="sort-select" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="featured">Featured</option>
                <option value="new">Newest</option>
                <option value="hot">Trending</option>
                <option value="top">Top rated</option>
                <option value="price-asc">Price: Low to high</option>
                <option value="price-desc">Price: High to low</option>
              </select>
            </div>
          </div>
          {list.length ? (
            <div className="games-grid cols-4">
              {list.map((g) => <GameCard key={g.id} game={g} developers={developers} />)}
            </div>
          ) : (
            <div className="empty">
              <div className="em">🫙</div>
              <b>No games match your filters</b><br />
              <small>Try widening your search.</small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
