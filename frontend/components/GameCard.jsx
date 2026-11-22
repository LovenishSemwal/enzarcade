'use client';
import { useRouter } from 'next/navigation';
import Art from './Art';
import { EMOJI_BY_GENRE, priceStr } from '@/lib/constants';
import { useCart } from '@/context/AppProviders';

export default function GameCard({ game, developers = [] }) {
  const router = useRouter();
  const { addToCart } = useCart();
  const dev = developers.find((d) => d.id === game.dev) || { name: game.devName || game.dev };
  const rating = typeof game.rating === 'number' ? game.rating : 0;
  const reviews = typeof game.reviews === 'number' ? game.reviews : 0;

  return (
    <div className="game-card" onClick={() => router.push(`/game/${game.id}`)}>
      <div className="game-thumb">
        <Art game={game} />
        <div className="overlay">
          <div className="game-tags-overlay">
            {game.hot && <span className="chip hot">🔥 Hot</span>}
            {game.new && <span className="chip new">NEW</span>}
          </div>
          <button
            className="btn btn-sm btn-primary"
            onClick={(e) => { e.stopPropagation(); addToCart(game.id); }}
          >
            + Add
          </button>
        </div>
      </div>
      <div className="game-body">
        <div className="game-title">{game.title}</div>
        <div className="game-meta">
          <span>{EMOJI_BY_GENRE[game.genre] || ''} {game.genre}</span>
          <span>•</span>
          <a
            className="dev"
            onClick={(e) => { e.stopPropagation(); router.push(`/dev/${game.dev}`); }}
          >
            {dev.name}
          </a>
        </div>
        {game.tags?.length ? (
          <div className="game-tags">
            {game.tags.slice(0, 3).map((t) => <span key={t} className="tag">{t}</span>)}
          </div>
        ) : null}
        <div className="game-foot">
          <span className={`game-price ${game.price === 0 ? 'free' : ''}`}>{priceStr(game)}</span>
          {reviews > 0 ? (
            <span className="game-stars">
              ★ {rating.toFixed(1)}{' '}
              <span style={{ color: 'var(--text-faint)', marginLeft: 4 }}>({reviews})</span>
            </span>
          ) : (
            <span className="game-stars" style={{ color: 'var(--text-faint)' }}>No reviews</span>
          )}
        </div>
      </div>
    </div>
  );
}
