# Every Last Grain (`CROP-harvester-simulator`)

**Play Live:** https://crop-harvester-simulator.onrender.com/

A 3D cornfield harvesting and farm progression browser game built with **Three.js**, **React**, **TypeScript**, and **Tailwind CSS**.

## Features
- **20 Concentric Cornfield Levels & Rare Crops:** Harvest dense 3D cornfields with GPU wind-sway, soil bump-mapping, and rare **Starlight Sun-Corn** (`3.2x` value) + **Crimson Turbo Maize** (`-6s` Frenzy CD).
- **5 Switchable Characters (`C` or Shop):** Swap live between `Sunny Homestead`, `Prairie Ranger`, `Harvest Ace`, `Bio-Agri Cadet`, and the hooded `Harvest Reaper` (crescent scythe strapped across the back) with crisp pixel-plaid textures and custom headgear.
- **Fever Combos, Grain Orders & Crow Flocks:** Stack **Harvest Fever (`x1–x3`)**, beat timed **Grain Orders**, scare swooping **Crow Flocks** for bonus cash, and upgrade your **Farmstead Silo Yard** (`Brick Grain Dryer`, `High-Lift Auger`, `Co-op Truck`).
- **Tool & Gear Progression:** Upgrade harvesting tools, bag capacity, swath radius, movement boots, and autonomous Delivery Robot.
- **Autonomous Delivery Robot:** Deploy a farm delivery robot to shuttle harvested grain from your bag to the Hopper.
- **Skills & Sunken Relics:** Level up to earn Skill Points, unlock `Frenzy` (`Q`) and passive bonuses, and uncover hidden relics.
- **Desktop & Mobile Controls:** Pointer-lock + drag-orbit fallback on desktop, and virtual joystick + right-half tap/hold continuous auto-cut on mobile.

## Controls
- **Move:** `WASD` / `Arrow Keys` (Desktop) or **Left Virtual Joystick** (Mobile)
- **Cut / Harvest:** Hold `Left Mouse` / `E` / `Double-Click` (Desktop) or **Tap / Press-and-Hold Right Half** (Mobile)
- **Camera:** `Mouse` / **Swipe** (Mobile)
- **Switch POV:** `1` / `2` / `3` / `V`
- **Switch Character:** `C` (or Shop selector)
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
