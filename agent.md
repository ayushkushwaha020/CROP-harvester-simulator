# Repository Agent Ledger — Every Last Grain (`CROP-harvester-simulator`)

> Single-file orientation ledger for any AI agent or developer connected to this GitHub repository.

## 1. Repository & Contact Metadata
- **Project Name:** Every Last Grain — 3D Cornfield Harvesting Browser Game
- **GitHub Repository:** `https://github.com/ayushkushwaha020/CROP-harvester-simulator`
- **Remote (`origin`):** `https://github.com/ayushkushwaha020/CROP-harvester-simulator.git`
- **Active Branch:** `feat/crop-harvester-simulator`
- **Owner / Maintainer Contact:** `Ayush Kushwaha <ayushkush880@gmail.com>`
- **Local Workspace Path:** `F:\anti gravity\every-last-grain`
- **Initial Creation Date:** `2026-12-01` (first GitHub commit pushed `2026-12-03 11:05:02 +0530`)

---

## 2. Commit History & Count
- **Total Commits:** `16`
- **Recorded History:**
  1. `bb4cd7824d7c445b56866e42149a6a7692a6062b` | `2026-12-03 11:05:02 +0530` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: initialize Every Last Grain 3D cornfield harvesting simulator` (`27` files, `8,619` insertions)
  2. `3677d72` | `2026-12-03 11:27 +0530` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `docs: add agent.md repository ledger`
  3. `25e8137` | `2026-12-03 11:51 +0530` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `docs: add AGENTS.md and update agent.md ledger`
  4. `68fe3b4` | `2026-12-03 12:37 +0530` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `fix: add mobile touch controls, pointer-lock fallback, and responsive layout`
  5. `73211eb` | `2026-12-03 12:48 +0530` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: add fullscreen mode, scalable HUD/joystick, and minimal in-play UI` (fullscreen toggle, adjustable HUD/joystick scaling `70%–130%`, and unobstructed in-play HUD)
  6. `18850a0` | `2026-12-03 12:56 +0530` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `perf: optimize corn geometry, wind shader, shadows, and per-frame loops` (reduced stalk/leaf tris, removed EffectComposer passes, tuned shadows/pixelRatio)
  7. `f3d6a94` | `2026-12-03 20:57 +0530` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `fix: resolve council review gameplay, WebGL, mobile UX, and security findings`
  8. `0282724` | `2026-12-04` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: replace mobile Cut button with right-half tap/hold auto-cut & look`
  9. `9889d41` | `2026-12-04` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `fix: fix continuous cutting on tap/hold, double-click, and drag-orbit`
  10. `ac70122` | `2026-12-04` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `docs: add README.md with live Render game link`
  11. `564ba83` | `2026-12-05` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: add 4 switchable characters, crisp plaid textures, rare crops, crow flocks, grain orders, fever & yard upgrades`
  12. `564ba83..HEAD~2` | `2026-12-05` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `style: upgrade farmstead trees & clouds to crisp voxel blocks + 2048px shadows`
  13. `2dd03b3` | `2026-12-07` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: add pixel skin shading, contact AO, sky cycle, ambient chimes & RIFT telemetry`
  14. `ae806fc` | `2026-12-07` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: rename crops to Corn & Barley and add unlimited sequential auto-cart fleet`
  15. `HEAD` (`fix: apply Fever multiplier accurately, wire M mute, add Silo collision & polish HUD/clouds`) | `2026-12-08` | `Ayush Kushwaha <ayushkush880@gmail.com>` | Fixed Fever multiplier ordering in `sellBagAtHopper`, bound `M` mute hotkey, added solid Silo Hopper collider & harvest block-through check, fixed monotonic tool reach & stat rounding (`0.9 -> 1.0`, `Scythe 6.4m`), brightened sunlit clouds, docked Order cards safely under top HUD, and resumed gameplay directly when closing modals.
16. `HEAD` | `2026-12-11` | `Ayush Kushwaha <ayushkush880@gmail.com>` | `feat: add Harvest Reaper skin with hooded rig & back-strapped scythe` (5th switchable character preset with 7-piece peaked hood, crimson glowing eyes, and a torso-mounted cosmetic scythe with an extruded crescent blade; README & ledger updated)

---

## 3. Commands Used
### Dependency Installation & Verification
```bash
npm ci
npx tsc -b
npm run build
```
- **Local Development / Preview:**
  ```bash
  npm run dev -- --port 5173
  # Note: local Windows Application Control may block rollup.win32-x64-msvc.node during vite build; verify TypeScript via `npx tsc -b` and run full `vite build` in Linux CI/Render.
  ```

### Git & GitHub Workflow Commands
```bash
git init
git checkout -b feat/crop-harvester-simulator
git add .
git commit -m "feat: initialize Every Last Grain 3D cornfield harvesting simulator"
git remote add origin https://github.com/ayushkushwaha020/CROP-harvester-simulator.git
git push -u origin feat/crop-harvester-simulator
```

---

