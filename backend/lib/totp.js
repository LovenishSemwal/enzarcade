// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// // RFC 6238 time-based one-time codes (what Google Authenticator and similar apps generate).
// const crypto = require('crypto');
//
// const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
//
// function b32encode(buf) {
//   let bits = '';
//   let out = '';
//   for (const b of buf) bits += b.toString(2).padStart(8, '0');
//   for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
//   return out;
// }
//
// function b32decode(s) {
//   let bits = '';
//   for (const c of s.replace(/=+$/, '').toUpperCase()) {
//     const v = B32.indexOf(c);
//     if (v < 0) throw new Error('Invalid base32 secret');
//     bits += v.toString(2).padStart(5, '0');
//   }
//   const bytes = [];
//   for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
//   return Buffer.from(bytes);
// }
//
// function hotp(key, counter) {
//   const msg = Buffer.alloc(8);
//   msg.writeBigUInt64BE(BigInt(counter));
//   const h = crypto.createHmac('sha1', key).update(msg).digest();
//   const o = h[19] & 15;
//   const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
//   return String(n % 1e6).padStart(6, '0');
// }
//
// const newSecret = () => b32encode(crypto.randomBytes(20));
//
// // Returns the matched 30-second counter, or null. Allows one step of clock drift either way,
// // and refuses any counter at or below lastCounter so a code works only once.
// function verifyTotp(secret, code, lastCounter = 0, now = Date.now()) {
//   if (!/^\d{6}$/.test(code)) return null;
//   const key = b32decode(secret);
//   const current = Math.floor(now / 30000);
//   for (const d of [-1, 0, 1]) {
//     const c = current + d;
//     if (c <= lastCounter) continue;
//     const expected = Buffer.from(hotp(key, c));
//     if (crypto.timingSafeEqual(expected, Buffer.from(code))) return c;
//   }
//   return null;
// }
//
// module.exports = { newSecret, verifyTotp, hotp, b32decode, b32encode };
//
// if (require.main === module) {
//   // RFC 6238 test vector: secret "12345678901234567890", T=59s -> counter 1 -> 94287082 (8 digits) -> 287082 (6 digits)
//   const key = Buffer.from('12345678901234567890');
//   console.assert(hotp(key, 1) === '287082', 'hotp vector failed');
//   const secret = b32encode(key);
//   console.assert(verifyTotp(secret, '287082', 0, 59000) === 1, 'verify failed');
//   console.assert(verifyTotp(secret, '287082', 1, 59000) === null, 'replay not blocked');
//   console.assert(verifyTotp(secret, '000000', 0, 59000) === null, 'wrong code accepted');
//   console.log('totp self-check ok');
// }
