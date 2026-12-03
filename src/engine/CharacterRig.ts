import * as THREE from 'three';
import { TOOL_MAP } from '../data/gameData';
import { ToolId } from '../types/game';

/**
 * Stylized 3D Farmer-Survivalist Character Rig.
 * Inspired by survival_character.blend (backpack, jacket, jeans, gloves, boots, expressive brows)
 * and creative_character_free.blend (clean color-blocked proportions, straw hat, stylized face).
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
  private backpackCornPile!: THREE.Mesh;
  private handToolMount = new THREE.Group();
  private toolRotor: THREE.Object3D | null = null;
  private leftEye!: THREE.Mesh;
  private rightEye!: THREE.Mesh;

  private walkPhase = 0;
  private swingPhase = 0;
  private blinkTimer = 2.5;

  constructor() {
    this.buildCharacter();
  }

  private buildCharacter() {
    // Stylized matte Lambert + metallic accent palette for mobile GPU efficiency
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xf1bfa0 });
    const jacketMat = new THREE.MeshLambertMaterial({ color: 0xb45309 }); // warm ochre canvas jacket
    const shirtMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });
    const jeansMat = new THREE.MeshLambertMaterial({ color: 0x1e3a5f }); // indigo denim
    const bootMat = new THREE.MeshLambertMaterial({ color: 0x3b2314 });
    const gloveMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const packMat = new THREE.MeshLambertMaterial({ color: 0x3f6212 }); // olive survival pack
    const strapMat = new THREE.MeshLambertMaterial({ color: 0x292524 });
    const hatMat = new THREE.MeshLambertMaterial({ color: 0xeab308 }); // golden straw hat
    const hatBandMat = new THREE.MeshLambertMaterial({ color: 0x991b1b }); // crimson band
    const hairMat = new THREE.MeshLambertMaterial({ color: 0x3a2416 });
    const eyeMat = new THREE.MeshLambertMaterial({ color: 0x111827 });

    this.hips.position.y = 0.84;
    this.root.add(this.hips);

    // --- Legs & Boots ---
    const makeLeg = (xOffset: number) => {
      const leg = new THREE.Group();
      leg.position.set(xOffset, 0, 0);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.36, 6, 12), jeansMat);
      thigh.position.y = -0.25;
      thigh.castShadow = true;
      leg.add(thigh);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.08, 12), jeansMat);
      cuff.position.y = -0.5;
      leg.add(cuff);

      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.11, 0.2, 12), bootMat);
      bootShaft.position.y = -0.64;
      bootShaft.castShadow = true;
      leg.add(bootShaft);

      const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.3), bootMat);
      bootSole.position.set(0, -0.78, 0.045);
      bootSole.castShadow = true;
      leg.add(bootSole);

      return leg;
    };

    this.leftLeg = makeLeg(-0.14);
    this.rightLeg = makeLeg(0.14);
    this.hips.add(this.leftLeg, this.rightLeg);

    // Belt
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 14), strapMat);
    belt.scale.set(1.12, 1, 0.78);
    belt.position.y = 0.03;
    this.hips.add(belt);

    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.07, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.25 }),
    );
    buckle.position.set(0, 0.03, 0.19);
    this.hips.add(buckle);

    // --- Torso & Survival Backpack ---
    this.torso.position.y = 0.06;
    this.hips.add(this.torso);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.56, 14), jacketMat);
    chest.scale.set(1.14, 1, 0.78);
    chest.position.y = 0.28;
    chest.castShadow = true;
    this.torso.add(chest);

    // Inner collar / scarf
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 16), hatBandMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.54;
    this.torso.add(collar);

    const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.04), shirtMat);
    shirtFront.position.set(0, 0.31, 0.18);
    this.torso.add(shirtFront);

    // Chunky Survival Backpack (inspired by survival_character.blend)
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.3, -0.25);

    const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.26), packMat);
    packBody.castShadow = true;
    packGroup.add(packBody);

    const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), packMat);
    packPocket.position.set(0, -0.1, -0.15);
    packGroup.add(packPocket);

    // Rolled sleeping mat / tarp on bottom of backpack
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.44, 12), hatBandMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, -0.28, -0.02);
    packGroup.add(roll);

    // Shoulder straps
    for (const sx of [-0.14, 0.14]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.44), strapMat);
      strap.position.set(sx, 0.02, 0.14);
      packGroup.add(strap);
    }

    // Dynamic golden corn pile rising out of backpack top as sack fills!
    this.backpackCornPile = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.45,
        emissive: 0x854d0e,
        emissiveIntensity: 0.2,
      }),
    );
    this.backpackCornPile.position.set(0, 0.24, 0);
    this.backpackCornPile.scale.set(1.0, 0.01, 0.7);
    this.backpackCornPile.visible = false;
    packGroup.add(this.backpackCornPile);

    this.torso.add(packGroup);

    // --- Head, Expressive Face & Farmer Straw Hat ---
    this.head.position.y = 0.62;
    this.torso.add(this.head);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), skinMat);
    cranium.position.y = 0.18;
    cranium.scale.set(0.95, 1.05, 0.98);
    cranium.castShadow = true;
    this.head.add(cranium);

    // Hair tuft at back/sides
    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.225, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat,
    );
    hairBack.position.set(0, 0.2, -0.02);
    hairBack.rotation.x = -0.3;
    this.head.add(hairBack);

    // Nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), skinMat);
    nose.position.set(0, 0.16, 0.21);
    this.head.add(nose);

    // Expressive eyes + thick brows
    const eyeGeo = new THREE.SphereGeometry(0.028, 10, 10);
    this.leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.leftEye.position.set(-0.075, 0.2, 0.19);
    this.rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.rightEye.position.set(0.075, 0.2, 0.19);
    this.head.add(this.leftEye, this.rightEye);

    const browGeo = new THREE.BoxGeometry(0.075, 0.022, 0.025);
    const leftBrow = new THREE.Mesh(browGeo, hairMat);
    leftBrow.position.set(-0.078, 0.245, 0.195);
    leftBrow.rotation.z = 0.12;
    const rightBrow = new THREE.Mesh(browGeo, hairMat);
    rightBrow.position.set(0.078, 0.245, 0.195);
    rightBrow.rotation.z = -0.12;
    this.head.add(leftBrow, rightBrow);

    // Wide-brim Straw Sunhat
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.33, -0.01);
    hatGroup.rotation.x = -0.08;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.03, 24), hatMat);
    brim.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.17, 20), hatMat);
    crown.position.y = 0.09;
    crown.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.242, 0.045, 20), hatBandMat);
    band.position.y = 0.035;
    hatGroup.add(brim, crown, band);
    this.head.add(hatGroup);

    // --- Arms & Gloves ---
    const makeArm = (xOffset: number, isRight: boolean) => {
      const arm = new THREE.Group();
      arm.position.set(xOffset, 0.49, 0);

      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.34, 6, 10), jacketMat);
      sleeve.position.y = -0.21;
      sleeve.castShadow = true;
      arm.add(sleeve);

      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), gloveMat);
      glove.position.y = -0.44;
      glove.castShadow = true;
      arm.add(glove);

      if (isRight) {
        this.handToolMount.position.set(0, -0.45, 0.05);
        this.handToolMount.rotation.x = -Math.PI * 0.42;
        arm.add(this.handToolMount);
      }

      return arm;
    };

    this.leftArm = makeArm(-0.33, false);
    this.rightArm = makeArm(0.33, true);
    this.torso.add(this.leftArm, this.rightArm);

    this.setTool('husker');
  }

  private clearAndDisposeToolMount() {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.handToolMount.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geos.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => mats.add(m));
        } else if (obj.material) {
          mats.add(obj.material);
        }
      }
    });
    while (this.handToolMount.children.length > 0) {
      this.handToolMount.remove(this.handToolMount.children[0]);
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  public dispose() {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geos.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => mats.add(m));
        } else if (obj.material) {
          mats.add(obj.material);
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  public setTool(toolId: ToolId) {
    this.clearAndDisposeToolMount();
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
    // Update backpack corn fill visual
    const fill = Math.max(0, Math.min(1, opts.bagRatio));
    if (fill > 0.02) {
      this.backpackCornPile.visible = true;
      this.backpackCornPile.scale.set(0.85 + fill * 0.25, 0.25 + fill * 0.85, 0.75 + fill * 0.2);
      this.backpackCornPile.position.y = 0.23 + fill * 0.11;
    } else {
      this.backpackCornPile.visible = false;
    }

    // Blink occasionally
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      const blink = this.blinkTimer > -0.12;
      this.leftEye.scale.y = blink ? 0.15 : 1;
      this.rightEye.scale.y = blink ? 0.15 : 1;
      if (this.blinkTimer <= -0.12) {
        this.blinkTimer = 2.4 + Math.random() * 2.8;
      }
    }

    // Walk / Idle animation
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

    // Harvesting arm animation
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
