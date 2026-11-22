'use client';
import { useRouter } from 'next/navigation';
import Art from '@/components/Art';
import GameCard from '@/components/GameCard';
import { platIcon, priceStr, stars } from '@/lib/constants';
import { useCart, useToast } from '@/context/AppProviders';
import { fileUrl } from '@/lib/api';

export default function GameDetailClient({ data, developers }) {
  const router = useRouter();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const { game: g, developer: d, similar, reviews } = data;

  const hasShots = g.screenshots && Array.isArray(g.screenshots) && g.screenshots.length > 0;

  return (
    <div className="container detail-wrap">
      <div className="breadcrumb">
        <a onClick={() => router.push('/')}>Home</a><span className="sep">›</span>
        <a onClick={() => router.push('/browse')}>Browse</a><span className="sep">›</span>
        {g.genre}<span className="sep">›</span>{g.title}
      </div>

      <div className="detail-hero">
        <Art game={g} variant="v3" />
        <div className="overlay">
          <div className="detail-hero-info">
            <div className="detail-cover"><Art game={g} variant="v2" /></div>
            <div>
              <h1>{g.title}</h1>
              <p className="by">
                by <b onClick={() => router.push(`/dev/${g.dev}`)}>{d?.name || g.devName || g.dev}</b>
                {g.platforms?.length ? ' · ' + g.platforms.map((p) => platIcon(p)).join(' ') : ''}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div>
          {hasShots && (
            <div className="screenshots" style={{
              gridTemplateColumns: g.screenshots.length === 1 ? '1fr' : `repeat(${Math.min(3, g.screenshots.length)}, 1fr)`
            }}>
              {g.screenshots.map((s, i) => (
                <div className="shot" key={i}>
                  <Art imageSrc={s} />
                </div>
              ))}
            </div>
          )}

          <div className="detail-section">
            <h3>About this game</h3>
            {g.tagline && <p><em>{g.tagline}</em></p>}
            <p style={{ whiteSpace: 'pre-wrap' }}>{g.desc}</p>
            {g.tags?.length ? (
              <>
                <h3 style={{ marginTop: 20 }}>Tags</h3>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {g.tags.map((t) => <span className="tag" key={t}>{t}</span>)}
                </div>
              </>
            ) : null}
          </div>

          {similar && similar.length > 0 && (
            <div className="detail-section">
              <h3>Similar games</h3>
              <div className="games-grid cols-4">
                {similar.map((s) => <GameCard key={s.id} game={s} developers={developers} />)}
              </div>
            </div>
          )}
        </div>

        <aside className="sidecard">
          <div className={`price-big ${g.price === 0 ? 'free' : ''}`}>{priceStr(g)}</div>
          <p className="paywhat">
            {g.payWhat ? 'Pay what you want' : g.price === 0 ? 'Free — enjoy!' : 'One-time purchase'}
          </p>
          <div className="buy-row">
            {g.build ? (
              <a className="btn btn-primary" href={fileUrl(g.build)} download style={{ textAlign: 'center' }}>
                ⬇ Download
              </a>
            ) : (
              <button className="btn btn-primary" onClick={() => addToCart(g.id)}>
                {g.price === 0 ? 'Get' : 'Add to Cart'}
              </button>
            )}
            <button className="btn btn-outline" onClick={() => showToast('Added to wishlist ♥')}>♥</button>
          </div>
          <div className="info-row"><span className="k">Developer</span>
            <a className="v" onClick={() => router.push(`/dev/${g.dev}`)} style={{ cursor: 'pointer', color: 'var(--primary-2)' }}>
              {d?.name || g.devName || g.dev}
            </a>
          </div>
          <div className="info-row"><span className="k">Genre</span><span className="v">{g.genre}</span></div>
          <div className="info-row"><span className="k">Uploaded</span>
            <span className="v">{g.createdAt ? new Date(g.createdAt).toLocaleDateString() : '—'}</span>
          </div>
          {g.platforms?.length ? (
            <div className="info-row">
              <span className="k">Platforms</span>
              <div className="platforms">
                {g.platforms.map((p) => <div className="p" key={p} title={p}>{platIcon(p)}</div>)}
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
