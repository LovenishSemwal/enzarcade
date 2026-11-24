// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// 'use client';
// import { API_URL } from './site';
//
// // All admin calls send the session cookie. Errors carry the server's plain-language message.
// export async function adminFetch(path, { method = 'GET', body } = {}) {
//   const res = await fetch(`${API_URL}/admin${path}`, {
//     method,
//     credentials: 'include',
//     headers: body ? { 'Content-Type': 'application/json' } : undefined,
//     body: body ? JSON.stringify(body) : undefined,
//     cache: 'no-store',
//   });
//   const data = await res.json().catch(() => ({}));
//   if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
//   return data;
// }
//
// // Multipart upload with progress (fetch cannot report upload progress).
// export function adminUpload(path, formData, { method = 'POST', onProgress } = {}) {
//   return new Promise((resolve, reject) => {
//     const xhr = new XMLHttpRequest();
//     xhr.open(method, `${API_URL}/admin${path}`);
//     xhr.withCredentials = true;
//     xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
//     xhr.onerror = () => reject(new Error('Network error. Is the API running?'));
//     xhr.onload = () => {
//       let data = {};
//       try { data = JSON.parse(xhr.responseText); } catch { /* not json */ }
//       if (xhr.status >= 200 && xhr.status < 300) resolve(data);
//       else reject(Object.assign(new Error(data.error || `Upload failed (${xhr.status})`), { status: xhr.status }));
//     };
//     xhr.send(formData);
//   });
// }
