# Every Last Grain (`CROP-harvester-simulator`)

**Play Live:** https://crop-harvester-simulator.onrender.com/

A 3D cornfield harvesting and farm progression browser game built with **Three.js**, **React**, **TypeScript**, and **Tailwind CSS**.

## Features
- **20 Concentric Cornfield Levels:** Harvest dense 3D cornfields with GPU wind-sway and player-parting shaders.
- **Tool & Gear Progression:** Upgrade your harvesting tools, bag capacity, swath radius, movement boots, and crop contracts.
- **Autonomous Delivery Robot:** Deploy a farm delivery robot to shuttle harvested grain from your bag to the Hopper.
- **Skills & Sunken Relics:** Level up to earn Skill Points, unlock `Frenzy` (`Q`) and passive bonuses, and uncover hidden relics.
- **Desktop & Mobile Controls:** Pointer-lock + drag-orbit fallback on desktop, and virtual joystick + right-half tap/hold continuous auto-cut on mobile.

## Controls
- **Move:** `WASD` / `Arrow Keys` (Desktop) or **Left Virtual Joystick** (Mobile)
- **Cut / Harvest:** Hold `Left Mouse` / `E` / `Double-Click` (Desktop) or **Tap / Press-and-Hold Right Half** (Mobile)
- **Camera:** `Mouse` / **Swipe** (Mobile)
- **Switch POV:** `1` / `2` / `3` / `V`
- **Sell at Hopper:** `F`
- **Frenzy:** `Q` (when unlocked)
- **Shop / Supply Terminal:** `B`
- **Skills & Journal:** `J`
- **Pause / Menu:** `Esc`

## Local Development
```bash
npm ci
npx tsc -b
npm run dev -- --port 5173
```

## Tech Stack
- React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- Three.js (`InstancedMesh`, custom `begin_vertex` wind & parting shader, texel-snapped shadows)
