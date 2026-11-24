// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// 'use client';
// import { useCallback, useEffect, useState } from 'react';
// import Link from 'next/link';
// import { usePathname } from 'next/navigation';
// import { adminFetch } from '@/lib/admin';
//
// function LoginForm({ onDone }) {
//   const [step, setStep] = useState('password'); // password | otp
//   const [challenge, setChallenge] = useState('');
//   const [err, setErr] = useState('');
//   const [busy, setBusy] = useState(false);
//
//   const run = async (fn) => {
//     setBusy(true); setErr('');
//     try { await fn(); } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
//   };
//
//   const submitPassword = (e) => {
//     e.preventDefault();
//     const f = new FormData(e.currentTarget);
//     run(async () => {
//       const d = await adminFetch('/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } });
//       setChallenge(d.challenge); setStep('otp');
//     });
//   };
//   const submitCode = (e) => {
//     e.preventDefault();
//     const f = new FormData(e.currentTarget);
//     run(async () => {
//       await adminFetch('/verify', { method: 'POST', body: { challenge, code: f.get('code') } });
//       onDone();
//     });
//   };
//
//   if (step === 'otp') {
//     return (
//       <form className="login-box" onSubmit={submitCode}>
//         <h1 style={{ fontSize: '1.8rem' }}>Enter your code</h1>
//         <p className="hint">Open your authenticator app and enter the 6-digit code for Enz Arcade.</p>
//         {err && <div className="alert err" role="alert">{err}</div>}
//         <div className="field"><label htmlFor="code">6-digit code</label>
//           <input id="code" name="code" className="input" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus /></div>
//         <button className="btn btn-play" disabled={busy}>{busy ? 'Checking...' : 'Verify and sign in'}</button>
//         <div><button type="button" className="btn btn-sm" onClick={() => { setStep('password'); setErr(''); }}>Start over</button></div>
//       </form>
//     );
//   }
//   return (
//     <form className="login-box" onSubmit={submitPassword}>
//       <h1 style={{ fontSize: '1.8rem' }}>Admin sign in</h1>
//       {err && <div className="alert err" role="alert">{err}</div>}
//       <div className="field"><label htmlFor="e">Email</label><input id="e" name="email" type="email" className="input" autoComplete="username" required /></div>
//       <div className="field"><label htmlFor="p">Password</label><input id="p" name="password" type="password" className="input" autoComplete="current-password" required /></div>
//       <button className="btn btn-play" disabled={busy}>{busy ? 'Checking...' : 'Continue'}</button>
//     </form>
//   );
// }
//
// export default function AdminShell({ children }) {
//   const [state, setState] = useState('loading'); // loading | out | in
//   const path = usePathname();
//
//   const check = useCallback(async () => {
//     try { setState((await adminFetch('/me')).signedIn ? 'in' : 'out'); } catch { setState('out'); }
//   }, []);
//   useEffect(() => { check(); }, [check]);
//   // Signed out by the server (idle timeout)? Show the login again on the next focus.
//   useEffect(() => {
//     const onFocus = () => state === 'in' && check();
//     window.addEventListener('focus', onFocus);
//     return () => window.removeEventListener('focus', onFocus);
//   }, [state, check]);
//
//   const logout = async () => { await adminFetch('/logout', { method: 'POST' }).catch(() => {}); setState('out'); };
//
//   if (state === 'loading') return <div className="wrap page"><p className="lede">Loading...</p></div>;
//   if (state === 'out') return <LoginForm onDone={check} />;
//
//   return (
//     <>
//       <div className="admin-bar">
//         <div className="wrap row">
//           <Link href="/admin" className="brand"><span className="brand-mark" aria-hidden="true" />Admin</Link>
//           <nav aria-label="Admin">
//             <Link href="/admin" aria-current={path === '/admin' || path.startsWith('/admin/games') ? 'page' : undefined}>Games</Link>
//             <Link href="/admin/settings" aria-current={path === '/admin/settings' ? 'page' : undefined}>Ads and settings</Link>
//           </nav>
//           <div className="right">
//             <Link href="/" className="btn btn-sm" target="_blank">View site</Link>
//             <button className="btn btn-sm" onClick={logout}>Sign out</button>
//           </div>
//         </div>
//       </div>
//       <main className="wrap page">{children}</main>
//     </>
//   );
// }
