import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGame } from '@/lib/api';
import { fileUrl, playUrl, formatBytes, formatCount, SITE_URL, SITE_NAME, gameFrameUrl } from '@/lib/site';
import GamePlayer from '@/components/GamePlayer';
import Controls from '@/components/Controls';
import AdSlot from '@/components/AdSlot';
import JsonLd from '@/components/JsonLd';

export async function generateMetadata({ params }) {
  const data = await getGame(params.slug);
  if (!data) return { title: 'Game not found', robots: { index: false } };
  const g = data.game;
  const title = g.seoTitle || `${g.title}: play free online`;
  const description = g.seoDescription || g.shortDescription;
  const image = fileUrl(g.cover);
  return {
    title,
    description,
    alternates: { canonical: playUrl(g.slug) },
    openGraph: { type: 'website', siteName: SITE_NAME, url: playUrl(g.slug), title, description, images: [{ url: image, alt: `${g.title} cover art` }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function PlayPage({ params }) {
  const data = await getGame(params.slug);
  if (!data) notFound();
  const { game: g, similar } = data;
  const paragraphs = (g.description || '').split(/\n{2,}/).filter(Boolean);

  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'VideoGame', name: g.title,
      description: g.seoDescription || g.shortDescription, url: `${SITE_URL}${playUrl(g.slug)}`,
      image: fileUrl(g.cover), genre: g.genre, applicationCategory: 'Game', operatingSystem: 'Web browser',
      playMode: 'SinglePlayer', inLanguage: 'en', datePublished: g.createdAt, dateModified: g.updatedAt,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Games', item: `${SITE_URL}/games` },
        { '@type': 'ListItem', position: 2, name: g.genre, item: `${SITE_URL}/games/${g.genreSlug}` },
        { '@type': 'ListItem', position: 3, name: g.title, item: `${SITE_URL}${playUrl(g.slug)}` },
      ],
    },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <div className="theatre">
        <img className="backdrop" src={fileUrl(g.cover)} alt="" />
        <div className="theatre-wrap">
          <p className="crumbs">
            <Link href="/games">Games</Link> / <Link href={`/games/${g.genreSlug}`}>{g.genre}</Link>
          </p>
          <h1>{g.title}</h1>
          <div className="theatre-grid">
            <GamePlayer
              slug={g.slug}
              title={g.title}
              // A wide cover would be badly cropped inside a tall player.
              cover={fileUrl(g.orientation === 'portrait' ? g.screenshots[0] || g.cover : g.cover)}
              frameUrl={gameFrameUrl(g.slug)}
              orientation={g.orientation}
              preroll={g.prerollAds}
              midroll={g.midrollAds}
              plays={g.plays}
            />
            <aside className="info-panel" aria-label={`About playing ${g.title}`}>
              <div>
                <p>{g.shortDescription}</p>
                <div className="tags" style={{ marginTop: 14 }}>
                  {g.tags.map((t) => <Link key={t} href={`/games?tag=${encodeURIComponent(t)}`} className="tag">{t}</Link>)}
                </div>
              </div>
              {g.controls && (
                <div>
                  <h3>Controls</h3>
                  <Controls text={g.controls} />
                </div>
              )}
              {g.builds.length > 0 && (
                <div>
                  <h3>Download</h3>
                  {g.builds.map((b) => (
                    <div className="dl" key={b.id}>
                      <div><b>{b.label}</b><small>{formatBytes(b.size)}</small></div>
                      <a className="btn btn-sm btn-play" href={fileUrl(b.file)} download rel="nofollow">Download</a>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </div>
      </div>

      <div className="wrap page">
        <div className={`detail${similar.length ? '' : ' solo'}`}>
          <div className="detail-main">
            <section id="about" style={{ scrollMarginTop: 90 }}>
              <h2>About {g.title}</h2>
              <div className="prose" style={{ marginTop: 14 }}>
                {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{p}</p>) : <p>{g.shortDescription}</p>}
              </div>
            </section>
            {g.video && (
              <section>
                <h2>{g.title} video</h2>
                <div className="shots" style={{ gridTemplateColumns: '1fr' }}>
                  <video src={fileUrl(g.video)} poster={fileUrl(g.screenshots[0] || g.cover)} controls playsInline preload="none" />
                </div>
              </section>
            )}
            {g.screenshots.length > 0 && (
              <section>
                <h2>Screenshots</h2>
                <div className={`shots${g.orientation === 'portrait' ? ' portrait' : ''}`}>
                  {g.screenshots.map((s, i) => (
                    <img key={s} src={fileUrl(s)} alt={`${g.title} screenshot ${i + 1}`} width="640" height="360" loading="lazy" />
                  ))}
                </div>
              </section>
            )}
            <AdSlot />
          </div>
          {similar.length > 0 && (
            <aside>
              <h3>More like this</h3>
              <div className="side-list">
                {similar.slice(0, 5).map((s) => (
                  <Link key={s.id} href={playUrl(s.slug)} className="side-item">
                    <img src={fileUrl(s.cover)} alt="" width="256" height="144" loading="lazy" />
                    <div><b>{s.title}</b><span>{s.genre}, {formatCount(s.plays)} plays</span></div>
                  </Link>
                ))}
              </div>
            </aside>
          )}
        </div>
      </div>
    </>
  );
}
