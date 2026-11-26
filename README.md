# Enz Arcade

An arcade of your own browser games. Games are added through code and committed with the project. Every game gets its own SEO page, play counter and optional Google ads (pre-roll and between levels). Android APKs can be attached to a game later.

- `frontend/` Next.js 14 site
- `backend/` Express API, game files and JSON data

## Run locally

```powershell
cd backend ; npm install ; npm start      # http://localhost:5000
cd frontend ; npm install ; npm run dev   # http://localhost:3000
```

## Adding a game

1. Build the game and zip the **contents** of its build folder (`dist` for Vite, the WebGL output for Unity). It must contain `index.html`.
   - Vite games need `base: './'` in `vite.config.js`, otherwise asset paths break.
   - Unity: enable Decompression Fallback in Player Settings (Publishing) so no special server headers are needed. Keep builds small for mobile.
2. In a folder outside the project, put the zip, a cover (16:10, about 1280x800), optional screenshots and a `game.json` copied from `backend/scripts/game.example.json`. Genres: Action, Adventure, Arcade, Casual, Platformer, Puzzle, Racing, Shooter, Simulation, Sports, Strategy, 3D.
3. Run:

   ```powershell
   cd backend ; node scripts/add-game.js C:\path\to\game.json
   ```

4. Check `/play/<slug>`, then commit `backend/data/games.json`, `backend/games/` and `backend/uploads/`.

Add `"video": "gameplay.mp4"` (16:9, no sound, about 5 to 10 seconds, a few MB at most) and the home page plays it behind the featured game. Cover and screenshots should be 16:9 too, ideally without menus or HUD.

To **update** a game, run the script again with the same `slug`. Include only what changes (plus `slug`); anything left out is kept. For an APK add `"builds": [{ "platform": "android", "label": "Android APK", "file": "game.apk" }]`. To **hide** a game use `"status": "draft"`. To remove one, delete its entry in `games.json` and its folders in `games/` and `uploads/`.

GitHub rejects files over 100 MB, so very large builds or APKs need Git LFS or a manual upload to the server.

`games.json` is the content. Play counts live in `data/plays.json`, which the live site writes and git ignores.

## Ads

Edit `backend/data/settings.json`: set `adsenseClient` to your `ca-pub-...` ID and `adsEnabled` to `true`. Keep `adTestMode` `true` until Google approves the Ad Placement API for your account. `bannerSlot` is an optional display ad unit ID. `/ads.txt` is generated from the publisher ID.

- Pre-roll: shown before the game starts (`prerollAds` per game).
- During play there are no automatic ads. The only ads are rewards the player chooses (Google H5 Games Ads, `adBreak` type `reward`). The game posts `{ source: 'enz', type: 'rewardCheck' }`, shows its button after `rewardReady`, posts `rewardShow` on the tap, handles `pause` and `resume`, and grants the reward on `rewardDone` with `ok: true`. `adBreak` messages from games are ignored.

## SEO

Each page has its own title, description, canonical URL and social image. Game pages add VideoGame and breadcrumb structured data. `/sitemap.xml` and `/robots.txt` are generated. Search and sort variants of Browse are set to noindex.

## Deploy on Hostinger (Business plan)

| Part | Address | How |
|---|---|---|
| Site | `enzarcade.com` | hPanel, Node.js web app, `frontend`, build `npm run build`, start `npm start` |
| API | `api.enzarcade.com` | Node.js web app, `backend`, start `npm start` |
| Games | `play.enzarcade.com` | Static subdomain serving a copy of `backend/games` (or point its document root there) |

Backend environment:

```
NODE_ENV=production
CORS_ORIGIN=https://enzarcade.com
```

Leave `DATA_DIR`, `UPLOADS_DIR` and `GAMES_DIR` unset so deployed code and games stay together. Make sure a redeploy does not delete `backend/data/plays.json`, or play counts reset.

Frontend environment (set before building, values are baked in):

```
NEXT_PUBLIC_SITE_URL=https://enzarcade.com
NEXT_PUBLIC_API_URL=https://api.enzarcade.com/api
NEXT_PUBLIC_GAMES_URL=https://play.enzarcade.com
NEXT_PUBLIC_CONTACT_EMAIL=...
```

If you skip the `play` subdomain, set `NEXT_PUBLIC_GAMES_URL=https://api.enzarcade.com/g` and the API serves the games itself.

## Admin (disabled)

The web admin and its login are commented out, not deleted: `frontend/app/_admin/`, `frontend/components/admin/`, `frontend/lib/admin.js`, `backend/routes/admin.js`, `backend/lib/{auth,totp,audit}.js` and `backend/scripts/{hash-password,setup-totp}.js`. To restore: uncomment those files, rename `_admin` to `admin`, uncomment the marked lines in `backend/server.js`, `backend/config.js` and `frontend/next.config.js`, and set the admin values in `backend/.env`.
