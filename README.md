# Enz Arcade — Next.js + Express (no DB)

Itch.io-style indie games platform. **No DB** — game metadata ek `games.json` file mei save hota hai, actual files (cover, screenshots, build .zip) `backend/uploads/` folder mei disk pe save hoti hain. Hostinger / kisi bhi host ki disk space hi use hoti hai.

## DB kyun nahi?

- **Hostinger disk space** = server ka hard drive. Yahan game files save hoti hain.
- **DB (MySQL/Postgres)** = structured data ke liye. Fast search/filter/sort ke liye bani hoti hai.
- Chhoti site ke liye `games.json` file bhi chalegi. Scale krna ho toh baad mei DB plug kr dena, API shape same rahegi.

## Structure

```
enz Arcade/
├── README.md
├── backend/                  # Express API — port 5000
│   ├── server.js
│   ├── upload.js             # multer config (cover/screenshots/build)
│   ├── data/
│   │   ├── data.js           # static reference: jams, categories
│   │   ├── store.js          # JSON file read/write helpers
│   │   ├── games.json        # ← uploaded games metadata (auto-created, starts [])
│   │   └── threads.json      # ← community threads (auto-created, starts [])
│   ├── routes/
│   │   ├── games.js          # GET list/detail, POST (multer upload)
│   │   ├── jams.js
│   │   ├── developers.js     # derived from games
│   │   └── misc.js           # categories, threads, auth
│   └── uploads/              # ← actual game files land here, by game id
│       └── <gameId>/
│           ├── cover-*.png
│           ├── screenshots-*.jpg
│           └── build-*.zip
└── frontend/                 # Next.js 14 — port 3000
    ├── app/                  # pages
    ├── components/
    ├── context/              # cart, toast, auth
    └── lib/                  # api.js, constants.js
```

## Setup (first time)

### 1. Backend

```bash
cd backend
npm install
npm run dev     # ya: npm start
```

Server: `http://localhost:5000`
Check: `http://localhost:5000/api/health`
Uploads served at: `http://localhost:5000/uploads/<gameId>/<filename>`

### 2. Frontend

Naya terminal:

```bash
cd frontend
npm install
npm run dev
```

Site: `http://localhost:3000`

> `frontend/.env.local` mei `NEXT_PUBLIC_API_URL=http://localhost:5000/api` hai. Agar backend different port/host pe chalaa raha hai toh yahan badal.

## Upload kaise hoga

1. `/upload` par ja
2. Form bhar: title, dev name, desc, cover image, screenshots, build .zip
3. **Publish** dabaao
4. Files `backend/uploads/<id>/` mei save hongi, metadata `games.json` mei append hoga
5. `/game/<id>` par naya page live — screenshot carousel, download button, sab real
6. Home page pe bhi dikhega ab (template data nahi, tera actual game)

## API endpoints

| Method | Path | Kaam |
|--------|------|------|
| GET    | `/api/health` | Health check |
| GET    | `/api/games` | List games (query: `genre`, `price`, `platform`, `tag`, `q`, `sort`) |
| GET    | `/api/games/:id` | Game detail + developer + similar |
| POST   | `/api/games` | **Real multipart upload** — fields: title, desc, dev, genre, price, tier, tags, platforms; files: cover, screenshots[], build |
| GET    | `/api/jams` | Platform-hosted jams |
| GET    | `/api/jams/:id` | Jam detail |
| GET    | `/api/developers` | Developers (derived from uploaded games) |
| GET    | `/api/developers/:id` | Developer + their games |
| GET    | `/api/categories` | Genre list with live game counts |
| GET    | `/api/threads` | Community threads |
| POST   | `/api/threads` | Create thread |
| POST   | `/api/auth/login` | Fake login (returns demo token + user) |

## Hostinger pe host krne par

- Node hosting plan chahiye (Business+ par Node available hai, shared hosting pe nahi)
- Backend ko `pm2`/systemd se chalaa, frontend ko `next build && next start` ya `next export` (agar static chahiye)
- `backend/uploads/` folder persistent disk pe honi chahiye (naye deploy pe wipe na ho)
- Bada build file wgera store karne ke liye Cloudinary / S3 / Supabase Storage bhi laga sakte hain baad mei — multer config ek line mei swap ho jayegi

## Notes

- Fresh install par site completely empty hogi — jaise tune bola tha, bina upload ke koi fake game nahi dikhega
- Developer profile automatically ban jayega jab upload hoga (dev name se)
- Category counts live update honge games se
- Jams aur categories static hain (platform-level content, user upload nahi)
- Login aur cart abhi localStorage mei hain — baad mei backend JWT / session laga sakte hain
