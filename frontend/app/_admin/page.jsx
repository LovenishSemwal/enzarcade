// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// 'use client';
// import { useCallback, useEffect, useState } from 'react';
// import Link from 'next/link';
// import { adminFetch } from '@/lib/admin';
// import { fileUrl, formatCount } from '@/lib/site';
//
// export default function AdminGames() {
//   const [games, setGames] = useState(null);
//   const [err, setErr] = useState('');
//
//   const load = useCallback(async () => {
//     try { setGames((await adminFetch('/games')).games); } catch (e) { setErr(e.message); }
//   }, []);
//   useEffect(() => { load(); }, [load]);
//
//   const toggle = async (g) => {
//     const fd = { status: g.status === 'published' ? 'draft' : 'published' };
//     try {
//       await adminFetch(`/games/${g.id}`, { method: 'PUT', body: fd });
//       load();
//     } catch (e) { setErr(e.message); }
//   };
//   const remove = async (g) => {
//     if (!window.confirm(`Delete "${g.title}"? This removes the game files and cannot be undone.`)) return;
//     try { await adminFetch(`/games/${g.id}`, { method: 'DELETE' }); load(); } catch (e) { setErr(e.message); }
//   };
//
//   return (
//     <>
//       <div className="row-between" style={{ marginBottom: 24 }}>
//         <h1 style={{ fontSize: '2.2rem' }}>Games</h1>
//         <Link href="/admin/games/new" className="btn btn-play">Add game</Link>
//       </div>
//       {err && <div className="alert err" role="alert" style={{ marginBottom: 16 }}>{err}</div>}
//       {games === null ? <p className="lede">Loading...</p> : games.length === 0 ? (
//         <div className="empty">
//           <h2>No games yet</h2>
//           <p style={{ marginBottom: 18 }}>Upload your first game as a zip of its build folder.</p>
//           <Link href="/admin/games/new" className="btn btn-play">Add your first game</Link>
//         </div>
//       ) : (
//         <div className="panel" style={{ padding: 8 }}>
//           <table className="table">
//             <thead><tr><th></th><th>Game</th><th className="hide-sm">Status</th><th className="hide-sm">Plays</th><th></th></tr></thead>
//             <tbody>
//               {games.map((g) => (
//                 <tr key={g.id}>
//                   <td><img className="thumb" src={fileUrl(g.cover)} alt="" /></td>
//                   <td className="name"><b>{g.title}</b><span>{g.genre} · /play/{g.slug}{g.featured ? ' · featured' : ''}</span></td>
//                   <td className="hide-sm"><span className={`status ${g.status}`}>{g.status === 'published' ? 'Published' : 'Draft'}</span></td>
//                   <td className="hide-sm">{formatCount(g.plays)}</td>
//                   <td>
//                     <div className="acts">
//                       <Link href={`/admin/games/${g.id}`} className="btn btn-sm">Edit</Link>
//                       {g.status === 'published' && <Link href={`/play/${g.slug}`} target="_blank" className="btn btn-sm">View</Link>}
//                       <button className="btn btn-sm" onClick={() => toggle(g)}>{g.status === 'published' ? 'Unpublish' : 'Publish'}</button>
//                       <button className="btn btn-sm btn-danger" onClick={() => remove(g)}>Delete</button>
//                     </div>
//                   </td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       )}
//     </>
//   );
// }
