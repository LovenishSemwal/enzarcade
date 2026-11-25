import { notFound } from 'next/navigation';
import { getGames, getGenres } from '@/lib/api';
import GameTile from '@/components/GameTile';
import GenreBar from '@/components/GenreBar';
import JsonLd from '@/components/JsonLd';
import { SITE_URL, fileUrl } from '@/lib/site';

async function load(slug) {
  const genres = await getGenres();
  return { genres, genre: genres.find((g) => g.slug === slug) };
}

export async function generateMetadata({ params }) {
  const { genre } = await load(params.genre);
  if (!genre) return {};
  return {
    title: `Free ${genre.name} games to play online`,
    description: `Play free ${genre.name.toLowerCase()} games in your browser on Enz Arcade. No download or sign-up, works on desktop and mobile.`,
    alternates: { canonical: `/games/${genre.slug}` },
    // A genre with no games is a thin page; keep it out of search results.
    robots: genre.count === 0 ? { index: false, follow: true } : undefined,
  };
}

export default async function GenrePage({ params }) {
  const { genres, genre } = await load(params.genre);
  if (!genre) notFound();
  const { games } = await getGames({ genre: genre.slug, sort: 'popular' });
  return (
    <>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Games', item: `${SITE_URL}/games` },
          { '@type': 'ListItem', position: 2, name: genre.name, item: `${SITE_URL}/games/${genre.slug}` },
        ],
      }} />
      <div className="banner">
        {games[0] && <img src={fileUrl((games[0].orientation !== 'portrait' && games[0].screenshots[0]) || games[0].cover)} alt="" />}
        <div className="wrap">
          <h1>{genre.name} games</h1>
          <p className="lede">Free {genre.name.toLowerCase()} games you can play right now in your browser.</p>
        </div>
      </div>
      <div className="wrap page" style={{ paddingTop: 12 }}>
      <GenreBar genres={genres} active={genre.slug} />
      <div style={{ height: 24 }} />
      {games.length ? (
        <div className={`grid${games.length < 3 ? ' few' : ''}`}>{games.map((g, i) => <GameTile key={g.id} game={g} priority={i < 4} />)}</div>
      ) : (
        <div className="empty"><h2>No {genre.name.toLowerCase()} games yet</h2><p>Browse all games from the genre bar above.</p></div>
      )}
      </div>
    </>
  );
}
