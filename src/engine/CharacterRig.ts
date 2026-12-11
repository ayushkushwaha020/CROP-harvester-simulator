import * as THREE from 'three';
import { CHARACTER_MAP, TOOL_MAP } from '../data/gameData';
import { CharacterId, ToolId } from '../types/game';

function createCrispPlaidTexture(baseHex: number, accentHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  const dark = base.clone().multiplyScalar(0.68);
  const light = base.clone().lerp(new THREE.Color(accentHex), 0.35);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, 16, 16);

  ctx.fillStyle = `#${dark.getHexString()}`;
  for (let y = 0; y < 16; y += 4) ctx.fillRect(0, y, 16, 2);
  for (let x = 0; x < 16; x += 4) ctx.fillRect(x, 0, 2, 16);

  ctx.fillStyle = `#${light.getHexString()}`;
  for (let y = 2; y < 16; y += 8) ctx.fillRect(0, y, 16, 1);

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkinPixelTexture(skinHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(skinHex);
  const hi = base.clone().offsetHSL(0, -0.02, 0.055);
  const lo = base.clone().multiplyScalar(0.92);
  const blush = base.clone().lerp(new THREE.Color(0xe87a70), 0.18);

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const h = (x * 73 + y * 151) % 13;
      let col = base;
      if (x === 0 || x === 15 || y === 15) col = lo;
      else if (h < 3) col = hi;
      else if (h === 12) col = lo;
      if ((y === 9 || y === 10) && (x === 3 || x === 4 || x === 11 || x === 12)) {
        col = blush;
      }
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stylized 3D Harvester Hero Rig with live switchable Character presets & crisp pixel-fabric textures.
 */
export class CharacterRig {
  public readonly root = new THREE.Group();

  private hips = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();
  private hatMount = new THREE.Group();
  private backpackCornPile!: THREE.Mesh;
  private backScythe!: THREE.Group;
  private handToolMount = new THREE.Group();
  private toolRotor: THREE.Object3D | null = null;
  private leftEye!: THREE.Mesh;
  private rightEye!: THREE.Mesh;

  private jacketMat!: THREE.MeshLambertMaterial;
  private shirtMat!: THREE.MeshLambertMaterial;
  private pantsMat!: THREE.MeshLambertMaterial;
  private packMat!: THREE.MeshLambertMaterial;
  private skinMat!: THREE.MeshLambertMaterial;
  private hairMat!: THREE.MeshLambertMaterial;
  private bandMat!: THREE.MeshLambertMaterial;
  private eyeMat!: THREE.MeshLambertMaterial;
  private fabricTex: THREE.CanvasTexture | null = null;
  private skinTex: THREE.CanvasTexture | null = null;
  private shadowDisc!: THREE.Mesh;

  private walkPhase = 0;
  private swingPhase = 0;
  private blinkTimer = 2.5;
  private currentCharacter: CharacterId = 'classic_farmer';

  constructor(initialCharacter: CharacterId = 'classic_farmer') {
    this.currentCharacter = initialCharacter;
    this.buildCharacter();
    this.setCharacter(initialCharacter);
  }

  public restoreTextures() {
    if (this.fabricTex) this.fabricTex.needsUpdate = true;
    if (this.skinTex) this.skinTex.needsUpdate = true;
  }

  private buildCharacter() {
    const def = CHARACTER_MAP[this.currentCharacter];
    this.fabricTex = createCrispPlaidTexture(def.jacketColor, def.shirtColor);
    this.skinTex = createSkinPixelTexture(def.skinColor);

    const shadowGeo = new THREE.CircleGeometry(0.56, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowDisc = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        color: 0x0b0f0a,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    this.shadowDisc.position.y = 0.03;
    this.root.add(this.shadowDisc);

    this.skinMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.skinTex });
    this.jacketMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.fabricTex });
    this.shirtMat = new THREE.MeshLambertMaterial({ color: def.shirtColor });
    this.pantsMat = new THREE.MeshLambertMaterial({ color: def.pantsColor });
    const bootMat = new THREE.MeshLambertMaterial({ color: 0x3b2314 });
    const gloveMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    this.packMat = new THREE.MeshLambertMaterial({ color: def.packColor });
    const strapMat = new THREE.MeshLambertMaterial({ color: 0x292524 });
    this.bandMat = new THREE.MeshLambertMaterial({ color: def.bandColor });
    this.hairMat = new THREE.MeshLambertMaterial({ color: def.hairColor });
    const scleraMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    this.eyeMat = new THREE.MeshLambertMaterial({ color: 0x111827 });

    this.hips.position.y = 0.84;
    this.root.add(this.hips);

    const makeLeg = (xOffset: number) => {
      const leg = new THREE.Group();
      leg.position.set(xOffset, 0, 0);

      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.24), this.pantsMat);
      thigh.position.y = -0.24;
      thigh.castShadow = true;
      leg.add(thigh);

      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.26), this.pantsMat);
      cuff.position.y = -0.49;
      leg.add(cuff);

      const bootShaft = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.26), bootMat);
      bootShaft.position.y = -0.62;
      bootShaft.castShadow = true;
      leg.add(bootShaft);

      const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.32), bootMat);
      bootSole.position.set(0, -0.77, 0.03);
      bootSole.castShadow = true;
      leg.add(bootSole);

      return leg;
    };

    this.leftLeg = makeLeg(-0.14);
    this.rightLeg = makeLeg(0.14);
    this.hips.add(this.leftLeg, this.rightLeg);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.34), strapMat);
    belt.position.y = 0.04;
    this.hips.add(belt);

    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.09, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.25 }),
    );
    buckle.position.set(0, 0.04, 0.18);
    this.hips.add(buckle);

    this.torso.position.y = 0.08;
    this.hips.add(this.torso);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.6, 0.32), this.jacketMat);
    chest.position.y = 0.3;
    chest.castShadow = true;
    this.torso.add(chest);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.34), this.bandMat);
    collar.position.y = 0.58;
    this.torso.add(collar);

    const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.04), this.shirtMat);
    shirtFront.position.set(0, 0.31, 0.17);
    this.torso.add(shirtFront);

    // Harvest Utility Backpack
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.3, -0.25);

    const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.26), this.packMat);
    packBody.castShadow = true;
    packGroup.add(packBody);

    const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), this.packMat);
    packPocket.position.set(0, -0.1, -0.15);
    packGroup.add(packPocket);

    const roll = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.14), this.bandMat);
    roll.position.set(0, -0.28, -0.02);
    packGroup.add(roll);

    for (const sx of [-0.14, 0.14]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.44), strapMat);
      strap.position.set(sx, 0.02, 0.14);
      packGroup.add(strap);
    }

    this.backpackCornPile = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.28, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.45,
        emissive: 0x854d0e,
        emissiveIntensity: 0.22,
      }),
    );
    this.backpackCornPile.position.set(0, 0.24, 0);
    this.backpackCornPile.scale.set(1.0, 0.01, 0.7);
    this.backpackCornPile.visible = false;
    packGroup.add(this.backpackCornPile);

    this.torso.add(packGroup);

    this.buildBackScythe();
    this.torso.add(this.backScythe);

    // --- Expressive Minecraft + Roblox Voxel Head & Hat Mount ---
    this.head.position.y = 0.62;
    this.torso.add(this.head);

    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), this.skinMat);
    cranium.position.y = 0.22;
    cranium.castShadow = true;
    this.head.add(cranium);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.24), this.hairMat);
    hairBack.position.set(0, 0.34, -0.12);
    this.head.add(hairBack);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.05), this.skinMat);
    nose.position.set(0, 0.17, 0.23);
    this.head.add(nose);

    const smile = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.03), this.hairMat);
    smile.position.set(0, 0.1, 0.22);
    this.head.add(smile);

    // Crisp 2x2 Minecraft/Roblox Eyes with bright sclera + pupil + glint
    const scleraGeo = new THREE.BoxGeometry(0.08, 0.065, 0.025);
    const pupilGeo = new THREE.BoxGeometry(0.045, 0.055, 0.03);
    const leftSclera = new THREE.Mesh(scleraGeo, scleraMat);
    leftSclera.position.set(-0.095, 0.24, 0.22);
    const rightSclera = new THREE.Mesh(scleraGeo, scleraMat);
    rightSclera.position.set(0.095, 0.24, 0.22);
    this.leftEye = new THREE.Mesh(pupilGeo, this.eyeMat);
    this.leftEye.position.set(-0.095, 0.24, 0.225);
    this.rightEye = new THREE.Mesh(pupilGeo, this.eyeMat);
    this.rightEye.position.set(0.095, 0.24, 0.225);
    this.head.add(leftSclera, rightSclera, this.leftEye, this.rightEye);

    const browGeo = new THREE.BoxGeometry(0.1, 0.035, 0.035);
    const leftBrow = new THREE.Mesh(browGeo, this.hairMat);
    leftBrow.position.set(-0.095, 0.295, 0.225);
    const rightBrow = new THREE.Mesh(browGeo, this.hairMat);
    rightBrow.position.set(0.095, 0.295, 0.225);
    this.head.add(leftBrow, rightBrow);

    this.hatMount.position.set(0, 0.44, 0);
    this.head.add(this.hatMount);

    // --- Blocky Arms & Gloves ---
    const makeArm = (xOffset: number, isRight: boolean) => {
      const arm = new THREE.Group();
      arm.position.set(xOffset, 0.52, 0);

      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.2), this.jacketMat);
      sleeve.position.y = -0.2;
      sleeve.castShadow = true;
      arm.add(sleeve);

      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.18, 0.19), gloveMat);
      glove.position.y = -0.45;
      glove.castShadow = true;
      arm.add(glove);

      if (isRight) {
        this.handToolMount.position.set(0, -0.45, 0.05);
        this.handToolMount.rotation.x = -Math.PI * 0.42;
        arm.add(this.handToolMount);
      }

      return arm;
    };

    this.leftArm = makeArm(-0.38, false);
    this.rightArm = makeArm(0.38, true);
    this.torso.add(this.leftArm, this.rightArm);

    this.setTool('husker');
  }

  /** Cosmetic crescent scythe strapped across the back for the Harvest Reaper skin. */
  private buildBackScythe() {
    this.backScythe = new THREE.Group();
    this.backScythe.position.set(0.02, 0.34, -0.5);
    this.backScythe.rotation.set(0.16, 0, 0.62);
    this.backScythe.visible = false;

    const shaftMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.7 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.85 });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      metalness: 0.9,
      roughness: 0.15,
      emissive: 0x1f2937,
      emissiveIntensity: 0.35,
    });

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.5, 6), shaftMat);
    shaft.castShadow = true;
    this.backScythe.add(shaft);

    for (const y of [-0.36, -0.16, 0.04]) {
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.06, 6), gripMat);
      wrap.position.y = y;
      this.backScythe.add(wrap);
    }

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.quadraticCurveTo(0.36, 0.03, 0.64, 0.18);
    bladeShape.quadraticCurveTo(0.34, -0.12, 0.02, -0.06);
    bladeShape.lineTo(0, 0);
    const blade = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bladeShape, { depth: 0.022, bevelEnabled: false }),
      bladeMat,
    );
    blade.position.set(0.02, 0.7, -0.011);
    blade.castShadow = true;
    this.backScythe.add(blade);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.07), gripMat);
    collar.position.set(0.03, 0.7, 0);
    this.backScythe.add(collar);
  }

  public setCharacter(characterId: CharacterId) {
    this.currentCharacter = characterId;
    const def = CHARACTER_MAP[characterId] || CHARACTER_MAP.classic_farmer;

    if (this.fabricTex) this.fabricTex.dispose();
    this.fabricTex = createCrispPlaidTexture(def.jacketColor, def.shirtColor);
    this.jacketMat.map = this.fabricTex;
    this.jacketMat.needsUpdate = true;

    this.shirtMat.color.setHex(def.shirtColor);
    this.pantsMat.color.setHex(def.pantsColor);
    this.packMat.color.setHex(def.packColor);
    if (this.skinTex) this.skinTex.dispose();
    this.skinTex = createSkinPixelTexture(def.skinColor);
    this.skinMat.map = this.skinTex;
    this.skinMat.color.setHex(0xffffff);
    this.skinMat.needsUpdate = true;
    this.hairMat.color.setHex(def.hairColor);
    this.bandMat.color.setHex(def.bandColor);

    const isReaper = characterId === 'reaper';
    this.backScythe.visible = isReaper;
    this.eyeMat.color.setHex(isReaper ? 0xb91c1c : 0x111827);
    this.eyeMat.emissive.setHex(isReaper ? 0x7f1d1d : 0x000000);

    this.rebuildHat(def);
  }

  private rebuildHat(def: (typeof CHARACTER_MAP)[CharacterId]) {
    this.disposeChildren(this.hatMount);
    const hatMat = new THREE.MeshLambertMaterial({ color: def.hatColor });
    const trimMat = new THREE.MeshLambertMaterial({ color: def.bandColor });
    this.hatMount.rotation.x = -0.08;

    if (def.hatStyle === 'sunhat') {
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.84), hatMat);
      brim.castShadow = true;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.2, 0.48), hatMat);
      crown.position.y = 0.12;
      crown.castShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), trimMat);
      band.position.y = 0.06;
      this.hatMount.add(brim, crown, band);
    } else if (def.hatStyle === 'ranger') {
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.76), hatMat);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.46), hatMat);
      crown.position.y = 0.12;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.48), trimMat);
      band.position.y = 0.06;
      this.hatMount.add(brim, crown, band);
    } else if (def.hatStyle === 'cap') {
      const dome = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.2, 0.48), hatMat);
      dome.position.y = 0.08;
      const bill = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.28), trimMat);
      bill.position.set(0, 0.02, 0.26);
      const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.08), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      goggles.position.set(0, 0.12, 0.23);
      this.hatMount.add(dome, bill, goggles);
    } else if (def.hatStyle === 'hood') {
      // Tattered reaper hood with a peaked crown and shoulder cowl
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.62, 0.14), hatMat);
      back.position.set(0, -0.22, -0.26);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.62), hatMat);
      top.position.set(0, 0.04, -0.02);
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.56), hatMat);
      sideL.position.set(-0.26, -0.2, -0.02);
      const sideR = sideL.clone();
      sideR.position.x = 0.26;
      const peak = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.34), hatMat);
      peak.position.set(0, 0.14, -0.08);
      const peakTip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), hatMat);
      peakTip.position.set(0, 0.24, -0.1);
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.7), hatMat);
      cowl.position.set(0, -0.5, -0.02);
      this.hatMount.add(back, top, sideL, sideR, peak, peakTip, cowl);
    } else {
      // cyber_agronomist holographic visor & tech helmet
      const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.46), hatMat);
      helmet.position.y = 0.08;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.44), trimMat);
      fin.position.set(0, 0.18, 0);
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.11, 0.08),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 }),
      );
      visor.position.set(0, -0.09, 0.22);
      this.hatMount.add(helmet, fin, visor);
    }
  }

  private disposeChildren(root: THREE.Object3D) {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geos.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
        else if (obj.material) mats.add(obj.material);
      }
    });
    while (root.children.length > 0) root.remove(root.children[0]);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  public dispose() {
    this.disposeChildren(this.root);
    if (this.fabricTex) this.fabricTex.dispose();
    if (this.skinTex) this.skinTex.dispose();
  }

  public setTool(toolId: ToolId) {
    this.disposeChildren(this.handToolMount);
    this.toolRotor = null;

    const tool = TOOL_MAP[toolId];
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x7c3f16, roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.8,
      roughness: 0.25,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: tool.color,
      metalness: 0.85,
      roughness: 0.2,
    });

    if (toolId === 'husker') {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), oakMat);
      h.rotation.x = Math.PI / 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.04, 0.22), steelMat);
      b.position.z = -0.2;
      this.handToolMount.add(h, b);
    } else if (toolId === 'sickle') {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.28, 8), oakMat);
      h.rotation.x = Math.PI / 2;
      const hook = new THREE.Mesh(
        new THREE.TorusGeometry(0.17, 0.022, 8, 20, Math.PI * 1.15),
        steelMat,
      );
      hook.rotation.x = Math.PI / 2;
      hook.position.set(0.08, 0, -0.26);
      this.handToolMount.add(h, hook);
    } else if (toolId === 'scythe') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 1.35, 8), oakMat);
      pole.rotation.x = Math.PI / 2;
      pole.position.z = -0.35;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.016, 0.09), steelMat);
      blade.position.set(-0.22, 0, -0.98);
      blade.rotation.y = 0.25;
      this.handToolMount.add(pole, blade);
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.65, 10), steelMat);
      body.rotation.x = Math.PI / 2;
      body.position.z = -0.22;
      const rotor = new THREE.Group();
      rotor.position.z = -0.56;
      const r = toolId === 'combine_head' ? 0.24 : 0.16;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 8, 16), brassMat);
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.022, 0.03), steelMat);
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.022, r * 2, 0.03), steelMat);
      rotor.add(ring, bar1, bar2);
      this.toolRotor = rotor;
      this.handToolMount.add(body, rotor);
    }
  }

  public update(
    dt: number,
    elapsed: number,
    opts: {
      isMoving: boolean;
      isSprinting: boolean;
      isHarvesting: boolean;
      isMotorized: boolean;
      grounded: boolean;
      bagRatio: number;
      pitch: number;
    },
  ) {
    const fill = Math.max(0, Math.min(1, opts.bagRatio));
    if (fill > 0.02) {
      this.backpackCornPile.visible = true;
      this.backpackCornPile.scale.set(0.85 + fill * 0.25, 0.25 + fill * 0.85, 0.75 + fill * 0.2);
      this.backpackCornPile.position.y = 0.23 + fill * 0.11;
    } else {
      this.backpackCornPile.visible = false;
    }

    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      const blink = this.blinkTimer > -0.12;
      this.leftEye.scale.y = blink ? 0.15 : 1;
      this.rightEye.scale.y = blink ? 0.15 : 1;
      if (this.blinkTimer <= -0.12) {
        this.blinkTimer = 2.4 + Math.random() * 2.8;
      }
    }

    if (opts.isMoving && opts.grounded) {
      this.walkPhase += dt * (opts.isSprinting ? 14 : 9.5);
      const swing = Math.sin(this.walkPhase) * (opts.isSprinting ? 0.72 : 0.48);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.75;
      if (!opts.isHarvesting) {
        this.rightArm.rotation.x = swing * 0.65;
      }
      this.hips.position.y = 0.84 + Math.abs(Math.cos(this.walkPhase)) * 0.055;
      this.torso.rotation.x = opts.isSprinting ? 0.16 : 0.07;
    } else if (!opts.grounded) {
      this.leftLeg.rotation.x = -0.35;
      this.rightLeg.rotation.x = 0.3;
      this.leftArm.rotation.x = -0.6;
    } else {
      const decay = Math.exp(-12 * dt);
      this.leftLeg.rotation.x *= decay;
      this.rightLeg.rotation.x *= decay;
      this.leftArm.rotation.x *= decay;
      if (!opts.isHarvesting) {
        this.rightArm.rotation.x = Math.sin(elapsed * 2.0) * 0.04;
      }
      this.hips.position.y = 0.84 + Math.sin(elapsed * 2.2) * 0.014;
      this.torso.rotation.x *= Math.exp(-10 * dt);
    }

    if (opts.isHarvesting) {
      this.swingPhase += dt * (opts.isMotorized ? 26 : 12);
      if (opts.isMotorized) {
        this.rightArm.rotation.x = -0.95 + Math.sin(this.swingPhase) * 0.06;
        this.rightArm.rotation.z = -0.12;
      } else {
        this.rightArm.rotation.x = -0.85 + Math.sin(this.swingPhase) * 0.65;
        this.rightArm.rotation.y = Math.cos(this.swingPhase) * 0.42;
      }
    } else {
      const armDecay = Math.exp(-12 * dt);
      this.rightArm.rotation.y *= armDecay;
      this.rightArm.rotation.z *= armDecay;
    }

    if (this.toolRotor) {
      this.toolRotor.rotation.z += dt * (opts.isHarvesting ? 36 : 4);
    }

    this.head.rotation.x = THREE.MathUtils.clamp(opts.pitch * 0.45, -0.35, 0.35);
  }
}
