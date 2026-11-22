'use client';
import { useRouter } from 'next/navigation';
import Art from '@/components/Art';
import { useToast, useAuth } from '@/context/AppProviders';
import { priceStr } from '@/lib/constants';

export default function DashboardClient({ games }) {
  const router = useRouter();
  const { showToast } = useToast();
  const { user } = useAuth();

  // Only show games the current user uploaded (match by dev name)
  const myGames = user
    ? games.filter((g) => (g.devName || '').toLowerCase() === user.name.toLowerCase())
    : [];

  return (
    <div className="container">
      <div className="dash-grid">
        <aside className="dash-side">
          <div className="item active">📊 Overview</div>
          <div className="item" onClick={() => showToast('Coming soon')}>🎮 My Games</div>
          <div className="item" onClick={() => router.push('/upload')}>📤 Upload</div>
          <div className="item" onClick={() => showToast('Coming soon')}>💵 Payouts</div>
          <div className="item" onClick={() => showToast('Coming soon')}>📈 Analytics</div>
          <div className="item" onClick={() => showToast('Coming soon')}>⚙️ Settings</div>
        </aside>
        <div>
          <div className="section-head">
            <div>
              <h2>Developer Dashboard</h2>
              <p>
                {user
                  ? <>Welcome back, <b style={{ color: 'var(--primary-2)' }}>{user.name}</b> 👋</>
                  : <>You are not logged in — log in before uploading, or enter a developer name directly in the upload form.</>}
              </p>
            </div>
            <button className="btn btn-primary" onClick={() => router.push('/upload')}>+ Upload New Game</button>
          </div>

          <div className="stat-row">
            <div className="stat-box"><div className="lbl">Your games</div><div className="val">{myGames.length}</div><div className="delta">Total uploaded</div></div>
            <div className="stat-box"><div className="lbl">All games on platform</div><div className="val">{games.length}</div><div className="delta">Across all devs</div></div>
            <div className="stat-box"><div className="lbl">Free games</div><div className="val">{games.filter(g => g.price === 0).length}</div><div className="delta">Free + PWYW</div></div>
            <div className="stat-box"><div className="lbl">Paid games</div><div className="val">{games.filter(g => g.price > 0).length}</div><div className="delta">Priced</div></div>
          </div>

          <div className="section-head" style={{ margin: '28px 0 14px' }}>
            <div><h2 style={{ fontSize: 20 }}>{user ? 'My games' : 'Recent games on platform'}</h2></div>
          </div>
          {(user ? myGames : games).length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Game</th><th>Status</th><th>Platforms</th><th>Price</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {(user ? myGames : games).map((g) => (
                    <tr key={g.id}>
                      <td>
                        <div className="g-cell">
                          <div className="thumb"><Art game={g} variant="v2" /></div>
                          <div>
                            <div style={{ fontWeight: 600 }}>{g.title}</div>
                            <div style={{ color: 'var(--text-faint)', fontSize: 12 }}>{g.genre} · by {g.devName || g.dev}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className={`pill ${g.visibility === 'Draft' ? 'draft' : 'pub'}`}>{g.visibility || 'Public'}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-dim)' }}>{(g.platforms || []).join(', ')}</td>
                      <td>{priceStr(g)}</td>
                      <td>
                        <button className="btn btn-sm btn-ghost" onClick={() => router.push(`/game/${g.id}`)}>View</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14 }}>
              <div className="em">🎮</div>
              <b>{user ? "You haven't uploaded any games yet" : 'No games on the platform yet'}</b><br />
              <small>Click the Upload button to publish your first game.</small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
