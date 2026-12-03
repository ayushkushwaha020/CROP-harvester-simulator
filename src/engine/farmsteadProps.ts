import * as THREE from 'three';
import { HALF_LOT, HOPPER_INTERACT_RADIUS, HOPPER_POS } from './cornfield';
import {
  createBarnWoodTexture,
  createCorrugatedMetalTextures,
  ScaleDisplayBoard,
} from './proceduralTextures';

export interface AnimatedFarmProps {
  hopperRing: THREE.Mesh;
  siloTurbine: THREE.Group;
  windmillWheel: THREE.Group;
  clouds: THREE.Group;
  beaconLight: THREE.Mesh;
  scaleBoard: ScaleDisplayBoard;
}

export function buildFarmsteadAndLandscape(scene: THREE.Scene): AnimatedFarmProps {
  const { map: metalMap, bumpMap: metalBump } = createCorrugatedMetalTextures();
  const barnWoodMap = createBarnWoodTexture();

  // --- 1. Concrete Silo & Weigh Hopper Station ---
  const hub = new THREE.Group();
  hub.position.set(HOPPER_POS.x, 0, HOPPER_POS.z);

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 0.16, 7.0),
    new THREE.MeshStandardMaterial({ color: 0x6b6761, roughness: 0.9, metalness: 0.05 }),
  );
  slab.position.y = 0.06;
  slab.receiveShadow = true;
  hub.add(slab);

  // Silo body with corrugated steel
  const siloMat = new THREE.MeshStandardMaterial({
    map: metalMap,
    bumpMap: metalBump,
    bumpScale: 0.04,
    metalness: 0.72,
    roughness: 0.34,
  });
  const siloBody = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 8.2, 24), siloMat);
  siloBody.position.set(-1.4, 4.1, -1.4);
  siloBody.castShadow = true;
  siloBody.receiveShadow = true;
  hub.add(siloBody);

  // Steel reinforcing hoops
  const hoopMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 });
  for (const hy of [1.6, 3.8, 6.0, 8.0]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.57, 0.04, 8, 24), hoopMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(-1.4, hy, -1.4);
    hub.add(hoop);
  }

  const siloRoof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.7, 24), siloMat);
  siloRoof.position.set(-1.4, 9.05, -1.4);
  siloRoof.castShadow = true;
  hub.add(siloRoof);

  // Spinning ventilator turbine on top of silo
  const siloTurbine = new THREE.Group();
  siloTurbine.position.set(-1.4, 10.05, -1.4);
  for (let b = 0; b < 6; b++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.04), hoopMat);
    fin.rotation.y = (b / 6) * Math.PI * 2;
    siloTurbine.add(fin);
  }
  hub.add(siloTurbine);

  // Glowing red-amber aircraft beacon on top
  const beaconLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffaa22 }),
  );
  beaconLight.position.set(-1.4, 10.45, -1.4);
  hub.add(beaconLight);

  // Silo Ladder
  const ladderRailGeo = new THREE.CylinderGeometry(0.03, 0.03, 7.8, 6);
  for (const lx of [-0.24, 0.24]) {
    const rail = new THREE.Mesh(ladderRailGeo, hoopMat);
    rail.position.set(-1.4 + lx, 4.0, 0.24);
    hub.add(rail);
  }
  const rungGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.48, 6);
  rungGeo.rotateZ(Math.PI / 2);
  for (let ry = 0.6; ry < 7.8; ry += 0.45) {
    const rung = new THREE.Mesh(rungGeo, hoopMat);
    rung.position.set(-1.4, ry, 0.24);
    hub.add(rung);
  }

  // Weigh Hopper Funnel
  const hopperMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.45,
    roughness: 0.38,
  });
  const hopperFunnel = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 0.52, 1.2, 8), hopperMat);
  hopperFunnel.position.set(1.25, 1.0, 1.2);
  hopperFunnel.castShadow = true;
  hub.add(hopperFunnel);

  const hopperBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.62, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 }),
  );
  hopperBase.position.set(1.25, 0.35, 1.2);
  hub.add(hopperBase);

  // Diagonal Auger Pipe from Hopper into Silo
  const augerPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 6.2, 10),
    hoopMat,
  );
  augerPipe.position.set(-0.05, 3.0, -0.05);
  augerPipe.rotation.set(-0.42, 0, 0.42);
  augerPipe.castShadow = true;
  hub.add(augerPipe);

  // Digital LED Scale Billboard
  const scaleBoard = new ScaleDisplayBoard();
  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.25, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, metalness: 0.6, roughness: 0.4 }),
  );
  boardFrame.position.set(1.5, 2.2, -1.7);
  boardFrame.rotation.y = Math.PI * 0.22;
  boardFrame.castShadow = true;
  hub.add(boardFrame);

  const boardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.08),
    new THREE.MeshBasicMaterial({ map: scaleBoard.texture }),
  );
  boardScreen.position.set(1.5 + Math.sin(Math.PI * 0.22) * 0.08, 2.2, -1.7 + Math.cos(Math.PI * 0.22) * 0.08);
  boardScreen.rotation.y = Math.PI * 0.22;
  hub.add(boardScreen);

  const boardPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 8), hoopMat);
  boardPost.position.set(1.5, 1.0, -1.7);
  hub.add(boardPost);

  // Glowing deposit zone ring
  const ringGeo = new THREE.RingGeometry(HOPPER_INTERACT_RADIUS - 0.14, HOPPER_INTERACT_RADIUS, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const hopperRing = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    }),
  );
  hopperRing.position.set(0, 0.16, 0);
  hub.add(hopperRing);

  // Warm farm lamp on pad
  const lampLight = new THREE.PointLight(0xffb74d, 2.5, 14, 1.5);
  lampLight.position.set(1.5, 3.2, -1.5);
  hub.add(lampLight);

  scene.add(hub);

  // --- 2. Classic Red Barn just outside the Silo Corner ---
  const barn = new THREE.Group();
  barn.position.set(-28.5, 0, -25.5);
  barn.rotation.y = Math.PI * 0.24;

  const barnMat = new THREE.MeshStandardMaterial({ map: barnWoodMap, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.7 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.75 });

  const barnBody = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.2, 11.0), barnMat);
  barnBody.position.y = 2.6;
  barnBody.castShadow = true;
  barnBody.receiveShadow = true;
  barn.add(barnBody);

  // Pitched roof
  const roof1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 11.6), roofMat);
  roof1.position.set(-2.2, 6.2, 0);
  roof1.rotation.z = 0.56;
  roof1.castShadow = true;
  const roof2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 11.6), roofMat);
  roof2.position.set(2.2, 6.2, 0);
  roof2.rotation.z = -0.56;
  roof2.castShadow = true;
  barn.add(roof1, roof2);

  // Gable triangle infill
  const gableGeo = new THREE.ConeGeometry(6.0, 2.7, 4);
  gableGeo.rotateY(Math.PI / 4);
  gableGeo.scale(1.0, 1.0, 1.83);
  const gable = new THREE.Mesh(gableGeo, barnMat);
  gable.position.y = 6.5;
  barn.add(gable);

  // White barn door frame & warm loft glow
  const doorBacking = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 0.16), trimMat);
  doorBacking.position.set(0, 1.7, 5.52);
  barn.add(doorBacking);

  const loftWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  );
  loftWindow.position.set(0, 5.2, 5.54);
  barn.add(loftWindow);

  scene.add(barn);

  // --- 3. Vintage Parked Farm Tractor & Golden Hay Bales ---
  const tractor = new THREE.Group();
  tractor.position.set(-24.8, 0, -11.5);
  tractor.rotation.y = Math.PI * 0.4;

  const tractorPaint = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    metalness: 0.4,
    roughness: 0.35,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 2.7), tractorPaint);
  chassis.position.set(0, 1.05, 0);
  chassis.castShadow = true;
  tractor.add(chassis);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, 1.3), trimMat);
  cabRoof.position.set(0, 2.45, -0.45);
  cabRoof.castShadow = true;
  tractor.add(cabRoof);

  // Exhaust pipe
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 8), hoopMat);
  exhaust.position.set(0.4, 1.9, 0.75);
  tractor.add(exhaust);

  // Headlights
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  for (const hx of [-0.45, 0.45]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), headlightMat);
    hl.position.set(hx, 1.15, 1.36);
    tractor.add(hl);
  }

  // Tires (big rear, small front)
  const rearTireGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.45, 16);
  rearTireGeo.rotateZ(Math.PI / 2);
  const frontTireGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.3, 14);
  frontTireGeo.rotateZ(Math.PI / 2);
  for (const sx of [-0.88, 0.88]) {
    const rt = new THREE.Mesh(rearTireGeo, tireMat);
    rt.position.set(sx, 0.75, -0.75);
    rt.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.47, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.copy(rt.position);

    const ft = new THREE.Mesh(frontTireGeo, tireMat);
    ft.position.set(sx * 0.88, 0.45, 0.95);
    ft.castShadow = true;
    tractor.add(rt, rim, ft);
  }
  scene.add(tractor);

  // Scattered Golden Straw Hay Bales near the barn/pad
  const baleMat = new THREE.MeshStandardMaterial({ color: 0xd9a74a, roughness: 0.95 });
  const baleGeo = new THREE.CylinderGeometry(0.75, 0.75, 1.1, 14);
  baleGeo.rotateZ(Math.PI / 2);
  const balePositions: [number, number, number, number][] = [
    [-23.5, 0.75, -20.5, 0.4],
    [-25.1, 0.75, -20.2, 0.2],
    [-24.3, 2.05, -20.3, 0.3],
    [-23.0, 0.75, -16.8, 1.1],
    [24.5, 0.75, 21.0, 0.8],
    [25.8, 0.75, 22.3, 0.2],
  ];
  for (const [bx, by, bz, ry] of balePositions) {
    const bale = new THREE.Mesh(baleGeo, baleMat);
    bale.position.set(bx, by, bz);
    bale.rotation.y = ry;
    bale.castShadow = true;
    bale.receiveShadow = true;
    scene.add(bale);
  }

  // --- 4. Distant Spinning Prairie Windmill ---
  const windmill = new THREE.Group();
  windmill.position.set(31, 0, -28);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.45 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.6, 13.5, 4, 1, true), towerMat);
  tower.position.y = 6.75;
  windmill.add(tower);

  const windmillWheel = new THREE.Group();
  windmillWheel.position.set(0, 13.2, 0.6);
  for (let i = 0; i < 12; i++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 2.4, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.4 }),
    );
    const angle = (i / 12) * Math.PI * 2;
    blade.position.set(Math.cos(angle) * 1.4, Math.sin(angle) * 1.4, 0);
    blade.rotation.z = angle + 0.35;
    windmillWheel.add(blade);
  }
  windmill.add(windmillWheel);
  scene.add(windmill);

  // --- 5. Horizon Tree Line (all hills removed) ---
  const treeCrownMat = new THREE.MeshStandardMaterial({ color: 0x3f5e24, roughness: 0.9 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3320, roughness: 0.95 });

  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2 + 0.15;
    const dist = HALF_LOT + 20 + ((i * 19) % 24);
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist;
    // Leave clear gap around barn & silo corner
    if (tx < -18 && tz < -18) continue;

    const scale = 0.85 + ((i * 7) % 10) * 0.09;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 2.4 * scale, 6), trunkMat);
    trunk.position.set(tx, 1.2 * scale, tz);
    trunk.castShadow = true;

    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75 * scale, 1), treeCrownMat);
    crown.position.set(tx, 3.3 * scale, tz);
    crown.castShadow = true;
    scene.add(trunk, crown);
  }

  // --- 6. Drifting Sunlit Clouds ---
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xfff7e6,
    transparent: true,
    opacity: 0.78,
  });
  for (let c = 0; c < 14; c++) {
    const cluster = new THREE.Group();
    const cx = -90 + ((c * 37) % 180);
    const cz = -90 + ((c * 53) % 180);
    cluster.position.set(cx, 38 + (c % 4) * 4, cz);
    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(4 + (p % 2) * 2.2, 10, 8), cloudMat);
      puff.scale.set(1.8, 0.55, 1.2);
      puff.position.set((p - 1.5) * 3.5, (p % 2) * 0.9, ((p * 3) % 3) - 1);
      cluster.add(puff);
    }
    clouds.add(cluster);
  }
  scene.add(clouds);

  return {
    hopperRing,
    siloTurbine,
    windmillWheel,
    clouds,
    beaconLight,
    scaleBoard,
  };
}
