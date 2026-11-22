import { getGames, getJams, getDevelopers, getCategories, getThreads } from '@/lib/api';
import HomeClient from './HomeClient';

export default async function HomePage() {
  const [gamesRes, jamsRes, devsRes, catsRes, threadsRes] = await Promise.all([
    getGames(),
    getJams(),
    getDevelopers(),
    getCategories(),
    getThreads(),
  ]);

  return (
    <HomeClient
      games={gamesRes.games}
      jams={jamsRes.jams}
      developers={devsRes.developers}
      categories={catsRes.categories}
      threads={threadsRes.threads}
    />
  );
}
