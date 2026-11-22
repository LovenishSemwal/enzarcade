'use client';
import { useRouter } from 'next/navigation';
import ThreadRow from '@/components/ThreadRow';
import { useToast } from '@/context/AppProviders';

export default function CommunityClient({ threads, developers, upcomingJams }) {
  const router = useRouter();
  const { showToast } = useToast();
  const cats = [...new Set(threads.map((t) => t.cat))];

  return (
    <div className="container" style={{ padding: '30px 0 60px' }}>
      <div className="breadcrumb">
        <a onClick={() => router.push('/')}>Home</a><span className="sep">›</span>Community
      </div>
      <div className="section-head">
        <div>
          <h2><span className="emoji">💬</span> Community</h2>
          <p>Devlogs, tutorials, jam teams, and showcases — all in one place.</p>
        </div>
        <button className="btn btn-primary" onClick={() => showToast('Compose a new thread')}>+ New Thread</button>
      </div>

      <div style={{ display: 'flex', gap: 8, overflow: 'auto', paddingBottom: 4, marginBottom: 18 }}>
        <button className="btn btn-ghost btn-sm">All</button>
        {cats.map((c) => <button className="btn btn-ghost btn-sm" key={c}>{c}</button>)}
      </div>

      <div className="browse-layout">
        <div>
          {threads.map((t, i) => <ThreadRow key={i} thread={t} developers={developers} />)}
        </div>
        <aside style={{ position: 'sticky', top: 84, height: 'fit-content' }}>
          <div className="form-section" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 16, marginBottom: 10 }}>🏆 Top contributors</h3>
            {developers.slice(0, 5).map((d, i) => (
              <div
                key={d.id}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', cursor: 'pointer' }}
                onClick={() => router.push(`/dev/${d.id}`)}
              >
                <div className={`avatar v${(i % 5) + 1}`} style={{ width: 32, height: 32, fontSize: 12 }}>{d.avatar}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{d.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-faint)' }}>{d.followers} followers</div>
                </div>
                <span style={{ fontFamily: 'var(--font-display)', color: 'var(--primary-2)', fontSize: 14 }}>#{i + 1}</span>
              </div>
            ))}
          </div>
          <div className="form-section">
            <h3 style={{ fontSize: 16, marginBottom: 10 }}>📅 Upcoming events</h3>
            {upcomingJams.slice(0, 3).map((j) => (
              <div
                key={j.id}
                style={{ padding: '8px 0', cursor: 'pointer' }}
                onClick={() => router.push(`/jam/${j.id}`)}
              >
                <div style={{ fontWeight: 600, fontSize: 14 }}>{j.title}</div>
                <div style={{ fontSize: 11, color: 'var(--text-faint)' }}>
                  {j.starts} · {j.entrants.toLocaleString()} entrants
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
