'use client';
import { useRouter } from 'next/navigation';
import Art from '@/components/Art';
import GameCard from '@/components/GameCard';
import { useToast } from '@/context/AppProviders';

export default function JamDetailClient({ data, developers }) {
  const router = useRouter();
  const { showToast } = useToast();
  const { jam: j, submissions } = data;

  const statusChip =
    j.status === 'live' ? 'free' :
    j.status === 'voting' ? 'new' : 'hot';
  const statusLabel =
    j.status === 'live' ? '● LIVE' :
    j.status === 'voting' ? '🗳 VOTING' :
    j.status === 'soon' ? 'STARTING SOON' : 'ENDED';

  return (
    <div className="container" style={{ padding: '30px 0 60px' }}>
      <div className="breadcrumb">
        <a onClick={() => router.push('/')}>Home</a><span className="sep">›</span>
        <a onClick={() => router.push('/jams')}>Jams</a><span className="sep">›</span>{j.title}
      </div>

      <div className="detail-hero">
        <Art jam={j} />
        <div className="overlay">
          <div>
            <span className={`chip ${statusChip}`} style={{ marginBottom: 10, position: 'relative' }}>{statusLabel}</span>
            <h1>{j.title}</h1>
            <p className="by">Hosted by <b>{j.hostedBy}</b> · 🏆 {j.prize}</p>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div>
          <div className="detail-section">
            <h3>About this jam</h3>
            <p>{j.desc}</p>
            <p>
              Participate solo or form a team of up to 4. Submit your game before the deadline and voting will open for one week. Winners get front-page featuring, a cash prize and an invite to our developer Discord's private channel.
            </p>
          </div>
          <div className="detail-section">
            <h3>Rules</h3>
            <ul>
              <li>You must make the game <b>during</b> the jam window (pre-existing engines/tools are fine).</li>
              <li>Theme reveal at kickoff — stay tuned on the jam page.</li>
              <li>All assets must be legally yours or clearly licensed.</li>
              <li>One submission per person/team.</li>
              <li>Submissions after the deadline won't be eligible for ranking but can still be posted.</li>
            </ul>
          </div>
          <div className="detail-section">
            <h3>Prizes</h3>
            <ul>
              <li>🥇 <b>1st place</b> — $2,500 + featured front-page for 30 days</li>
              <li>🥈 <b>2nd place</b> — $1,500 + featured for 14 days</li>
              <li>🥉 <b>3rd place</b> — $1,000 + featured for 7 days</li>
              <li>🎨 <b>Best Art</b> / 🎵 <b>Best Audio</b> / 🧠 <b>Most Innovative</b> — $500 each</li>
            </ul>
          </div>
          <div className="detail-section">
            <h3>Submissions ({j.entrants.toLocaleString()})</h3>
            <div className="games-grid cols-4">
              {submissions.map((g) => <GameCard key={g.id} game={g} developers={developers} />)}
            </div>
          </div>
        </div>
        <aside className="sidecard">
          <div className="price-big" style={{ fontSize: 22 }}>
            {j.status === 'live' ? '🟢 Jam is live' :
             j.status === 'soon' ? '⏳ Starting soon' :
             j.status === 'voting' ? '🗳 Voting open' : 'Ended'}
          </div>
          <p className="paywhat">{j.starts} → {j.ends}</p>
          <div className="buy-row">
            <button className="btn btn-primary" onClick={() => showToast("You're in! 🎉 Check your email for jam updates.")}>
              {j.status === 'ended' ? 'Results' : 'Join Jam'}
            </button>
            <button className="btn btn-outline" onClick={() => showToast('Added to watch list')}>♥</button>
          </div>
          <div className="info-row"><span className="k">Theme</span><span className="v">{j.theme}</span></div>
          <div className="info-row"><span className="k">Entrants</span><span className="v">{j.entrants.toLocaleString()}</span></div>
          <div className="info-row"><span className="k">Hosted by</span><span className="v">{j.hostedBy}</span></div>
          <div className="info-row"><span className="k">Prize pool</span><span className="v">{j.prize}</span></div>
          <div className="info-row"><span className="k">Team size</span><span className="v">1-4 players</span></div>
        </aside>
      </div>
    </div>
  );
}
