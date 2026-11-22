import { getGames } from '@/lib/api';
import DashboardClient from './DashboardClient';

export default async function DashboardPage() {
  const res = await getGames();
  return <DashboardClient games={res.games.slice(0, 5)} />;
}
