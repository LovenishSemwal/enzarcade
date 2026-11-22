'use client';
import { COLORS, EMOJI_BY_GENRE } from '@/lib/constants';
import { fileUrl } from '@/lib/api';

// If game has an uploaded cover, show it as a real image.
// Else fall back to generated gradient art.
export default function Art({ game, variant, jam, imageSrc }) {
  // Explicit image (used for screenshots)
  if (imageSrc) {
    const src = fileUrl(imageSrc);
    return (
      <div className="art" style={{ background: '#0d0d18' }}>
        <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0 }} />
      </div>
    );
  }

  // Jam banner
  if (jam) {
    const c = COLORS[jam.banner % COLORS.length];
    const v = ['v2', 'v3', 'v5', 'v6', 'v4', 'v1'][jam.banner % 6];
    return (
      <div className={`art ${v}`} style={{ '--c1': c[0], '--c2': c[1], '--c3': c[2] }}>
        <span className="emoji" style={{ fontSize: 40, opacity: 0.7 }}>🔥</span>
      </div>
    );
  }

  // Game with uploaded cover
  if (game?.cover) {
    const src = fileUrl(game.cover);
    return (
      <div className="art" style={{ background: '#0d0d18' }}>
        <img src={src} alt={game.title} style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0 }} />
        {game.title && (
          <span className="title" style={{ background: 'linear-gradient(transparent, rgba(0,0,0,0.6))', padding: '20px 12px 10px' }}>
            {game.title}
          </span>
        )}
      </div>
    );
  }

  // Fallback: generated gradient art
  const seed = typeof game?.id === 'number' ? game.id : String(game?.id || '').length || 0;
  const c = COLORS[seed % COLORS.length];
  const v = variant || ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'][seed % 6];
  return (
    <div className={`art ${v}`} style={{ '--c1': c[0], '--c2': c[1], '--c3': c[2], '--c': c[0] + '20' }}>
      <span className="emoji">{EMOJI_BY_GENRE[game?.genre] || '🎮'}</span>
      {game?.title && <span className="title">{game.title}</span>}
    </div>
  );
}
