'use client';
import { useToast } from '@/context/AppProviders';

export default function ThreadRow({ thread, developers = [] }) {
  const { showToast } = useToast();
  const dev = developers.find((d) => d.id === thread.author);
  const name = dev?.name || thread.author;
  const avatarChar = (thread.author[0] || '?').toUpperCase();
  const avatarV = (thread.author.length % 5) + 1;

  return (
    <div className="thread" onClick={() => showToast('Thread opens on full community release')}>
      <div className={`avatar v${avatarV}`}>{avatarChar}</div>
      <div className="body">
        <div className="title">{thread.title}</div>
        <div className="meta">
          <span className="tag" style={{ marginRight: 6 }}>{thread.cat}</span>
          {' '}by <b>{name}</b> · {thread.when} ago · ❤ {thread.likes}
        </div>
      </div>
      <div className="count">
        <b>{thread.replies}</b><span>Replies</span>
      </div>
    </div>
  );
}
