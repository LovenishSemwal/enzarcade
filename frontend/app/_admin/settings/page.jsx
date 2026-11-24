// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// 'use client';
// import { useEffect, useState } from 'react';
// import { adminFetch } from '@/lib/admin';
//
// export default function Settings() {
//   const [s, setS] = useState(null);
//   const [err, setErr] = useState('');
//   const [ok, setOk] = useState('');
//
//   useEffect(() => { adminFetch('/settings').then((d) => setS(d.settings)).catch((e) => setErr(e.message)); }, []);
//   const set = (k) => (e) => setS((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
//
//   const save = async (e) => {
//     e.preventDefault();
//     setErr(''); setOk('');
//     try { setS((await adminFetch('/settings', { method: 'PUT', body: s })).settings); setOk('Saved. The site picks this up within a minute.'); } catch (ex) { setErr(ex.message); }
//   };
//
//   if (!s) return err ? <div className="alert err">{err}</div> : <p className="lede">Loading...</p>;
//   return (
//     <>
//       <h1 style={{ fontSize: '2.2rem', marginBottom: 20 }}>Ads and settings</h1>
//       {err && <div className="alert err" role="alert" style={{ marginBottom: 16 }}>{err}</div>}
//       {ok && <div className="alert ok" role="status" style={{ marginBottom: 16 }}>{ok}</div>}
//       <form onSubmit={save} className="panel">
//         <h2>Google ads</h2>
//         <div className="form-grid">
//           <label className="check full"><input type="checkbox" checked={s.adsEnabled} onChange={set('adsEnabled')} /> Turn ads on</label>
//           <div className="field"><label htmlFor="pub">AdSense publisher ID</label>
//             <input id="pub" className="input" value={s.adsenseClient} onChange={set('adsenseClient')} placeholder="ca-pub-1234567890123456" />
//             <span className="hint">From your AdSense account. Needed for pre-roll and between-level ads and for /ads.txt.</span></div>
//           <div className="field"><label htmlFor="slot">Banner ad slot ID (optional)</label>
//             <input id="slot" className="input" value={s.bannerSlot} onChange={set('bannerSlot')} placeholder="1234567890" />
//             <span className="hint">A display ad unit shown beside the game. Leave empty for no banner.</span></div>
//           <label className="check full"><input type="checkbox" checked={s.adTestMode} onChange={set('adTestMode')} /> Test mode (no real ads, safe while building the site)</label>
//         </div>
//         <p className="hint" style={{ marginTop: 14 }}>Pre-roll and between-level ads use Google&apos;s Ad Placement API, which Google must approve for your AdSense account before real ads appear. Turn test mode off only after approval.</p>
//         <div style={{ marginTop: 20 }}><button className="btn btn-play">Save settings</button></div>
//       </form>
//     </>
//   );
// }
