'use client';
import { useRouter } from 'next/navigation';
import GameCard from '@/components/GameCard';
import JamCard from '@/components/JamCard';
import CatCard from '@/components/CatCard';
import ThreadRow from '@/components/ThreadRow';
import { COLORS } from '@/lib/constants';

export default function HomeClient({ games, jams, developers, categories, threads }) {
  const router = useRouter();
  const featured = games.filter((g) => g.featured);
  const fresh = games.filter((g) => g.new);
  const hot = games.filter((g) => g.hot);
  const liveJams = jams.filter((j) => j.status === 'live' || j.status === 'voting').slice(0, 3);

  const EmptyGames = ({ msg }) => (
    <div className="empty" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14 }}>
      <div className="em">🎮</div>
      <b>{msg || 'No games yet'}</b><br />
      <small>Be the first to upload — the platform is yours.</small>
      <div style={{ marginTop: 14 }}>
        <button className="btn btn-primary" onClick={() => router.push('/upload')}>📤 Upload a Game</button>
      </div>
    </div>
  );

  return (
    <>
      {/* HERO */}
      <section className="hero container">
        <div className="hero-grid">
          <div>
            <span className="hero-pill">
              <span className="dot">🎮</span>Fresh platform · Upload your first game
            </span>
            <h1>Where <span className="accent">indie games</span><br />come alive.</h1>
            <p className="lead">
              Discover indie games from solo developers and small studios. Join game jams, ship your own builds in minutes, and become part of a passionate community of creators.
            </p>
            <div className="hero-cta">
              <button className="btn btn-primary btn-lg" onClick={() => router.push('/upload')}>📤 Upload your game</button>
              <button className="btn btn-outline btn-lg" onClick={() => router.push('/browse')}>Browse →</button>
            </div>
            <div className="hero-stats">
              <div className="hero-stat"><b>{games.length}</b><span>Games</span></div>
              <div className="hero-stat"><b>{developers.length}</b><span>Developers</span></div>
              <div className="hero-stat"><b>{jams.length}</b><span>Live Jams</span></div>
            </div>
          </div>
          <div className="hero-art">
            <div className="hero-card hero-card-1" style={{ background: 'var(--grad-hero)' }} />
            <div className="hero-card hero-card-2" style={{ background: 'var(--grad-accent)' }} />
            <div className="hero-card hero-card-3" style={{ background: 'var(--grad-orange)' }} />
          </div>
        </div>
      </section>

      {/* FEATURED — only if any */}
      {featured.length > 0 && (
        <section className="block container">
          <div className="section-head">
            <div><h2><span className="emoji">✨</span> Featured Games</h2></div>
            <a className="more" onClick={() => router.push('/browse')}>See all →</a>
          </div>
          <div className="games-grid cols-4">
            {featured.map((g) => <GameCard key={g.id} game={g} developers={developers} />)}
          </div>
        </section>
      )}

      {/* ALL GAMES (or empty state) */}
      <section className="block container">
        <div className="section-head">
          <div><h2><span className="emoji">🎮</span> All Games</h2><p>Everything uploaded to Enz Arcade</p></div>
          {games.length > 0 && <a className="more" onClick={() => router.push('/browse')}>Browse all →</a>}
        </div>
        {games.length ? (
          <div className="games-grid cols-4">
            {games.map((g) => <GameCard key={g.id} game={g} developers={developers} />)}
          </div>
        ) : (
          <EmptyGames />
        )}
      </section>

      {/* CATEGORIES — only show categories that have uploaded games */}
      {categories.filter((c) => c.count > 0).length > 0 && (
        <section className="block container">
          <div className="section-head">
            <div><h2><span className="emoji">🎯</span> Browse by Genre</h2></div>
          </div>
          <div className="cat-grid">
            {categories.filter((c) => c.count > 0).map((c) => <CatCard key={c.name} cat={c} />)}
          </div>
        </section>
      )}

      {/* JAMS */}
      {liveJams.length > 0 && (
        <section className="block container">
          <div className="section-head">
            <div><h2><span className="emoji">🔥</span> Live & Upcoming Jams</h2></div>
            <a className="more" onClick={() => router.push('/jams')}>All jams →</a>
          </div>
          <div className="jams-grid">
            {liveJams.map((j) => <JamCard key={j.id} jam={j} />)}
          </div>
        </section>
      )}

      {/* AD / JAM BANNER */}
      <div className="container">
        <div className="ad-banner">
          <div>
            <h3>Got a game? Upload in seconds 🚀</h3>
            <p>No signup walls, no gatekeeping · Keep 100% of your downloads</p>
          </div>
          <button className="btn btn-lg" onClick={() => router.push('/upload')}>Upload →</button>
        </div>
      </div>

      {/* DEVELOPERS — only if any */}
      {developers.length > 0 && (
        <section className="block container">
          <div className="section-head"><div><h2><span className="emoji">👥</span> Developers</h2></div></div>
          <div className="cat-grid">
            {developers.slice(0, 8).map((d, i) => (
              <div
                key={d.id}
                className="cat-card"
                style={{ '--grad': COLORS[(d.name?.length || 1) % COLORS.length][0] }}
                onClick={() => router.push(`/dev/${d.id}`)}
              >
                <div className={`avatar v${((d.name?.length || 1) % 5) + 1}`} style={{ width: 48, height: 48, fontSize: 18, marginBottom: 6 }}>
                  {d.avatar}
                </div>
                <div className="cat-name">{d.name}</div>
                <div className="cat-count">{d.games} game{d.games === 1 ? '' : 's'}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* THREADS — only if any */}
      {threads.length > 0 && (
        <section className="block container">
          <div className="section-head">
            <div><h2><span className="emoji">💬</span> From the Community</h2></div>
            <a className="more" onClick={() => router.push('/community')}>All threads →</a>
          </div>
          {threads.slice(0, 4).map((t, i) => <ThreadRow key={i} thread={t} developers={developers} />)}
        </section>
      )}
    </>
  );
}
