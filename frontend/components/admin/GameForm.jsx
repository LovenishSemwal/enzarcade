// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// 'use client';
// import { useEffect, useState } from 'react';
// import { useRouter } from 'next/navigation';
// import Link from 'next/link';
// import { adminFetch, adminUpload } from '@/lib/admin';
// import { fileUrl, gameFrameUrl, formatBytes } from '@/lib/site';
//
// const SNIPPET = `// Add once to your game (for example src/enz.js). It does nothing outside Enz Arcade.
// const inFrame = window.parent !== window;
// export const adBreak = (name) =>
//   inFrame && window.parent.postMessage({ source: 'enz', type: 'adBreak', name }, '*');
//
// window.addEventListener('message', (e) => {
//   if (e.source !== window.parent || e.data?.source !== 'enz') return;
//   if (e.data.type === 'pause')  { /* pause the game and mute audio */ }
//   if (e.data.type === 'resume') { /* unmute and let the player continue */ }
// });
//
// // Call adBreak('level-complete') when a level or run ends.`;
//
// const PLATFORMS = [['android', 'Android (APK)'], ['windows', 'Windows'], ['mac', 'macOS'], ['linux', 'Linux'], ['ios', 'iOS'], ['other', 'Other']];
//
// export default function GameForm({ id }) {
//   const router = useRouter();
//   const editing = Boolean(id);
//   const [game, setGame] = useState(null);
//   const [genres, setGenres] = useState([]);
//   const [loading, setLoading] = useState(editing);
//   const [err, setErr] = useState('');
//   const [ok, setOk] = useState('');
//   const [progress, setProgress] = useState(null);
//   const [slugTouched, setSlugTouched] = useState(false);
//   const [v, setV] = useState({
//     title: '', slug: '', genre: '', shortDescription: '', description: '', controls: '', tags: '',
//     orientation: 'landscape', status: 'draft', featured: false, prerollAds: true, midrollAds: true, seoTitle: '', seoDescription: '',
//   });
//   const [removeShots, setRemoveShots] = useState([]);
//   const [buildBusy, setBuildBusy] = useState(false);
//
//   const load = async () => {
//     const data = await adminFetch(editing ? `/games/${id}` : '/games');
//     setGenres(data.genres);
//     if (editing) {
//       const g = data.game;
//       setGame(g);
//       setV({
//         title: g.title, slug: g.slug, genre: g.genre, shortDescription: g.shortDescription, description: g.description || '',
//         controls: g.controls || '', tags: (g.tags || []).join(', '), orientation: g.orientation, status: g.status,
//         featured: !!g.featured, prerollAds: g.prerollAds !== false, midrollAds: g.midrollAds !== false,
//         seoTitle: g.seoTitle || '', seoDescription: g.seoDescription || '',
//       });
//     }
//     setLoading(false);
//   };
//   useEffect(() => {
//     load().catch((e) => { setErr(e.message); setLoading(false); });
//     if (editing && new URLSearchParams(window.location.search).get('saved')) setOk('Game created. Test it below, then publish.');
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [id]);
//
//   const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
//   const slugify = (s) => s.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60);
//   const onTitle = (e) => {
//     const title = e.target.value;
//     setV((s) => ({ ...s, title, slug: !editing && !slugTouched ? slugify(title) : s.slug }));
//   };
//
//   const submit = async (e) => {
//     e.preventDefault();
//     setErr(''); setOk('');
//     const form = e.currentTarget;
//     const fd = new FormData();
//     Object.entries(v).forEach(([k, val]) => { if (!(editing && k === 'slug')) fd.append(k, String(val)); });
//     const files = (name) => [...(form.elements[name]?.files || [])];
//     files('gameZip').forEach((f) => fd.append('gameZip', f));
//     files('cover').forEach((f) => fd.append('cover', f));
//     files('screenshots').forEach((f) => fd.append('screenshots', f));
//     if (editing) fd.append('removeScreenshots', JSON.stringify(removeShots));
//     setProgress(0);
//     try {
//       const data = await adminUpload(editing ? `/games/${id}` : '/games', fd, { method: editing ? 'PUT' : 'POST', onProgress: setProgress });
//       if (!editing) { router.push(`/admin/games/${data.game.id}?saved=1`); return; }
//       setGame(data.game);
//       setRemoveShots([]);
//       form.reset();
//       setOk('Saved.');
//       window.scrollTo({ top: 0, behavior: 'smooth' });
//     } catch (ex) {
//       setErr(ex.message);
//       window.scrollTo({ top: 0, behavior: 'smooth' });
//     } finally { setProgress(null); }
//   };
//
//   const addBuild = async (e) => {
//     e.preventDefault();
//     const form = e.currentTarget;
//     const fd = new FormData(form);
//     if (!fd.get('build')?.size) return setErr('Choose a build file first.');
//     setBuildBusy(true); setErr('');
//     try {
//       const data = await adminUpload(`/games/${id}/builds`, fd, { onProgress: setProgress });
//       setGame(data.game);
//       form.reset();
//       setOk('Build added. It appears on the game page once the game is published.');
//     } catch (ex) { setErr(ex.message); } finally { setBuildBusy(false); setProgress(null); }
//   };
//   const removeBuild = async (b) => {
//     if (!window.confirm(`Remove "${b.label}"?`)) return;
//     try { setGame((await adminFetch(`/games/${id}/builds/${b.id}`, { method: 'DELETE' })).game); } catch (ex) { setErr(ex.message); }
//   };
//
//   if (loading) return <p className="lede">Loading...</p>;
//   const busy = progress !== null;
//
//   return (
//     <>
//       <div className="row-between" style={{ marginBottom: 20 }}>
//         <div>
//           <p className="crumbs"><Link href="/admin">Games</Link> / {editing ? 'Edit' : 'New'}</p>
//           <h1 style={{ fontSize: '2.2rem' }}>{editing ? game?.title : 'Add a game'}</h1>
//         </div>
//         {editing && game?.status === 'published' && <Link href={`/play/${game.slug}`} target="_blank" className="btn">View live page</Link>}
//       </div>
//       {err && <div className="alert err" role="alert" style={{ marginBottom: 16 }}>{err}</div>}
//       {ok && <div className="alert ok" role="status" style={{ marginBottom: 16 }}>{ok}</div>}
//
//       <form onSubmit={submit}>
//         <section className="panel">
//           <h2>Game details</h2>
//           <div className="form-grid">
//             <div className="field"><label htmlFor="title">Title</label>
//               <input id="title" className="input" value={v.title} onChange={onTitle} maxLength={80} required /></div>
//             <div className="field"><label htmlFor="slug">Page address</label>
//               <input id="slug" className="input" value={v.slug} disabled={editing} maxLength={60}
//                 onChange={(e) => { setSlugTouched(true); setV((s) => ({ ...s, slug: slugify(e.target.value) })); }} />
//               <span className="hint">{editing ? 'Fixed after creation so links and rankings keep working.' : `Your page: /play/${v.slug || 'your-game'}`}</span></div>
//             <div className="field"><label htmlFor="genre">Genre</label>
//               <select id="genre" className="select" value={v.genre} onChange={set('genre')} required>
//                 <option value="" disabled>Choose a genre</option>
//                 {genres.map((g) => <option key={g} value={g}>{g}</option>)}
//               </select></div>
//             <div className="field"><label htmlFor="orientation">Screen shape</label>
//               <select id="orientation" className="select" value={v.orientation} onChange={set('orientation')}>
//                 <option value="landscape">Landscape (wide)</option>
//                 <option value="portrait">Portrait (tall, phone style)</option>
//               </select></div>
//             <div className="field full"><label htmlFor="short">Short description</label>
//               <input id="short" className="input" value={v.shortDescription} onChange={set('shortDescription')} maxLength={160} required />
//               <span className="hint">{v.shortDescription.length}/160. Shown on cards and used as the search result snippet.</span></div>
//             <div className="field full"><label htmlFor="desc">About this game</label>
//               <textarea id="desc" className="textarea" value={v.description} onChange={set('description')} maxLength={5000} style={{ minHeight: 180 }} />
//               <span className="hint">Describe what the player does and what makes it fun. Leave a blank line between paragraphs. 150 words or more helps search ranking.</span></div>
//             <div className="field"><label htmlFor="controls">Controls</label>
//               <textarea id="controls" className="textarea" value={v.controls} onChange={set('controls')} maxLength={600} />
//               <span className="hint">One line per control, for example: Arrow keys: steer.</span></div>
//             <div className="field"><label htmlFor="tags">Tags</label>
//               <input id="tags" className="input" value={v.tags} onChange={set('tags')} placeholder="3d, stunts, cars" />
//               <span className="hint">Comma separated, up to 10.</span></div>
//           </div>
//         </section>
//
//         <section className="panel">
//           <h2>Files</h2>
//           <div className="form-grid">
//             <div className="field full"><label htmlFor="zip">{editing ? 'Replace game zip (optional)' : 'Game zip'}</label>
//               <input id="zip" name="gameZip" type="file" accept=".zip" className="input file" required={!editing} />
//               <span className="hint">Zip the contents of the build folder (dist for Vite, the Build output for Unity WebGL). It must contain index.html. Under 300 MB.</span></div>
//             <div className="field"><label htmlFor="cover">{editing ? 'Replace cover image (optional)' : 'Cover image'}</label>
//               <input id="cover" name="cover" type="file" accept="image/png,image/jpeg,image/webp" className="input file" required={!editing} />
//               <span className="hint">16:10, around 1280 x 800, under 4 MB. This is also the social share image.</span>
//               {editing && game?.cover && <img src={fileUrl(game.cover)} alt="Current cover" style={{ width: 200, borderRadius: 10, marginTop: 8 }} />}</div>
//             <div className="field"><label htmlFor="shots">Add screenshots</label>
//               <input id="shots" name="screenshots" type="file" accept="image/png,image/jpeg,image/webp" multiple className="input file" />
//               <span className="hint">Up to 8 in total, under 4 MB each.</span></div>
//             {editing && game?.screenshots?.length > 0 && (
//               <div className="field full"><span className="label">Current screenshots</span>
//                 <div className="thumbs">
//                   {game.screenshots.map((s) => (
//                     <figure key={s}><img src={fileUrl(s)} alt="" />
//                       <label><input type="checkbox" checked={removeShots.includes(s)}
//                         onChange={(e) => setRemoveShots((r) => (e.target.checked ? [...r, s] : r.filter((x) => x !== s)))} /> Remove on save</label></figure>
//                   ))}
//                 </div></div>
//             )}
//           </div>
//         </section>
//
//         <section className="panel">
//           <h2>Search and ads</h2>
//           <div className="form-grid">
//             <div className="field"><label htmlFor="seot">Search title (optional)</label>
//               <input id="seot" className="input" value={v.seoTitle} onChange={set('seoTitle')} maxLength={70} />
//               <span className="hint">{v.seoTitle.length}/70. Empty uses "{v.title || 'Title'}: play free online".</span></div>
//             <div className="field"><label htmlFor="seod">Search description (optional)</label>
//               <textarea id="seod" className="textarea" style={{ minHeight: 80 }} value={v.seoDescription} onChange={set('seoDescription')} maxLength={170} />
//               <span className="hint">{v.seoDescription.length}/170. Empty uses the short description.</span></div>
//             <label className="check"><input type="checkbox" checked={v.prerollAds} onChange={set('prerollAds')} /> Show an ad before the game starts</label>
//             <label className="check"><input type="checkbox" checked={v.midrollAds} onChange={set('midrollAds')} /> Allow ads between levels (the game must ask for them)</label>
//             <label className="check"><input type="checkbox" checked={v.featured} onChange={set('featured')} /> Feature on the home page (replaces the current one)</label>
//             <div className="field"><label htmlFor="status">Visibility</label>
//               <select id="status" className="select" value={v.status} onChange={set('status')}>
//                 <option value="draft">Draft (hidden from the site)</option>
//                 <option value="published">Published</option>
//               </select></div>
//           </div>
//         </section>
//
//         {busy && (
//           <div style={{ margin: '20px 0' }}>
//             <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress * 100}%` }} /></div>
//             <p className="hint" style={{ marginTop: 6 }}>{progress < 1 ? `Uploading ${Math.round(progress * 100)}%` : 'Unpacking the game on the server...'}</p>
//           </div>
//         )}
//         <div style={{ marginTop: 24, display: 'flex', gap: 12 }}>
//           <button className="btn btn-play btn-lg" disabled={busy}>{editing ? 'Save changes' : 'Create game'}</button>
//           <Link href="/admin" className="btn btn-lg">Cancel</Link>
//         </div>
//       </form>
//
//       {editing && game && (
//         <>
//           <section className="panel" style={{ marginTop: 40 }}>
//             <h2>Test play</h2>
//             <p className="hint" style={{ marginBottom: 12 }}>This loads the uploaded files directly, with no ads, whether or not the game is published.</p>
//             <iframe className="preview-frame" title="Test play" src={gameFrameUrl(game.slug)} allow="fullscreen; autoplay; gamepad"
//               sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups" />
//             <p className="hint" style={{ marginTop: 10 }}>Engine detected: {game.engine}.</p>
//           </section>
//
//           <section className="panel">
//             <h2>Extra downloads (Android APK and more)</h2>
//             {(game.builds || []).length > 0 && (
//               <table className="table" style={{ marginBottom: 16 }}><tbody>
//                 {game.builds.map((b) => (
//                   <tr key={b.id}><td className="name"><b>{b.label}</b><span>{b.platform} · {formatBytes(b.size)}</span></td>
//                     <td><div className="acts"><a className="btn btn-sm" href={fileUrl(b.file)}>Download</a>
//                       <button className="btn btn-sm btn-danger" onClick={() => removeBuild(b)}>Remove</button></div></td></tr>
//                 ))}
//               </tbody></table>
//             )}
//             <form onSubmit={addBuild} className="form-grid">
//               <div className="field"><label htmlFor="bp">Platform</label>
//                 <select id="bp" name="platform" className="select" defaultValue="android">{PLATFORMS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
//               <div className="field"><label htmlFor="bl">Button label (optional)</label>
//                 <input id="bl" name="label" className="input" maxLength={40} placeholder="Android APK" /></div>
//               <div className="field full"><label htmlFor="bf">File</label>
//                 <input id="bf" name="build" type="file" accept=".apk,.aab,.zip,.exe,.msi,.dmg,.appimage,.ipa" className="input file" /></div>
//               <div><button className="btn" disabled={buildBusy}>{buildBusy ? 'Uploading...' : 'Add download'}</button></div>
//             </form>
//           </section>
//
//           <section className="panel">
//             <h2>Ad breaks inside your game</h2>
//             <p className="hint" style={{ marginBottom: 12 }}>The pre-roll ad needs nothing from the game. For ads between levels, the game tells this site when a natural pause happens.</p>
//             <div className="code">{SNIPPET}</div>
//           </section>
//         </>
//       )}
//     </>
//   );
// }
