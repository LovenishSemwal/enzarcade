import { getGame, getDevelopers } from '@/lib/api';
import GameDetailClient from './GameDetailClient';

export default async function GamePage({ params }) {
  try {
    const [res, devsRes] = await Promise.all([getGame(params.id), getDevelopers()]);
    return <GameDetailClient data={res} developers={devsRes.developers} />;
  } catch (e) {
    return (
      <div className="container empty">
        <div className="em">🫥</div><b>Game not found</b>
      </div>
    );
  }
}
