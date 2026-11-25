import Link from 'next/link';
import { getGames, getGenres } from '@/lib/api';
import { fileUrl, playUrl, formatCount, SITE_URL, SITE_NAME } from '@/lib/site';
import GameTile from '@/components/GameTile';
import HeroMedia from '@/components/HeroMedia';
import Showcase from '@/components/Showcase';
import Controls from '@/components/Controls';
import JsonLd from '@/components/JsonLd';

export const metadata = {
  title: { absolute: `${SITE_NAME}: free browser games you can play instantly` },
  description: 'Play free browser games on desktop and mobile. No download, no sign-up. Racing, arcade, puzzle and more, added regularly.',
  alternates: { canonical: '/' },
  openGraph: { url: '/', siteName: SITE_NAME, type: 'website', title: `${SITE_NAME}: free browser games`, images: ['/og.jpg'] },
};

// Show plays only once the number says something.
const SHOW_PLAYS_FROM = 100;

const REASONS = [
  ['Nothing to install', 'Press play and the game loads in the page. No app store, no launcher, no account.',
    <path key="a" d="M12 3v11m0 0-4-4m4 4 4-4M4 20h16M3 3l18 18" />],
  ['Phone or computer', 'Games run in your browser, so you can play on a laptop at home or a phone on the go.',
    <path key="b" d="M3 5h12v10H3zM6 19h6M9 15v4M17 9h4v11h-4z" />],
  ['Free to play', 'Every game here is free. Short ads pay for new ones.',
    <path key="c" d="M7 4l13 8-13 8z" />],
];

export default async function Home() {
  const [{ games }, genres] = await Promise.all([getGames({ sort: 'new' }), getGenres()]);
  const featured = games.find((g) => g.featured) || games[0];

  if (!featured) {
    return (
      <div className="wrap page">
        <div className="empty"><h2>The arcade is opening soon</h2><p>The first games are on their way. Check back shortly.</p></div>
      </div>
    );
  }

  const shots = [featured.cover, ...featured.screenshots].map(fileUrl);
  const popular = [...games].sort((a, b) => b.plays - a.plays).slice(0, 8);
  const genreCards = genres.filter((g) => g.count > 0).map((g) => {
    const inGenre = games.filter((x) => x.genreSlug === g.slug);
    // Tall screenshots crop badly in a wide card, so portrait games show their cover.
    const art = (inGenre[0]?.orientation !== 'portrait' && inGenre[0]?.screenshots[0]) || inGenre[0]?.cover;
    return { ...g, art: fileUrl(art) };
  });

  return (
    <>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE_URL,
        potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/games?q={query}`, 'query-input': 'required name=query' },
      }} />

      <section className="hero has-hero">
        <HeroMedia poster={fileUrl(featured.cover)} video={fileUrl(featured.video)} alt={`${featured.title} gameplay`} />
        <div className="wrap hero-body reveal">
          <p className="hero-meta">
            <span className="badge hot">{featured.featured ? 'Featured game' : 'Latest game'}</span>
            <span className="badge">{featured.genre}</span>
            {featured.plays >= SHOW_PLAYS_FROM && <span className="badge">{formatCount(featured.plays)} plays</span>}
          </p>
          <h1>{featured.title}</h1>
          <p className="lede">{featured.shortDescription}</p>
          <div className="hero-actions">
            <Link href={playUrl(featured.slug)} className="btn btn-play btn-lg"><span className="ico-play" aria-hidden="true" />Play free</Link>
            <a href="#inside" className="btn btn-lg">See the game</a>
          </div>
        </div>
      </section>

      <section id="inside" className="section">
        <div className="wrap">
          <div className="section-head"><h2>Inside {featured.title}</h2></div>
          <div className="showcase">
            <Showcase title={featured.title} images={shots} />
            <div className="show-side">
              {featured.description && <p className="lede">{featured.description.split(/\n{2,}/)[0]}</p>}
              <Controls text={featured.controls} />
              <Link href={playUrl(featured.slug)} className="btn btn-play"><span className="ico-play" aria-hidden="true" />Play {featured.title}</Link>
            </div>
          </div>
        </div>
      </section>

      {games.length > 1 && (
        <section className="section">
          <div className="wrap">
            <div className="section-head"><h2>Just added</h2><Link href="/games" className="link">All games</Link></div>
            <div className="grid">{games.slice(0, 8).map((g) => <GameTile key={g.id} game={g} />)}</div>
          </div>
        </section>
      )}
      {games.length > 3 && (
        <section className="section">
          <div className="wrap">
            <div className="section-head"><h2>Most played</h2><Link href="/games?sort=popular" className="link">See more</Link></div>
            <div className="grid">{popular.map((g) => <GameTile key={g.id} game={g} />)}</div>
          </div>
        </section>
      )}

      {genreCards.length > 0 && (
        <section className="section">
          <div className="wrap">
            <div className="section-head"><h2>Browse by genre</h2><Link href="/games" className="link">All games</Link></div>
            <div className="genres">
              {genreCards.map((g) => (
                <Link key={g.slug} href={`/games/${g.slug}`} className="genre-card">
                  <img src={g.art} alt="" width="1280" height="720" loading="lazy" />
                  <div><b>{g.name}</b><span>{g.count} {g.count === 1 ? 'game' : 'games'}</span></div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section band">
        <div className="wrap">
          <h2 className="sr-only">Why play on Enz Arcade</h2>
          <div className="reasons">
            {REASONS.map(([title, text, icon]) => (
              <div key={title}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="coming">
        <img src={shots[shots.length - 1]} alt="" width="1600" height="900" loading="lazy" />
        <div className="wrap">
          <h2>More games are on the way</h2>
          <p className="lede">We make every game here ourselves. Have an idea for what we should build next?</p>
          <Link href="/contact" className="btn btn-lg">Send us your idea</Link>
        </div>
      </section>
    </>
  );
}
