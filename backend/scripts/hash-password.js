// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// // Usage: node scripts/hash-password.js "your password"
// // Prints the ADMIN_PASSWORD_HASH line for backend/.env. The password itself is never stored.
// const crypto = require('crypto');
//
// const password = process.argv[2];
// if (!password || password.length < 8) {
//   console.error('Usage: node scripts/hash-password.js "<password of 8+ characters>"');
//   process.exit(1);
// }
// const N = 16384;
// const salt = crypto.randomBytes(16);
// const hash = crypto.scryptSync(password, salt, 64, { N, r: 8, p: 1 });
// console.log(`ADMIN_PASSWORD_HASH=scrypt:${N}:${salt.toString('base64url')}:${hash.toString('base64url')}`);
