# 💬 ChatApp — MERN Stack Real-time Chat

**M**ongoDB (Mongoose) · **E**xpress · **R**eact (Vite) · **N**ode.js + **Socket.io** + **Cloudinary**

Features: register/login with your own ID · real-time 1-to-1 chat (Socket.io) · online status + typing indicator · photo/video sharing via Cloudinary · message history in MongoDB · **installable on mobile** (PWA + Capacitor Android build included).

## Project structure
```
chat-app-mern/
├── package.json          # root scripts: install-all / build / start
├── server/               # Express + Socket.io + MongoDB API
│   ├── server.js         # entry: HTTP + Socket.io, serves React build in production
│   ├── config/db.js      # MongoDB connection + demo-user seeding
│   ├── models/           # User.js, Message.js (Mongoose schemas)
│   ├── routes/           # authRoutes.js, chatRoutes.js (history + upload)
│   ├── middleware/       # JWT auth
│   ├── utils/            # Cloudinary/local upload, response formatters
│   └── uploads/          # local fallback when Cloudinary keys are blank
└── client/               # React + Vite frontend (PWA)
    ├── src/App.jsx       # auth, chat UI, Socket.io client, uploads, install prompt
    ├── public/           # manifest.webmanifest, sw.js, icon.svg  ← makes it installable
    └── capacitor.config.json  ← wraps this same app into an Android app (APK/AAB)
```

## Run locally
```bash
npm run install-all        # installs root + server + client
cp server/.env.example server/.env
npm start                  # production mode: Express serves the built React app (needs build first, next step)
```
For development (hot reload):
```bash
npm run build              # build React once (for `npm start` mode)
# — or during development —
npm run server             # terminal 1: API + Socket.io on :5000
npm run client             # terminal 2: Vite dev server on :5173 (proxies /api + /socket.io)
```
Open http://localhost:5000 (or :5173 in dev). Demo logins (auto-created): `aarav@demo.chat`, `priya@demo.chat`, `rohan@demo.chat` — password `123456`.

### Database — MongoDB Atlas (free, permanent)
1. Create a free cluster at https://cloud.mongodb.com → **Database → Connect → Drivers** → copy the connection string.
2. Database user: create username/password. **Network Access → Add IP → 0.0.0.0/0** (so your host can connect).
3. Put it in `server/.env`: `MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/chatapp?retryWrites=true&w=majority`
4. Restart. Users/messages/photos-links are now permanently stored in MongoDB.

> Without `MONGODB_URI` the server falls back to an **in-memory** MongoDB for quick local demo (data resets on restart). Always set the URI when hosting.

### Media — Cloudinary (free)
1. Get keys from https://cloudinary.com/console
2. In `server/.env`: `CLOUDINARY_CLOUD_NAME=`, `CLOUDINARY_API_KEY=`, `CLOUDINARY_API_SECRET=`
3. Restart — uploads go to your Cloudinary `chat-app-mern` folder; the DB stores only the URL. Blank keys = files saved in `server/uploads/` locally.

---

## 🌐 Host it (you said you'll host it — easiest ways)

### Option A — One service (recommended, simplest): Render or Railway
Everything (API + Socket.io + React website) runs from this one repo.

1. Push this folder to a **GitHub** repo.
2. **MongoDB Atlas**: create the free cluster above, copy `MONGODB_URI`.
3. **Render** (render.com) → New **Web Service** → connect the repo:
   - Build Command: `npm run build`
   - Start Command: `npm start`
   - Environment variables: `MONGODB_URI`, `JWT_SECRET` (long random text), `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET`, `NODE_ENV=production`
   - **Railway** works the same: new project from repo, set the same variables; it uses the root `package.json` scripts.
4. Deploy → you get a public URL like `https://chatapp.onrender.com`. Share it — friends register their own ID there.

> ⚠️ Keep the app on **one** service like this if you can: Socket.io needs a long-lived server (serverless-only hosts like plain Vercel don't run Socket.io well for the backend).

### Option B — Split hosting
- Backend (this `server/`) on Render/Railway as above.
- Frontend (`client/`) on Vercel/Netlify: build `npm run build`, publish `dist`, and set env **`VITE_API_URL=https://your-backend-url`** before building. CORS is already open (`origin: '*'`).

---

## 📱 How mobile install works (2 ways, same codebase)

### Way 1 — PWA install (no Play Store, works now) ✅ built in
The React app ships a **web app manifest + service worker** (`client/public/manifest.webmanifest`, `sw.js`). Browsers treat a site with those + HTTPS as an installable app:
- **Android/Chrome:** open your hosted URL → Chrome shows **“Install app”** (or ⋮ Menu → *Install app/Add to Home screen*) → icon appears on the home screen, opens full-screen like a native app.
- **iPhone/Safari:** Share ⬆️ → **Add to Home Screen**.
- The app itself has an **Install** button that triggers Chrome's install prompt automatically.
- ⚠️ PWA install requires **HTTPS** (Render/Railway/Vercel URLs are HTTPS automatically) and a **public URL** — `localhost` won't install on a phone.

### Way 2 — Real Android app / Play Store (Capacitor) 🤖 included
`client/capacitor.config.json` + `@capacitor/*` deps are included to wrap the *same* React build into a native Android app:
```bash
cd client
npm install
npm run build
npx cap add android      # first time only (needs Android Studio / SDK installed)
npx cap sync
npx cap open android     # opens Android Studio → Build → Build App Bundle (AAB) for Play Store,
                         # or Build APK to send/install directly on phones
```
- **Share APK directly:** build the APK in Android Studio and send the file to friends — they tap it to install (allow “install from unknown sources”). Free, no store needed.
- **Play Store:** upload the signed `.aab` in Play Console (one-time $25 developer account). Same code, store listing, updates like any app.
- iPhone native build: `npx cap add ios` on a Mac with Xcode (PWA install above is the simpler iPhone path).

> The mobile app (both ways) talks to your hosted server over the internet — set `VITE_API_URL` when building the Capacitor APK if your backend is hosted separately: `VITE_API_URL=https://your-backend.onrender.com npm run build`.

## API summary
| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account (name, email, password) |
| POST | `/api/auth/login` | Login → JWT |
| GET | `/api/me` · `/api/users` | My profile · all users (sidebar) |
| GET | `/api/chats/:userId/messages` | Chat history with one person |
| POST | `/api/upload` | Photo/video upload → Cloudinary URL (auth, multipart `file`) |
| Socket.io | `join`, `send_message`, `typing`, `online_users` | Real-time chat, presence, typing |
