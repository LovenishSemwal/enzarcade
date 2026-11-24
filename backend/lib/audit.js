// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// const fs = require('fs');
// const path = require('path');
// const { DATA_DIR } = require('../config');
//
// const FILE = path.join(DATA_DIR, 'admin-audit.log');
// fs.mkdirSync(DATA_DIR, { recursive: true });
//
// // Append-only record of sign-ins and every change made from the admin. One JSON object per line.
// function audit(event, req, detail = {}) {
//   const line = JSON.stringify({ t: new Date().toISOString(), event, ip: req?.ip, ...detail });
//   fs.appendFile(FILE, line + '\n', () => {});
// }
//
// module.exports = { audit };
