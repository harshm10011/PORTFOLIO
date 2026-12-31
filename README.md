# Harsh Mehrotra — 3D Interactive Portfolio & Admin Panel

An interactive cozy nighttime bedroom 3D portfolio built with **Blender**, **Bloodshot (MetalRT)**, **Three.js (WebGL2 HDR)**, **React/Vite**, and a connected **password-protected Admin Panel CMS** synced live via Server-Sent Events (SSE).

## Structure

- **`apps/portfolio/`** (`:5175`) — Main 3D bedroom portfolio with 8 camera-guided stops (`Welcome`, `Work`, `Experience`, `Beyond work`, `Bookshelf`, `About me`, `Kind words`, `Say hi`), live lamp toggle, procedural PBR maps, PMREM night HDR environment, `4×` MSAA half-float `EffectComposer` with selective bloom/lens grade, volumetric moonlight, window rain, grounded contact shadows, and playable `LINK QUEST` handheld console. Press **`G`** to toggle `Cinema HDR` ↔ `Balanced`.
- **`apps/admin/`** (`:5174`) — Password-protected Admin CMS with live CRUD editors across every section, reorder/delete, file uploads (résumé PDF, cover images), JSON backup export/import, and reset to defaults.
- **`apps/api/`** (`:3001`) — Zero-dependency Node ESM REST + SSE API server backed by `data/content.json` and HMAC-signed Bearer token auth.
- **`blender/bedroom.blend`** — Source Blender scene exported to `apps/portfolio/public/models/bedroom.glb`.
- **`bloodshot-studies/`** — Bloodshot MetalRT artwork & modular study source (`studio_saturn.blood`, `night_studio/` with `--set level=0..9`).
- **`.agents/skills/`** — Installed Three.js rendering skills (`marginsystems/threejs-game-rendering`).

## Quick Start

```sh
npm install
cp apps/api/.env.example apps/api/.env   # set your own ADMIN_PASSWORD & TOKEN_SECRET
npm run dev
```

- **Portfolio:** http://localhost:5175
- **Admin Panel:** http://localhost:5174
- **API:** http://localhost:3001

## Security Note

Never commit `apps/api/.env` (already ignored in `.gitignore`). Change `ADMIN_PASSWORD` and `TOKEN_SECRET` before deploying publicly.
