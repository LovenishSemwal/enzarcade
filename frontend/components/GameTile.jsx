import Link from 'next/link';
import { fileUrl, playUrl } from '@/lib/site';

const NEW_DAYS = 14;

export default function GameTile({ game, priority = false }) {
  const isNew = Date.now() - new Date(game.createdAt).getTime() < NEW_DAYS * 864e5;
  return (
    <Link href={playUrl(game.slug)} className="tile">
      <span className="tile-shot">
        <img src={fileUrl(game.cover)} alt={`${game.title} cover art`} width="640" height="360" loading={priority ? 'eager' : 'lazy'} decoding="async" />
        {isNew && <span className="badge hot tile-new">New</span>}
      </span>
      <span className="tile-title">{game.title}</span>
      <span className="tile-meta">{game.genre}</span>
    </Link>
  );
}
