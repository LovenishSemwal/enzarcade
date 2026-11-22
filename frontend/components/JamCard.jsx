'use client';
import { useRouter } from 'next/navigation';
import Art from './Art';

export default function JamCard({ jam }) {
  const router = useRouter();
  const now = new Date('2026-11-18');
  const start = new Date(jam.starts);
  const end = new Date(jam.ends);
  const total = (end - start) / 86400000;
  const done = (now - start) / 86400000;
  const prog = Math.max(0, Math.min(100, total > 0 ? (done / total) * 100 : (now >= end ? 100 : 0)));

  const statusLabel =
    jam.status === 'live' ? '● Live' :
    jam.status === 'voting' ? '🗳 Voting' :
    jam.status === 'soon' ? 'Starting Soon' : 'Ended';

  return (
    <div className="jam-card" onClick={() => router.push(`/jam/${jam.id}`)}>
      <div className="jam-banner">
        <Art jam={jam} />
        <span className={`status ${jam.status}`}>{statusLabel}</span>
        <h3>{jam.title}</h3>
      </div>
      <div className="jam-body">
        <div className="jam-meta">
          <span>Theme: <span className="theme">{jam.theme}</span></span>
          <span>{jam.entrants.toLocaleString()} devs</span>
        </div>
        <div className="jam-prog"><div style={{ width: `${prog}%` }} /></div>
        <div className="jam-foot">
          <span>{jam.starts} → {jam.ends}</span>
          <b>🏆 {jam.prize}</b>
        </div>
      </div>
    </div>
  );
}
