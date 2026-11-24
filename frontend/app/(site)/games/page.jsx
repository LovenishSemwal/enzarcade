import Link from 'next/link';
import { getGames, getGenres } from '@/lib/api';
import { fileUrl } from '@/lib/site';
import GameTile from '@/components/GameTile';
import GenreBar from '@/components/GenreBar';

const SORTS = [['new', 'Newest'], ['popular', 'Most played'], ['az', 'A to Z']];

export async function generateMetadata({ searchParams }) {
  const filtered = Boolean(searchParams.q || searchParams.sort || searchParams.tag);
  return {
    title: searchParams.q ? `Search: ${searchParams.q}` : 'Browse free browser games',
    description: 'Browse every free game on Enz Arcade. Filter by genre, search by name, and play instantly in your browser with no download.',
    alternates: { canonical: '/games' },
    openGraph: { url: '/games', title: 'Browse free browser games', images: ['/og.jpg'] },
    // Search and sort variants are not separate pages for Google.
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function Browse({ searchParams }) {
  const { q = '', sort = 'new', tag = '' } = searchParams;
  const [{ games, total }, genres] = await Promise.all([getGames({ q, sort, tag }), getGenres()]);
  const href = (s) => `/games?${new URLSearchParams({ ...(q && { q }), ...(tag && { tag }), sort: s })}`;

  return (
    <>
    <div className="banner">
      {games[0] && <img src={fileUrl(games[0].cover)} alt="" />}
      <div className="wrap">
        <h1>{q ? `Results for "${q}"` : tag ? `Games tagged ${tag}` : 'All games'}</h1>
        <p className="lede">{total} {total === 1 ? 'game' : 'games'}, all free to play in your browser.</p>
      </div>
    </div>
    <div className="wrap page" style={{ paddingTop: 12 }}>
      <GenreBar genres={genres} />
      <div className="sort" role="group" aria-label="Sort games">
        <span>Sort by</span>
        {SORTS.map(([key, label]) => (
          <Link key={key} href={href(key)} aria-current={sort === key ? 'true' : undefined}>{label}</Link>
        ))}
      </div>
      {games.length ? (
        <div className={`grid${games.length < 3 ? ' few' : ''}`}>{games.map((g, i) => <GameTile key={g.id} game={g} priority={i < 4} />)}</div>
      ) : (
        <div className="empty">
          <h2>{q ? 'No games match that search' : 'No games here yet'}</h2>
          <p>{q ? 'Check the spelling or browse a genre above.' : 'New games are added regularly.'}</p>
        </div>
      )}
    </div>
    </>
  );
}
