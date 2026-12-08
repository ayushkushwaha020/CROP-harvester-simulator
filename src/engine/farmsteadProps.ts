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
  updateYardTier: (dryerLv: number, augerLv: number, truckLv: number) => void;
  dispose: () => void;
}

export function buildFarmsteadAndLandscape(scene: THREE.Scene): AnimatedFarmProps {
  const { map: metalMap, bumpMap: metalBump } = createCorrugatedMetalTextures();
  const barnWoodMap = createBarnWoodTexture();
  const createdObjects: THREE.Object3D[] = [];

  // --- 1. Concrete Silo & Weigh Hopper Station ---
  const hub = new THREE.Group();
  hub.position.set(HOPPER_POS.x, 0, HOPPER_POS.z);
  createdObjects.push(hub);

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 0.16, 7.0),
    new THREE.MeshLambertMaterial({ color: 0x6b6761 }),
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
  const siloBody = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 8.2, 20), siloMat);
  siloBody.position.set(-1.4, 4.1, -1.4);
  siloBody.castShadow = true;
  siloBody.receiveShadow = true;
  hub.add(siloBody);

  // Steel reinforcing hoops (shared geometry)
  const hoopMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 });
  const hoopGeo = new THREE.TorusGeometry(1.57, 0.04, 6, 20);
  for (const hy of [1.6, 3.8, 6.0, 8.0]) {
    const hoop = new THREE.Mesh(hoopGeo, hoopMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(-1.4, hy, -1.4);
    hub.add(hoop);
  }

  const siloRoof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.7, 20), siloMat);
  siloRoof.position.set(-1.4, 9.05, -1.4);
  siloRoof.castShadow = true;
  hub.add(siloRoof);

  // Spinning ventilator turbine on top of silo (batched into 1 InstancedMesh)
  const siloTurbine = new THREE.Group();
  siloTurbine.position.set(-1.4, 10.05, -1.4);
  const finGeo = new THREE.BoxGeometry(0.45, 0.25, 0.04);
  const turbineMesh = new THREE.InstancedMesh(finGeo, hoopMat, 6);
  const instDummy = new THREE.Object3D();
  for (let b = 0; b < 6; b++) {
    instDummy.position.set(0, 0, 0);
    instDummy.rotation.set(0, (b / 6) * Math.PI * 2, 0);
    instDummy.scale.set(1, 1, 1);
    instDummy.updateMatrix();
    turbineMesh.setMatrixAt(b, instDummy.matrix);
  }
  turbineMesh.instanceMatrix.needsUpdate = true;
  siloTurbine.add(turbineMesh);
  hub.add(siloTurbine);

  // Glowing red-amber aircraft beacon on top
  const beaconLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffaa22 }),
  );
  beaconLight.position.set(-1.4, 10.45, -1.4);
  hub.add(beaconLight);

  // Silo Ladder (rungs batched into 1 InstancedMesh)
  const ladderRailGeo = new THREE.CylinderGeometry(0.03, 0.03, 7.8, 6);
  for (const lx of [-0.24, 0.24]) {
    const rail = new THREE.Mesh(ladderRailGeo, hoopMat);
    rail.position.set(-1.4 + lx, 4.0, 0.24);
    hub.add(rail);
  }
  const rungGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.48, 6);
  rungGeo.rotateZ(Math.PI / 2);
  const rungYs: number[] = [];
  for (let ry = 0.6; ry < 7.8; ry += 0.45) {
    rungYs.push(ry);
  }
  const rungMesh = new THREE.InstancedMesh(rungGeo, hoopMat, rungYs.length);
  instDummy.rotation.set(0, 0, 0);
  instDummy.scale.set(1, 1, 1);
  for (let i = 0; i < rungYs.length; i++) {
    instDummy.position.set(-1.4, rungYs[i], 0.24);
    instDummy.updateMatrix();
    rungMesh.setMatrixAt(i, instDummy.matrix);
  }
  rungMesh.instanceMatrix.needsUpdate = true;
  hub.add(rungMesh);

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
    new THREE.MeshLambertMaterial({ color: 0x1e293b }),
  );
  hopperBase.position.set(1.25, 0.35, 1.2);
  hub.add(hopperBase);

  // Diagonal Auger Pipe from Hopper into Silo
  const augerPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 6.2, 8),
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
    new THREE.MeshLambertMaterial({ color: 0x1c1917 }),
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

  // Baked warm bulb fixture atop billboard (replaces costly global PointLight)
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd17a }),
  );
  lampBulb.position.set(1.5, 2.92, -1.7);
  hub.add(lampBulb);

  // Glowing deposit zone ring
  const ringGeo = new THREE.RingGeometry(HOPPER_INTERACT_RADIUS - 0.14, HOPPER_INTERACT_RADIUS, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const hopperRing = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  hopperRing.position.set(0, 0.16, 0);
  hub.add(hopperRing);

  // Brick Grain Dryer beside Silo (unlocked via Yard Upgrades)
  const dryerGroup = new THREE.Group();
  dryerGroup.position.set(-4.1, 0, 1.8);
  dryerGroup.visible = false;
  const brickMat = new THREE.MeshLambertMaterial({ color: 0x9a3412 });
  const hearthGlow = new THREE.MeshBasicMaterial({ color: 0xfb923c });
  const dryerBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 2.2), brickMat);
  dryerBody.position.y = 1.8;
  dryerBody.castShadow = true;
  const dryerArch = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.16), hearthGlow);
  dryerArch.position.set(0, 0.55, 1.12);
  const dryerCap = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.1, 4), hoopMat);
  dryerCap.rotation.y = Math.PI / 4;
  dryerCap.position.y = 4.15;
  dryerGroup.add(dryerBody, dryerArch, dryerCap);
  hub.add(dryerGroup);

  // Turbo Auger Collar on Weigh Hopper
  const augerCollar = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 16), hopperMat);
  augerCollar.position.set(0.6, 2.4, 0.6);
  augerCollar.visible = false;
  hub.add(augerCollar);

  // Co-op Harvest Truck parked near Barn
  const truckGroup = new THREE.Group();
  truckGroup.position.set(2.5, 0, -4.5);
  truckGroup.visible = false;
  const truckCab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), new THREE.MeshLambertMaterial({ color: 0x15803d }));
  truckCab.position.set(0, 1.0, 1.2);
  truckCab.castShadow = true;
  const truckBed = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 2.4), new THREE.MeshLambertMaterial({ color: 0xd97706 }));
  truckBed.position.set(0, 0.85, -0.9);
  truckBed.castShadow = true;
  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.22, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.9, 0.9]) {
    for (const wz of [-1.4, 1.3]) {
      const w = new THREE.Mesh(wheelGeo, new THREE.MeshLambertMaterial({ color: 0x1c1917 }));
      w.position.set(wx, 0.4, wz);
      truckGroup.add(w);
    }
  }
  truckGroup.add(truckCab, truckBed);
  hub.add(truckGroup);

  scene.add(hub);

  // --- 2. Classic Red Barn just outside the Silo Corner ---
  const barn = new THREE.Group();
  barn.position.set(-28.5, 0, -25.5);
  barn.rotation.y = Math.PI * 0.24;
  createdObjects.push(barn);

  const barnMat = new THREE.MeshLambertMaterial({ map: barnWoodMap });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0xf5f5f4 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x292524 });

  const barnBody = new THREE.Mesh(new THREE.BoxGeometry(8.5, 5.2, 11.0), barnMat);
  barnBody.position.y = 2.6;
  barnBody.castShadow = true;
  barnBody.receiveShadow = true;
  barn.add(barnBody);

  // Pitched roof
  const roofGeo = new THREE.BoxGeometry(5.6, 0.22, 11.6);
  const roof1 = new THREE.Mesh(roofGeo, roofMat);
  roof1.position.set(-2.2, 6.2, 0);
  roof1.rotation.z = 0.56;
  roof1.castShadow = true;
  const roof2 = new THREE.Mesh(roofGeo, roofMat);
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
  createdObjects.push(tractor);

  const tractorPaint = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    metalness: 0.4,
    roughness: 0.35,
  });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x1c1917 });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 2.7), tractorPaint);
  chassis.position.set(0, 1.05, 0);
  chassis.castShadow = true;
  tractor.add(chassis);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, 1.3), trimMat);
  cabRoof.position.set(0, 2.45, -0.45);
  cabRoof.castShadow = true;
  tractor.add(cabRoof);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 8), hoopMat);
  exhaust.position.set(0.4, 1.9, 0.75);
  tractor.add(exhaust);

  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const headlightGeo = new THREE.SphereGeometry(0.11, 8, 8);
  for (const hx of [-0.45, 0.45]) {
    const hl = new THREE.Mesh(headlightGeo, headlightMat);
    hl.position.set(hx, 1.15, 1.36);
    tractor.add(hl);
  }

  const rearTireGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.45, 14);
  rearTireGeo.rotateZ(Math.PI / 2);
  const frontTireGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12);
  frontTireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.47, 10);
  rimGeo.rotateZ(Math.PI / 2);
  for (const sx of [-0.88, 0.88]) {
    const rt = new THREE.Mesh(rearTireGeo, tireMat);
    rt.position.set(sx, 0.75, -0.75);
    rt.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.copy(rt.position);

    const ft = new THREE.Mesh(frontTireGeo, tireMat);
    ft.position.set(sx * 0.88, 0.45, 0.95);
    ft.castShadow = true;
    tractor.add(rt, rim, ft);
  }
  scene.add(tractor);

  // Scattered Golden Straw Hay Bales (InstancedMesh -> 1 draw call)
  const baleMat = new THREE.MeshLambertMaterial({ color: 0xd9a74a });
  const baleGeo = new THREE.CylinderGeometry(0.75, 0.75, 1.1, 12);
  baleGeo.rotateZ(Math.PI / 2);
  const balePositions: [number, number, number, number][] = [
    [-23.5, 0.75, -20.5, 0.4],
    [-25.1, 0.75, -20.2, 0.2],
    [-24.3, 2.05, -20.3, 0.3],
    [-23.0, 0.75, -16.8, 1.1],
    [24.5, 0.75, 21.0, 0.8],
    [25.8, 0.75, 22.3, 0.2],
  ];
  const baleMesh = new THREE.InstancedMesh(baleGeo, baleMat, balePositions.length);
  baleMesh.castShadow = true;
  baleMesh.receiveShadow = true;
  instDummy.scale.set(1, 1, 1);
  for (let i = 0; i < balePositions.length; i++) {
    const [bx, by, bz, ry] = balePositions[i];
    instDummy.position.set(bx, by, bz);
    instDummy.rotation.set(0, ry, 0);
    instDummy.updateMatrix();
    baleMesh.setMatrixAt(i, instDummy.matrix);
  }
  baleMesh.instanceMatrix.needsUpdate = true;
  scene.add(baleMesh);
  createdObjects.push(baleMesh);

  // --- 4. Distant Spinning Prairie Windmill (12 blades -> 1 InstancedMesh) ---
  const windmill = new THREE.Group();
  windmill.position.set(31, 0, -28);
  createdObjects.push(windmill);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.45 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.6, 13.5, 4, 1, true), towerMat);
  tower.position.y = 6.75;
  windmill.add(tower);

  const windmillWheel = new THREE.Group();
  windmillWheel.position.set(0, 13.2, 0.6);
  const bladeGeo = new THREE.BoxGeometry(0.32, 2.4, 0.04);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.4 });
  const bladeMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, 12);
  instDummy.scale.set(1, 1, 1);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    instDummy.position.set(Math.cos(angle) * 1.4, Math.sin(angle) * 1.4, 0);
    instDummy.rotation.set(0, 0, angle + 0.35);
    instDummy.updateMatrix();
    bladeMesh.setMatrixAt(i, instDummy.matrix);
  }
  bladeMesh.instanceMatrix.needsUpdate = true;
  windmillWheel.add(bladeMesh);
  windmill.add(windmillWheel);
  scene.add(windmill);

  // --- 5. Horizon Tree Line (InstancedMesh -> 2 draw calls instead of ~76) ---
  const treeCrownMat = new THREE.MeshLambertMaterial({ color: 0x3f5e24 });
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4b3320 });
  const treePlacements: { x: number; z: number; scale: number }[] = [];
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2 + 0.15;
    const dist = HALF_LOT + 20 + ((i * 19) % 24);
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist;
    if (tx < -18 && tz < -18) continue;
    treePlacements.push({ x: tx, z: tz, scale: 0.85 + ((i * 7) % 10) * 0.09 });
  }
  const trunkGeo = new THREE.BoxGeometry(0.54, 2.5, 0.54);
  const crownGeo = new THREE.BoxGeometry(2.6, 2.1, 2.6);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePlacements.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, treeCrownMat, treePlacements.length);
  trunkInst.frustumCulled = false;
  crownInst.frustumCulled = false;
  for (let i = 0; i < treePlacements.length; i++) {
    const t = treePlacements[i];
    instDummy.rotation.set(0, (i % 4) * (Math.PI * 0.25), 0);
    instDummy.scale.set(t.scale, t.scale, t.scale);
    instDummy.position.set(t.x, 1.25 * t.scale, t.z);
    instDummy.updateMatrix();
    trunkInst.setMatrixAt(i, instDummy.matrix);

    instDummy.position.set(t.x, 3.35 * t.scale, t.z);
    instDummy.updateMatrix();
    crownInst.setMatrixAt(i, instDummy.matrix);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  scene.add(trunkInst, crownInst);
  createdObjects.push(trunkInst, crownInst);

  // --- 6. Drifting Minecraft-Style Voxel Clouds (56 blocks -> 1 InstancedMesh) ---
  const clouds = new THREE.Group();
  createdObjects.push(clouds);
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xfffef8,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const puffGeo = new THREE.BoxGeometry(1, 1, 1);
  const puffMesh = new THREE.InstancedMesh(puffGeo, cloudMat, 14 * 4);
  puffMesh.frustumCulled = false;
  let puffIdx = 0;
  for (let c = 0; c < 14; c++) {
    const cx = -110 + ((c * 37) % 220);
    const cy = 50 + (c % 4) * 5;
    const cz = -110 + ((c * 53) % 220);
    for (let p = 0; p < 4; p++) {
      const baseR = 4 + (p % 2) * 2.2;
      instDummy.position.set(
        cx + (p - 1.5) * 3.5,
        cy + (p % 2) * 0.9,
        cz + ((p * 3) % 3) - 1,
      );
      instDummy.rotation.set(0, 0, 0);
      instDummy.scale.set(baseR * 2.2, 1.45, baseR * 1.45);
      instDummy.updateMatrix();
      puffMesh.setMatrixAt(puffIdx++, instDummy.matrix);
    }
  }
  puffMesh.instanceMatrix.needsUpdate = true;
  clouds.add(puffMesh);
  scene.add(clouds);

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    for (const root of createdObjects) {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry) geos.add(obj.geometry);
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => mats.add(m));
          } else if (obj.material) {
            mats.add(obj.material);
          }
        }
      });
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    metalMap.dispose();
    metalBump.dispose();
    barnWoodMap.dispose();
    scaleBoard.texture.dispose();
  };

  const updateYardTier = (dryerLv: number, augerLv: number, truckLv: number) => {
    dryerGroup.visible = dryerLv >= 1;
    augerCollar.visible = augerLv >= 1;
    truckGroup.visible = truckLv >= 1;
  };

  return {
    hopperRing,
    siloTurbine,
    windmillWheel,
    clouds,
    beaconLight,
    scaleBoard,
    updateYardTier,
    dispose,
  };
}
