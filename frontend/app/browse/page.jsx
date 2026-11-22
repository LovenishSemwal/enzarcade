import { getGames, getCategories, getDevelopers } from '@/lib/api';
import BrowseClient from './BrowseClient';

export default async function BrowsePage() {
  const [gamesRes, catsRes, devsRes] = await Promise.all([
    getGames(),
    getCategories(),
    getDevelopers(),
  ]);
  return (
    <BrowseClient
      allGames={gamesRes.games}
      categories={catsRes.categories}
      developers={devsRes.developers}
    />
  );
}