## 4. Render Deployment Configuration
- **Recommended Service Type:** **Static Site**
- **Branch:** `feat/crop-harvester-simulator` (or merge into `main`)
- **Root Directory:** *(leave blank)*
- **Build Command:** `npm ci && npm run build`
- **Publish Directory:** `dist`
- **IaC Blueprint:** `render.yaml` (static site build, SPA fallback rewrite, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`)
- **Alternative Web Service Start Command (if not using Static Site):** `npx serve -s dist -l $PORT`

---

## 5. Tech Stack & Project Structure
- **Frontend:** React `19.1.0`, TypeScript `~5.8.3`, Tailwind CSS `4.1.7` (`@tailwindcss/vite`), `lucide-react` `0.511.0`
- **3D Engine:** Three.js `0.176.0` (`WebGLRenderer`, `PMREMGenerator`, `InstancedMesh`, `MeshLambertMaterial` + `MeshStandardMaterial`, custom GPU `begin_vertex` wind/player-parting shader)
- **Bundler:** Vite `6.3.5` (chunk splitting configured in `vite.config.ts` for `three` and `react`)

### File & Symbol Map
- `index.html` — SEO metadata, Open Graph (`og-image.png`), Twitter Card, `VideoGame` JSON-LD, favicon, `apple-touch-icon.png`, and `<noscript>` crawler summary
- `public/favicon.svg`, `public/og-image.png`, `public/apple-touch-icon.png`, `public/robots.txt` — Static brand, PNG social card, iOS home-screen icon, and crawler assets
- `render.yaml` — Render Static Site blueprint with security headers and SPA routing
- `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json` — Vite + React + Tailwind v4 config (`manualChunks`, `chunkSizeWarningLimit: 700`) and full TypeScript app/node checking
- `src/App.tsx` (`App`), `src/main.tsx` — Main React shell with `<main>` landmark, `<ErrorBoundary>`, modals, WebGL context-loss recovery, and HUD wiring
- `src/types/game.ts` — TypeScript definitions (`PovMode`, `ToolId`, `UpgradeId`, `RobotUpgradeId`, `GameStatsSnapshot`, etc.)
- `src/data/gameData.ts` — Progression constants (`TOTAL_FIELD_LEVELS = 20`, `FIELD_UNLOCK_COST = 250`, `ROBOT_PURCHASE_COST = 180`), `TOOLS`, `UPGRADES`, `ROBOT_UPGRADES`, `SKILLS`, `RELICS`, and authoritative lookup maps
- `src/engine/CornfieldScene.ts` (`CornfieldScene`, `SaveState`) — Main Three.js loop, 1st/2nd/3rd-person POV camera, texel-snapped player shadow frustum, 3-field rendering window (`[prev, current, next]`), auto-unlock (`$250` + deadlock subsidy + Level 20 completion), and schema-validated `localStorage` persistence (`every_last_grain_multilevel_v1`)
- `src/engine/cornfield.ts` (`MultiLevelCornfield`, `getLevelBounds`, `getVisibleFieldLevels`, `generateRelics`) — 20 concentric field levels with 2D spatial bucket grid (`O(1)` local swath harvest & relic checks)
- `src/engine/cornGeometry.ts` (`buildCornStalkGeometry`, `buildCornLeafCanopyGeometry`, `buildCornCobsAndTasselGeometry`, `injectCornWindShader`) — Tapered zero-`alphaTest` leaves, cobs/tassels, and `begin_vertex` GPU wind/parting shader
- `src/engine/CharacterRig.ts` (`CharacterRig`) — Articulated stylized harvester character with 5 switchable presets (including the hooded `Harvest Reaper` with a cosmetic scythe strapped across the back) and full GPU resource disposal
- `src/engine/DeliveryRobot.ts` (`DeliveryRobot`) — Autonomous 3D rover hauling ~50% sack per trip and persisting hauling state across reloads
- `src/engine/farmsteadProps.ts` (`buildFarmsteadAndLandscape`) — Instanced trees, clouds, hay bales, windmill blades, silo, barn, tractor (zero global `PointLight`, full cleanup)
- `src/engine/proceduralTextures.ts` — Procedural soil, corn stalk/leaf/cob (no edge alpha bleed), corrugated metal, barn wood, meadow, glow sprite, and `ScaleDisplayBoard` textures
- `src/audio/soundEngine.ts` (`soundEngine`) — Zero-dependency Web Audio synthesizer with suspended-autoplay protection, buffer reuse, and mute sync
- `src/components/` — `ErrorBoundary.tsx`, `HUD.tsx`, `MobileControls.tsx`, `SupplyTerminalModal.tsx`, `JournalModal.tsx`, `ToastFeed.tsx`

---

## 6. SEO Audit Summary
- Accurate `<title>` (`Every Last Grain — 3D Cornfield Harvesting Browser Game`), `<meta name="description">`, `<meta name="keywords">`, `<meta name="robots">`, `<meta name="referrer">`, PNG Open Graph (`og-image.png`, `1200x630`), PNG `apple-touch-icon.png` (`180x180`), Twitter Card, `VideoGame` JSON-LD, `public/robots.txt`, `public/favicon.svg`, semantic `<main>`, `<noscript>` fallback, and `three`/`react` chunk splitting are all verified.
