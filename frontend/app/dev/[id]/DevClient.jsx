'use client';
import { useRouter } from 'next/navigation';
import GameCard from '@/components/GameCard';
import { useToast } from '@/context/AppProviders';

export default function DevClient({ data, developers }) {
  const router = useRouter();
  const { showToast } = useToast();
  const { developer: d, games } = data;

  return (
    <div className="container" style={{ padding: '30px 0 60px' }}>
      <div className="breadcrumb">
        <a onClick={() => router.push('/')}>Home</a><span className="sep">›</span>Developers<span className="sep">›</span>{d.name}
      </div>
      <div className="dev-hero">
        <div className="dev-avatar">{d.avatar}</div>
        <div className="dev-info">
          <h2>{d.name}</h2>
          <div className="meta">{d.bio}{d.loc ? ' · 📍 ' + d.loc : ''}</div>
        </div>
        <div className="dev-stats">
          <div className="stat"><b>{d.games}</b><span>Games</span></div>
          <div className="stat"><b>{d.followers}</b><span>Followers</span></div>
          <div className="stat">
            <button className="btn btn-primary" onClick={() => showToast(`Following ${d.name} ✓`)}>+ Follow</button>
          </div>
        </div>
      </div>
      <div className="section-head"><div><h2 style={{ fontSize: 20 }}>Games</h2></div></div>
      {games.length ? (
        <div className="games-grid cols-4">
          {games.map((g) => <GameCard key={g.id} game={g} developers={developers} />)}
        </div>
      ) : (
        <div className="empty"><div className="em">🎮</div><b>No games yet</b></div>
      )}
    </div>
  );
}
