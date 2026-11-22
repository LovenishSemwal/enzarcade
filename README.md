# Enz Arcade

A full-stack indie games platform where developers can publish their games and players can discover, browse, and download them. Built with Next.js on the frontend and Express on the backend, with no database — game metadata is persisted to a JSON file and actual game files (covers, screenshots, build archives) are stored directly on disk.

## What this site does

Enz Arcade is a self-hosted catalog and distribution platform for indie game developers. It provides:

- **A public storefront** where visitors can browse all published games, filter by genre, price, platform, and tags, and view detailed pages for each game with screenshots and a direct download link.
- **An upload workflow** for developers to publish new games — they fill in a form with the title, description, developer name, genre, tags, pricing (free, paid, or pay-what-you-want), and attach a cover image, up to eight screenshots, and the actual build file.
- **Auto-generated developer profiles**, created on the fly from the games that have been uploaded. Each developer gets their own page listing all their published titles.
- **Game jams** — platform-hosted events where developers can participate within a time window. These are seeded as static reference data since they represent platform-level programs.
- **A dashboard** where logged-in developers can view their uploaded games and platform-wide statistics.
- **A community section** scaffolded for future discussion threads and devlogs.

The site is designed to run as a standalone platform owned entirely by the operator — no third-party services are required to publish or serve games.

## Why no database?

For a small-to-medium scale platform, a full database adds operational overhead without proportional benefit. This project uses two separate storage layers that most hosting environments already provide:

- **Server disk space** stores the uploaded files directly — cover images, screenshots, and build archives all live in a folder structure organized by game ID.
- **A JSON file** (`games.json`) stores the game metadata — titles, descriptions, tags, prices, file paths, and timestamps.

If the platform grows large enough that querying, indexing, or concurrent write safety become bottlenecks, the storage layer can be swapped for PostgreSQL or any other database without changing the API contract — the route handlers simply read from a different source.

## Project structure

```
enz Arcade/
├── README.md
├── backend/                  # Express API — port 5000
│   ├── server.js             # entry point, routing, static file serving
│   ├── upload.js             # multer configuration for file uploads
│   ├── data/
│   │   ├── data.js           # static reference data (jams, categories)
│   │   ├── store.js          # JSON file read/write helpers
│   │   ├── games.json        # uploaded games metadata (auto-created, starts as [])
│   │   └── threads.json      # community threads (auto-created, starts as [])
│   ├── routes/
│   │   ├── games.js          # GET list/detail, POST (multipart upload)
│   │   ├── jams.js           # GET jams list and jam details
│   │   ├── developers.js     # derived from uploaded games
│   │   └── misc.js           # categories, threads, auth
│   └── uploads/              # actual game files land here, by game id
│       └── <gameId>/
│           ├── cover-*.png
│           ├── screenshots-*.jpg
│           └── build-*.zip
└── frontend/                 # Next.js 14 (App Router) — port 3000
    ├── app/                  # pages: /, /browse, /game/[id], /jams, /jam/[id],
    │                         #        /dev/[id], /upload, /dashboard, /community
    ├── components/           # Navbar, Footer, GameCard, JamCard, LoginModal, Art, etc.
    ├── context/              # cart, toast, and auth providers
    └── lib/                  # api client, shared constants
```

## Setup

### 1. Backend

```bash
cd backend
npm install
npm run dev    # or: npm start
```

The server will run at `http://localhost:5000`.

- Health check: `http://localhost:5000/api/health`
- Uploaded files are served at: `http://localhost:5000/uploads/<gameId>/<filename>`

### 2. Frontend

In a new terminal:

```bash
cd frontend
npm install
npm run dev
```

The site will run at `http://localhost:3000`.

The file `frontend/.env.local` contains `NEXT_PUBLIC_API_URL=http://localhost:5000/api`. If the backend is running on a different port or host, update this value.

## How the upload flow works

1. Navigate to `/upload`.
2. Fill in the form with the game title, developer name, description, genre, tags, pricing, cover image, optional screenshots, and the build file.
3. Click **Publish**.
4. The frontend sends a multipart request to the backend. The files are written to `backend/uploads/<gameId>/`, and the game metadata is appended to `games.json`.
5. The user is redirected to `/game/<gameId>`, where the new game page is live with its cover, screenshots, and a download button for the build.
6. Refreshing the home page will show the new game, and its genre will appear in the Browse by Genre section.

## API endpoints

| Method | Path                     | Description |
|--------|--------------------------|-------------|
| GET    | `/api/health`            | Health check |
| GET    | `/api/games`             | List games with optional filters: `genre`, `price`, `platform`, `tag`, `q`, `sort` |
| GET    | `/api/games/:id`         | Game detail, developer, and similar games |
| POST   | `/api/games`             | Multipart upload — fields: title, desc, dev, genre, price, tier, tags, platforms; files: cover, screenshots[], build |
| GET    | `/api/jams`              | Platform-hosted game jams |
| GET    | `/api/jams/:id`          | Jam detail |
| GET    | `/api/developers`        | Developers, derived from uploaded games |
| GET    | `/api/developers/:id`    | Developer profile and their games |
| GET    | `/api/categories`        | Genre list with live game counts |
| GET    | `/api/threads`           | Community threads |
| POST   | `/api/threads`           | Create a thread |
| POST   | `/api/auth/login`        | Demo login (returns a token and user object — not production-grade auth) |

## Hosting notes

- The backend requires a Node.js hosting environment. On shared hosting plans without Node support, this will not run — use a VPS, cloud instance, or a Node-capable hosting tier.
- Keep the backend process alive with `pm2`, `systemd`, or an equivalent process manager.
- The frontend can be deployed as a standard Next.js build (`next build && next start`) or exported statically if preferred.
- The `backend/uploads/` folder must live on persistent storage so that uploaded files are not wiped on redeploys.
- For larger-scale deployments, uploads can be moved to object storage (S3, Cloudinary, Supabase Storage, or similar). Only the multer storage configuration needs to change — the rest of the code remains the same.
- Set `CORS_ORIGIN` in the backend `.env` to the production frontend URL before deploying.

## Current state and notes

- A fresh install starts completely empty. No placeholder or template games are shown — the storefront only displays what has actually been uploaded.
- Developer profiles are created automatically on the first upload from a given developer name.
- Genre counts update live based on uploaded games. Categories with no games are hidden from the home page.
- Game jams and genre categories are seeded as static reference data since they are platform-level programs rather than user content.
- The login flow is currently a demo stub — it echoes back a token and stores the user locally. Replace it with proper authentication (JWT, Supabase Auth, Clerk, Auth0, or similar) before accepting real users.
- The cart is also client-side only and persists in localStorage.
