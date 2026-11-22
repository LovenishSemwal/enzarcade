'use client';
import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useToast, useAuth } from '@/context/AppProviders';
import { publishGame } from '@/lib/api';

export default function UploadClient({ categories }) {
  const router = useRouter();
  const { showToast } = useToast();
  const { user } = useAuth();

  const [form, setForm] = useState({
    title: '', tagline: '', desc: '',
    genre: categories[0]?.name || 'Action',
    platform: 'win',
    price: 0, minPrice: 0,
    visibility: 'Public',
    dev: user?.name || '',
  });
  const [tier, setTier] = useState('free');
  const [tags, setTags] = useState([]);
  const [tagDraft, setTagDraft] = useState('');
  const [cover, setCover] = useState(null);
  const [screenshots, setScreenshots] = useState([]);
  const [build, setBuild] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const coverRef = useRef(null);
  const shotsRef = useRef(null);
  const buildRef = useRef(null);

  const setF = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const addTag = () => {
    const t = tagDraft.trim().toLowerCase();
    if (!t || tags.includes(t)) return;
    setTags([...tags, t]); setTagDraft('');
  };
  const removeTag = (t) => setTags(tags.filter((x) => x !== t));

  const platformsForBackend = (p) => {
    if (p === 'Browser (HTML5)') return ['web'];
    if (p === 'Windows only') return ['win'];
    if (p === 'Android') return ['android'];
    return ['win', 'mac', 'linux'];
  };

  const publish = async () => {
    if (!form.title.trim()) return showToast('Please enter a game title');
    if (!form.desc.trim()) return showToast('Please enter a description');
    if (!form.dev.trim()) return showToast('Please enter a developer name');
    if (!cover) return showToast('Please select a cover image');
    if (!build) return showToast('Please attach a build file (.zip / .exe)');

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('tagline', form.tagline);
      fd.append('desc', form.desc);
      fd.append('genre', form.genre);
      fd.append('dev', form.dev);
      fd.append('price', String(tier === 'free' ? 0 : form.price));
      fd.append('minPrice', String(form.minPrice));
      fd.append('tier', tier);
      fd.append('visibility', form.visibility);
      fd.append('tags', tags.join(','));
      fd.append('platforms', platformsForBackend(form.platform).join(','));
      fd.append('cover', cover);
      screenshots.forEach((s) => fd.append('screenshots', s));
      fd.append('build', build);

      const res = await publishGame(fd);
      showToast(`🚀 ${res.game.title} published!`);
      setTimeout(() => router.push(`/game/${res.game.id}`), 1200);
    } catch (e) {
      showToast('Publish failed: ' + e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container upload-page">
      <div className="breadcrumb">
        <a onClick={() => router.push('/')}>Home</a><span className="sep">›</span>Upload Game
      </div>
      <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, marginBottom: 6 }}>Upload a new game</h1>
      <p style={{ color: 'var(--text-dim)', marginBottom: 24 }}>
        Files are saved on the server (<code>backend/uploads/</code>) and metadata is persisted to <code>games.json</code> — no database required.
      </p>

      <div className="form-section">
        <h3>Basics</h3>
        <p className="hint">What's the game called and who made it?</p>
        <div className="form-row">
          <label>Game title <span className="req">*</span></label>
          <input className="inp" value={form.title} onChange={setF('title')} placeholder="e.g. Neon Drift: Tokyo 2089" />
        </div>
        <div className="form-row">
          <label>Developer name <span className="req">*</span></label>
          <input className="inp" value={form.dev} onChange={setF('dev')} placeholder="Your name or studio name" />
        </div>
        <div className="form-row">
          <label>Short tagline</label>
          <input className="inp" value={form.tagline} onChange={setF('tagline')} maxLength={120} placeholder="One-line hook" />
        </div>
        <div className="form-row">
          <label>Full description <span className="req">*</span></label>
          <textarea className="txt" value={form.desc} onChange={setF('desc')} placeholder="Tell players what makes your game special." />
        </div>
      </div>

      <div className="form-section">
        <h3>Media</h3>
        <p className="hint">Cover image, screenshots, and build file — these are actually uploaded to the server.</p>

        <div className="form-row">
          <label>Cover image (960×540) <span className="req">*</span></label>
          <input
            type="file" accept="image/*" ref={coverRef} hidden
            onChange={(e) => setCover(e.target.files?.[0] || null)}
          />
          <div className="uploader" onClick={() => coverRef.current?.click()}>
            <div className="ico">🖼️</div>
            <b>{cover ? cover.name : 'Click to pick a PNG / JPG'}</b>
            <span>{cover ? `${(cover.size / 1024).toFixed(0)} KB` : 'max 5 MB'}</span>
          </div>
        </div>

        <div className="form-row">
          <label>Screenshots (up to 8)</label>
          <input
            type="file" accept="image/*" multiple ref={shotsRef} hidden
            onChange={(e) => setScreenshots([...(e.target.files || [])].slice(0, 8))}
          />
          <div className="uploader" onClick={() => shotsRef.current?.click()}>
            <div className="ico">📸</div>
            <b>{screenshots.length ? `${screenshots.length} selected` : 'Click to pick screenshots'}</b>
            <span>{screenshots.length ? screenshots.map(s => s.name).join(', ').slice(0, 80) : '1920×1080 recommended'}</span>
          </div>
        </div>

        <div className="form-row">
          <label>Game build file <span className="req">*</span></label>
          <input
            type="file" ref={buildRef} hidden
            onChange={(e) => setBuild(e.target.files?.[0] || null)}
          />
          <div className="uploader" onClick={() => buildRef.current?.click()}>
            <div className="ico">📦</div>
            <b>{build ? build.name : 'Click to pick build (.zip / .exe / HTML5 folder as zip)'}</b>
            <span>{build ? `${(build.size / 1024 / 1024).toFixed(1)} MB` : 'max 500 MB'}</span>
          </div>
        </div>
      </div>

      <div className="form-section">
        <h3>Categorize</h3>
        <div className="two-col">
          <div className="form-row">
            <label>Primary genre <span className="req">*</span></label>
            <select className="sel" value={form.genre} onChange={setF('genre')}>
              {categories.map((c) => <option key={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-row">
            <label>Platform</label>
            <select className="sel" value={form.platform} onChange={setF('platform')}>
              <option>Windows + macOS + Linux</option>
              <option>Browser (HTML5)</option>
              <option>Windows only</option>
              <option>Android</option>
            </select>
          </div>
        </div>
        <div className="form-row">
          <label>Tags</label>
          <div className="tag-input" onClick={() => document.getElementById('tag-draft')?.focus()}>
            <span>
              {tags.map((t) => (
                <span className="tag-item" key={t}>{t}<button onClick={() => removeTag(t)}>×</button></span>
              ))}
            </span>
            <input
              id="tag-draft"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              placeholder="Type and press enter…"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <h3>Pricing</h3>
        <div className="price-tier">
          <div className={`tier-opt ${tier === 'free' ? 'active' : ''}`} onClick={() => setTier('free')}>
            <b>🎁 Free</b><span>Share your game with the world at no cost.</span>
          </div>
          <div className={`tier-opt ${tier === 'paid' ? 'active' : ''}`} onClick={() => setTier('paid')}>
            <b>💰 Paid</b><span>Fixed price.</span>
          </div>
          <div className={`tier-opt ${tier === 'pwyw' ? 'active' : ''}`} onClick={() => setTier('pwyw')}>
            <b>💜 Pay what you want</b><span>Players choose their price.</span>
          </div>
        </div>
        {tier !== 'free' && (
          <div className="two-col" style={{ marginTop: 14 }}>
            <div className="form-row">
              <label>Base price (USD)</label>
              <input className="inp" type="number" min="0" step="0.99" value={form.price} onChange={setF('price')} />
            </div>
            {tier === 'pwyw' && (
              <div className="form-row">
                <label>Minimum (USD)</label>
                <input className="inp" type="number" min="0" step="0.5" value={form.minPrice} onChange={setF('minPrice')} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="form-section">
        <h3>Publish</h3>
        <div className="form-row">
          <label>Visibility</label>
          <select className="sel" value={form.visibility} onChange={setF('visibility')}>
            <option>Public</option>
            <option>Unlisted</option>
            <option>Draft</option>
          </select>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 10 }}>
          <button className="btn btn-ghost" onClick={() => router.push('/')}>Cancel</button>
          <button className="btn btn-primary btn-lg" onClick={publish} disabled={submitting}>
            {submitting ? 'Uploading…' : 'Publish Game 🚀'}
          </button>
        </div>
      </div>
    </div>
  );
}
