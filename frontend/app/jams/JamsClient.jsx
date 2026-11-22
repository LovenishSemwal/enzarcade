'use client';
import { useRouter } from 'next/navigation';
import JamCard from '@/components/JamCard';
import { useToast } from '@/context/AppProviders';

export default function JamsClient({ jams }) {
  const router = useRouter();
  const { showToast } = useToast();

  const live = jams.filter((j) => j.status === 'live');
  const voting = jams.filter((j) => j.status === 'voting');
  const soon = jams.filter((j) => j.status === 'soon');
  const ended = jams.filter((j) => j.status === 'ended');

  const Section = ({ title, list }) =>
    list.length ? (
      <>
        <h3 style={{ fontFamily: 'var(--font-display)', margin: '18px 0 10px' }}>{title}</h3>
        <div className="jams-grid">
          {list.map((j) => <JamCard key={j.id} jam={j} />)}
        </div>
      </>
    ) : null;

  return (
    <div className="container" style={{ padding: '30px 0 60px' }}>
      <div className="breadcrumb">
        <a onClick={() => router.push('/')}>Home</a><span className="sep">›</span>Game Jams
      </div>
      <div className="section-head">
        <div>
          <h2><span className="emoji">🔥</span> Game Jams</h2>
          <p>Make a game in hours, days or weeks. Theme announced at kickoff.</p>
        </div>
        <button className="btn btn-primary" onClick={() => showToast('Jam creation open for verified devs — upgrade dashboard')}>
          + Host a Jam
        </button>
      </div>

      <Section title="🟢 Live now" list={live} />
      <Section title="🗳 Voting open" list={voting} />
      <Section title="⏳ Starting soon" list={soon} />
      <Section title="📼 Recently ended" list={ended} />
    </div>
  );
}
