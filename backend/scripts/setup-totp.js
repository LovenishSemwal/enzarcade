// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// // Usage: node scripts/setup-totp.js
// // Creates the authenticator secret, writes ADMIN_TOTP_SECRET into backend/.env, and saves a QR code
// // image (totp-qr.png) to scan once with Google Authenticator, Authy or 1Password. Delete the PNG afterwards.
// const fs = require('fs');
// const path = require('path');
// const QRCode = require('qrcode');
// const { newSecret } = require('../lib/totp');
//
// const envFile = path.join(__dirname, '..', '.env');
// const env = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
// const email = (env.match(/^ADMIN_EMAIL=(.*)$/m) || [])[1] || 'admin';
//
// if (/^ADMIN_TOTP_SECRET=./m.test(env) && !process.argv.includes('--force')) {
//   console.error('ADMIN_TOTP_SECRET already exists. Run with --force to replace it (the old authenticator entry stops working).');
//   process.exit(1);
// }
//
// const secret = newSecret();
// const uri = `otpauth://totp/Enz%20Arcade:${encodeURIComponent(email)}?secret=${secret}&issuer=Enz%20Arcade&algorithm=SHA1&digits=6&period=30`;
// const next = env.replace(/^ADMIN_TOTP_SECRET=.*\n?/m, '') + `${env.endsWith('\n') || !env ? '' : '\n'}ADMIN_TOTP_SECRET=${secret}\n`;
// fs.writeFileSync(envFile, next);
//
// const png = path.join(__dirname, '..', 'totp-qr.png');
// QRCode.toFile(png, uri, { width: 360, margin: 2 }).then(() => {
//   console.log('Secret saved to backend/.env.');
//   console.log('Scan this file with your authenticator app, then delete it: ' + png);
// });
