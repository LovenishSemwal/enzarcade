import Link from 'next/link';

// Server component: genre links are real URLs, so each genre page is crawlable.
export default function GenreBar({ genres, active }) {
  return (
    <nav className="genre-bar" aria-label="Genres">
      <Link href="/games" className="pill" aria-current={!active ? 'page' : undefined}>All games</Link>
      {genres.filter((g) => g.count > 0).map((g) => (
        <Link key={g.slug} href={`/games/${g.slug}`} className="pill" aria-current={active === g.slug ? 'page' : undefined}>
          {g.name}<small>{g.count}</small>
        </Link>
      ))}
    </nav>
  );
}
