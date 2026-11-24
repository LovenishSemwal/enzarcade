import { getGames, getGenres } from '@/lib/api';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap() {
  const [{ games }, genres] = await Promise.all([getGames({ sort: 'new' }), getGenres()]);
  const latest = games[0]?.updatedAt;
  return [
    { url: `${SITE_URL}/`, lastModified: latest, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/games`, lastModified: latest, changeFrequency: 'daily', priority: 0.9 },
    ...genres.filter((g) => g.count > 0).map((g) => ({
      url: `${SITE_URL}/games/${g.slug}`, lastModified: latest, changeFrequency: 'weekly', priority: 0.7,
    })),
    ...games.map((g) => ({
      url: `${SITE_URL}/play/${g.slug}`, lastModified: g.updatedAt, changeFrequency: 'weekly', priority: 0.8,
    })),
    ...['about', 'privacy', 'terms', 'contact'].map((p) => ({ url: `${SITE_URL}/${p}`, changeFrequency: 'yearly', priority: 0.2 })),
  ];
}
