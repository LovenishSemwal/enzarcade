// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// const express = require('express');
// const multer = require('multer');
// const path = require('path');
// const fs = require('fs');
// const crypto = require('crypto');
// const config = require('../config');
// const { getGames, saveGames, getSettings, saveSettings } = require('../data/store');
// const { GENRES, slugify, parseGameFields, RESERVED_SLUGS } = require('../lib/games');
// const { extractGameZip } = require('../lib/zip');
// const auth = require('../lib/auth');
//
// const { UPLOADS_DIR, GAMES_DIR } = config;
// const TMP_DIR = path.join(UPLOADS_DIR, '_tmp');
// fs.mkdirSync(TMP_DIR, { recursive: true });
//
// const router = express.Router();
// const fail = (status, message) => Object.assign(new Error(message), { status });
// const MB = 1024 * 1024;
//
// // ---------- uploads ----------
// const IMAGE_EXT = /^\.(png|jpe?g|webp|gif)$/i;
// const BUILD_EXT = /^\.(apk|aab|zip|exe|msi|dmg|appimage|ipa)$/i;
// const FIELD_RULES = {
//   cover: (n) => IMAGE_EXT.test(path.extname(n)),
//   screenshots: (n) => IMAGE_EXT.test(path.extname(n)),
//   gameZip: (n) => /^\.zip$/i.test(path.extname(n)),
//   build: (n) => BUILD_EXT.test(path.extname(n)),
// };
// const upload = multer({
//   storage: multer.diskStorage({
//     destination: TMP_DIR,
//     filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(file.originalname).toLowerCase()),
//   }),
//   fileFilter: (req, file, cb) => {
//     const ok = FIELD_RULES[file.fieldname];
//     if (!ok) return cb(fail(400, 'Unexpected file field: ' + file.fieldname));
//     if (!ok(file.originalname)) return cb(fail(400, `${file.fieldname}: file type not allowed (${path.extname(file.originalname) || 'no extension'}).`));
//     cb(null, true);
//   },
//   limits: { fileSize: 500 * MB, files: 12 },
// });
// const gameUpload = upload.fields([
//   { name: 'gameZip', maxCount: 1 },
//   { name: 'cover', maxCount: 1 },
//   { name: 'screenshots', maxCount: 8 },
// ]);
//
// const flat = (files) => Object.values(files || {}).flat();
// const cleanupTmp = (files) => flat(files).forEach((f) => fs.rmSync(f.path, { force: true }));
// const publicPath = (slug, name, sub = '') => `/uploads/${slug}/${sub ? sub + '/' : ''}${name}`;
// const diskPath = (publicUrl) => path.join(UPLOADS_DIR, publicUrl.replace(/^\/uploads\//, ''));
//
// function checkSize(file, maxMb, label) {
//   if (file && file.size > maxMb * MB) throw fail(400, `${label} is over ${maxMb} MB.`);
// }
// function checkImages(files) {
//   checkSize(files.cover?.[0], 4, 'The cover image');
//   (files.screenshots || []).forEach((f) => checkSize(f, 4, 'A screenshot'));
// }
//
// function storeImage(file, slug, prefix) {
//   const dir = path.join(UPLOADS_DIR, slug);
//   fs.mkdirSync(dir, { recursive: true });
//   const name = `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}${path.extname(file.originalname).toLowerCase()}`;
//   fs.renameSync(file.path, path.join(dir, name));
//   return publicPath(slug, name);
// }
//
// // Extract to a side folder first so a bad zip never breaks a live game.
// function installGame(zipPath, slug) {
//   const staging = path.join(GAMES_DIR, `.${slug}-new`);
//   try {
//     const info = extractGameZip(zipPath, staging);
//     const finalDir = path.join(GAMES_DIR, slug);
//     fs.rmSync(finalDir, { recursive: true, force: true });
//     fs.renameSync(staging, finalDir);
//     return info;
//   } catch (e) {
//     fs.rmSync(staging, { recursive: true, force: true });
//     throw e.status ? e : fail(400, e.message);
//   }
// }
//
// const unfeatureOthers = (games, keepId) => games.forEach((g) => { if (g.id !== keepId) g.featured = false; });
//
// // ---------- auth ----------
// // Step 1: email + password.
// router.post('/login', auth.sameSiteOnly, auth.loginGuard, async (req, res, next) => {
//   try {
//     if (!auth.enabled()) return res.status(503).json({ error: 'Admin login is not configured on the server.' });
//     const result = await auth.startLogin(req, req.body?.email, req.body?.password);
//     if (!result) return res.status(401).json({ error: 'Wrong email or password.' });
//     res.json({ step: 'otp', ...result });
//   } catch (e) { console.error('login error:', e.message); res.status(500).json({ error: 'Sign-in failed. Try again.' }); }
// });
// // Step 2: the 6-digit code from the authenticator app.
// router.post('/verify', auth.sameSiteOnly, auth.loginGuard, (req, res) => {
//   if (!auth.verifyCode(req, String(req.body?.challenge || ''), req.body?.code)) return res.status(401).json({ error: 'That code is wrong or has expired.' });
//   auth.createSession(req, res);
//   res.json({ ok: true });
// });
// router.post('/logout', auth.sameSiteOnly, (req, res) => { auth.destroySession(req, res); res.json({ ok: true }); });
// router.get('/me', (req, res) => res.json({ signedIn: Boolean(auth.currentSession(req)) }));
//
// router.use(auth.requireAdmin);
//
// // ---------- games ----------
// router.get('/games', (req, res) => {
//   res.json({ games: getGames().sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)), genres: GENRES });
// });
// router.get('/games/:id', (req, res) => {
//   const game = getGames().find((g) => g.id === req.params.id);
//   if (!game) return res.status(404).json({ error: 'Game not found' });
//   res.json({ game, genres: GENRES });
// });
//
// router.post('/games', gameUpload, (req, res, next) => {
//   const files = req.files || {};
//   let slug;
//   let createdAssets = false;
//   try {
//     const { data, error } = parseGameFields(req.body);
//     if (error) throw fail(400, error);
//     const zip = files.gameZip?.[0];
//     const cover = files.cover?.[0];
//     if (!zip) throw fail(400, 'Upload the game zip.');
//     if (!cover) throw fail(400, 'Upload a cover image.');
//     checkSize(zip, config.MAX_ZIP_MB, 'The game zip');
//     checkImages(files);
//
//     slug = slugify(req.body.slug || data.title);
//     if (!slug || RESERVED_SLUGS.has(slug)) throw fail(400, 'Choose a different slug.');
//     const games = getGames();
//     if (games.some((g) => g.slug === slug)) throw fail(409, `A game with the slug "${slug}" already exists.`);
//
//     const info = installGame(zip.path, slug);
//     createdAssets = true;
//     const now = new Date().toISOString();
//     const game = {
//       id: crypto.randomUUID(),
//       slug,
//       ...data,
//       engine: info.engine,
//       cover: storeImage(cover, slug, 'cover'),
//       screenshots: (files.screenshots || []).map((f) => storeImage(f, slug, 'shot')),
//       builds: [],
//       plays: 0,
//       createdAt: now,
//       updatedAt: now,
//     };
//     if (game.featured) unfeatureOthers(games, game.id);
//     games.push(game);
//     saveGames(games);
//     res.status(201).json({ game });
//   } catch (e) {
//     if (createdAssets && slug) {
//       fs.rmSync(path.join(GAMES_DIR, slug), { recursive: true, force: true });
//       fs.rmSync(path.join(UPLOADS_DIR, slug), { recursive: true, force: true });
//     }
//     next(e);
//   } finally {
//     cleanupTmp(files);
//   }
// });
//
// router.put('/games/:id', gameUpload, (req, res, next) => {
//   const files = req.files || {};
//   try {
//     const games = getGames();
//     const game = games.find((g) => g.id === req.params.id);
//     if (!game) throw fail(404, 'Game not found');
//     const { data, error } = parseGameFields(req.body, { partial: true });
//     if (error) throw fail(400, error);
//     checkImages(files);
//     const zip = files.gameZip?.[0];
//     checkSize(zip, config.MAX_ZIP_MB, 'The game zip');
//
//     if (zip) game.engine = installGame(zip.path, game.slug).engine;
//     if (files.cover?.[0]) {
//       fs.rmSync(diskPath(game.cover), { force: true });
//       game.cover = storeImage(files.cover[0], game.slug, 'cover');
//     }
//     let remove = [];
//     try { remove = JSON.parse(req.body.removeScreenshots || '[]'); } catch { /* ignore */ }
//     game.screenshots = (game.screenshots || []).filter((s) => {
//       if (!remove.includes(s)) return true;
//       fs.rmSync(diskPath(s), { force: true });
//       return false;
//     });
//     for (const f of files.screenshots || []) {
//       if (game.screenshots.length >= 8) break;
//       game.screenshots.push(storeImage(f, game.slug, 'shot'));
//     }
//     Object.assign(game, data, { updatedAt: new Date().toISOString() });
//     if (data.featured) unfeatureOthers(games, game.id);
//     saveGames(games);
//     res.json({ game });
//   } catch (e) {
//     next(e);
//   } finally {
//     cleanupTmp(files);
//   }
// });
//
// router.delete('/games/:id', (req, res) => {
//   const games = getGames();
//   const game = games.find((g) => g.id === req.params.id);
//   if (!game) return res.status(404).json({ error: 'Game not found' });
//   fs.rmSync(path.join(GAMES_DIR, game.slug), { recursive: true, force: true });
//   fs.rmSync(path.join(UPLOADS_DIR, game.slug), { recursive: true, force: true });
//   saveGames(games.filter((g) => g.id !== game.id));
//   res.json({ ok: true });
// });
//
// // ---------- extra builds (APK etc.) ----------
// const PLATFORMS = ['android', 'windows', 'mac', 'linux', 'ios', 'other'];
// router.post('/games/:id/builds', upload.single('build'), (req, res, next) => {
//   const file = req.file;
//   try {
//     const games = getGames();
//     const game = games.find((g) => g.id === req.params.id);
//     if (!game) throw fail(404, 'Game not found');
//     if (!file) throw fail(400, 'Choose a build file.');
//     const platform = PLATFORMS.includes(req.body.platform) ? req.body.platform : 'android';
//     const dir = path.join(UPLOADS_DIR, game.slug, 'builds');
//     fs.mkdirSync(dir, { recursive: true });
//     const safe = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
//     const name = `${Date.now()}-${safe}`;
//     fs.renameSync(file.path, path.join(dir, name));
//     const build = {
//       id: crypto.randomBytes(6).toString('hex'),
//       platform,
//       label: String(req.body.label || '').trim().slice(0, 40) || { android: 'Android APK' }[platform] || platform,
//       file: publicPath(game.slug, name, 'builds'),
//       size: file.size,
//     };
//     game.builds = [...(game.builds || []), build];
//     game.updatedAt = new Date().toISOString();
//     saveGames(games);
//     res.status(201).json({ build, game });
//   } catch (e) {
//     if (file) fs.rmSync(file.path, { force: true });
//     next(e);
//   }
// });
// router.delete('/games/:id/builds/:buildId', (req, res) => {
//   const games = getGames();
//   const game = games.find((g) => g.id === req.params.id);
//   const build = game?.builds?.find((b) => b.id === req.params.buildId);
//   if (!build) return res.status(404).json({ error: 'Build not found' });
//   fs.rmSync(diskPath(build.file), { force: true });
//   game.builds = game.builds.filter((b) => b.id !== build.id);
//   game.updatedAt = new Date().toISOString();
//   saveGames(games);
//   res.json({ game });
// });
//
// // ---------- settings ----------
// router.get('/settings', (req, res) => res.json({ settings: getSettings() }));
// router.put('/settings', (req, res) => {
//   const b = req.body || {};
//   const client = String(b.adsenseClient || '').trim();
//   const slot = String(b.bannerSlot || '').trim();
//   if (client && !/^ca-pub-\d{10,20}$/.test(client)) return res.status(400).json({ error: 'AdSense publisher ID looks like ca-pub-1234567890123456.' });
//   if (slot && !/^\d{6,20}$/.test(slot)) return res.status(400).json({ error: 'Banner slot ID is digits only.' });
//   const settings = {
//     siteName: String(b.siteName || 'Enz Arcade').trim().slice(0, 40),
//     adsEnabled: !!b.adsEnabled,
//     adsenseClient: client,
//     bannerSlot: slot,
//     adTestMode: b.adTestMode !== false,
//   };
//   saveSettings(settings);
//   res.json({ settings });
// });
//
// module.exports = router;
