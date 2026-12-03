import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { soundEngine } from '../audio/soundEngine';
import {
  FIELD_UNLOCK_COST,
  ROBOT_PURCHASE_COST,
  TOOL_MAP,
  TOTAL_FIELD_LEVELS,
  xpNeededForLevel,
} from '../data/gameData';
import { CharacterRig } from './CharacterRig';
import {
  generateRelics,
  getLevelBounds,
  getVisibleFieldLevels,
  HOPPER_INTERACT_RADIUS,
  HOPPER_POS,
  LevelFieldData,
  MultiLevelCornfield,
} from './cornfield';
import {
  buildCornCobsAndTasselGeometry,
  buildCornLeafCanopyGeometry,
  buildCornStalkGeometry,
  CornWindUniforms,
  injectCornWindShader,
} from './cornGeometry';
import { DeliveryRobot } from './DeliveryRobot';
import { AnimatedFarmProps, buildFarmsteadAndLandscape } from './farmsteadProps';
import {
  createCornCobTexture,
  createCornLeafTexture,
  createCornStalkTexture,
  createGlowSpriteTexture,
  createMeadowTexture,
  createSoilTextures,
} from './proceduralTextures';
import {
  GameStatsSnapshot,
  PovMode,
  RelicInstance,
  RobotUpgradeId,
  ToastItem,
  ToolId,
  UpgradeId,
} from '../types/game';

export interface SaveState {
  cash: number;
  totalEarned: number;
  totalKgSold: number;
  bagKg: number;
  currentFieldLevel: number;
  pendingOuterUnlock: boolean;
  level: number;
  xp: number;
  skillPoints: number;
  equippedTool: ToolId;
  unlockedTools: ToolId[];
  upgrades: Record<UpgradeId, number>;
  hasRobot: boolean;
  robotUpgrades: Record<RobotUpgradeId, number>;
  robotShopDeliveries: number;
  skills: Record<string, number>;
  foundRelicIds: string[];
  levelBiomass: Record<number, number[]>;
}

interface ChaffParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  kind: 'kernel' | 'leaf' | 'dust';
}

interface RenderedLevelSlot {
  stalkMesh: THREE.InstancedMesh;
  leafMesh: THREE.InstancedMesh;
  cobMesh: THREE.InstancedMesh;
}

const SAVE_KEY = 'every_last_grain_multilevel_v1';

export class CornfieldScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private animFrameId = 0;
  private clock = new THREE.Clock();
  private readonly isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia?.('(pointer: coarse)').matches);
  private readonly isLowPowerMobile =
    typeof window !== 'undefined' && (window.innerWidth < 768 || this.isTouchDevice);

  // World & Data
  private field: MultiLevelCornfield;
  private currentFieldLevel = 1;
  private pendingOuterUnlock = false;
  private relics: RelicInstance[] = [];
  private relicMeshes: Map<string, { group: THREE.Group; beacon: THREE.Mesh }> = new Map();
  private farmProps!: AnimatedFarmProps;
  private fenceGroup = new THREE.Group();
  private lotMesh!: THREE.Mesh;
  private soilMap!: THREE.CanvasTexture;
  private soilBump!: THREE.CanvasTexture;

  // Shared Corn Geometries & Materials + Strictly-3-Level Render Window
  private stalkGeo!: THREE.BufferGeometry;
  private stalkMat!: THREE.MeshStandardMaterial;
  private leafGeo!: THREE.BufferGeometry;
  private leafMat!: THREE.MeshStandardMaterial;
  private cobGeo!: THREE.BufferGeometry;
  private cobMat!: THREE.MeshStandardMaterial;
  private renderedLevelMeshes: Map<number, RenderedLevelSlot> = new Map();

  private windUniforms: CornWindUniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3() },
  };
  private dummy = new THREE.Object3D();

  // Ambient pollen motes
  private pollenPoints!: THREE.Points;
  private pollenBasePos!: Float32Array;

  // Player, Robot & POV state
  private characterRig!: CharacterRig;
  private robot = new DeliveryRobot();
  private povMode: PovMode = 'third';
  private camPosSmooth = new THREE.Vector3(HOPPER_POS.x + 5.8, 3.6, HOPPER_POS.z + 5.8);
  private camLookSmooth = new THREE.Vector3(HOPPER_POS.x + 3.2, 1.3, HOPPER_POS.z + 3.2);
  private playerPos = new THREE.Vector3(HOPPER_POS.x + 3.2, 1.65, HOPPER_POS.z + 3.2);
  private yaw = -Math.PI * 0.75;
  private pitch = -0.1;
  private keys = new Set<string>();
  private pointerLocked = false;
  private touchPlayActive = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchHarvesting = false;
  private isDiggingInput = false;
  private verticalVel = 0;
  private grounded = true;
  private walkBobPhase = 0;
  private isMovingNow = false;
  private isSprintingNow = false;
  private isHarvestingNow = false;

  // Target reticle, cut arc & particles
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private reticleGroup = new THREE.Group();
  private reticleOuter!: THREE.Mesh;
  private reticleInner!: THREE.Mesh;
  private reticleWall!: THREE.Mesh;
  private slashArc!: THREE.Mesh;
  private slashFlash = 0;
  private targetPoint = new THREE.Vector3();
  private hasValidTarget = false;

  private toolGroup = new THREE.Group();
  private toolRotor: THREE.Object3D | null = null;
  private toolSwingPhase = 0;

  private particles: ChaffParticle[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private readonly MAX_PARTICLES = 240;

  // Game Economy & Progression
  private cash = 0;
  private totalEarned = 0;
  private totalKgSold = 0;
  private bagKg = 0;
  private level = 1;
  private xp = 0;
  private skillPoints = 0;
  private equippedTool: ToolId = 'husker';
  private unlockedTools: Set<ToolId> = new Set(['husker']);
  private upgrades: Record<UpgradeId, number> = {
    bag: 0,
    motor: 0,
    nozzle: 0,
    contract: 0,
    boots: 0,
  };
  private hasRobot = false;
  private robotUpgrades: Record<RobotUpgradeId, number> = {
    robotSpeed: 0,
    robotCapacity: 0,
    robotReturn: 0,
  };
  private skills: Record<string, number> = {};
  private foundRelicIds: Set<string> = new Set();

  // Timers
  private frenzyActive = 0;
  private frenzyCooldown = 0;
  private baronAccumulator = 0;
  private saveTimer = 0;
  private uiSyncTimer = 0;
  private clearedPctCache = 0;

  // Callbacks to React UI
  private onStatsUpdate: (stats: GameStatsSnapshot) => void;
  private onToast: (toast: Omit<ToastItem, 'id'>) => void;
  private onOpenModal: (modal: 'shop' | 'journal' | null) => void;

  constructor(
    container: HTMLElement,
    callbacks: {
      onStatsUpdate: (stats: GameStatsSnapshot) => void;
      onToast: (toast: Omit<ToastItem, 'id'>) => void;
      onOpenModal: (modal: 'shop' | 'journal' | null) => void;
    },
  ) {
    this.container = container;
    this.onStatsUpdate = callbacks.onStatsUpdate;
    this.onToast = callbacks.onToast;
    this.onOpenModal = callbacks.onOpenModal;

    const saved = this.loadSave();
    if (saved) {
      this.cash = saved.cash;
      this.totalEarned = saved.totalEarned;
      this.totalKgSold = saved.totalKgSold;
      this.bagKg = saved.bagKg;
      this.currentFieldLevel = Math.max(1, Math.min(TOTAL_FIELD_LEVELS, saved.currentFieldLevel || 1));
      this.pendingOuterUnlock = Boolean(saved.pendingOuterUnlock);
      this.level = saved.level;
      this.xp = saved.xp;
      this.skillPoints = saved.skillPoints;
      this.equippedTool = saved.equippedTool;
      this.unlockedTools = new Set(saved.unlockedTools);
      this.upgrades = saved.upgrades;
      this.hasRobot = Boolean(saved.hasRobot);
      this.robotUpgrades = saved.robotUpgrades || {
        robotSpeed: 0,
        robotCapacity: 0,
        robotReturn: 0,
      };
      this.robot.shopDeliveries = saved.robotShopDeliveries || 0;
      this.skills = saved.skills;
      this.foundRelicIds = new Set(saved.foundRelicIds);
      this.field = new MultiLevelCornfield(saved.levelBiomass);
    } else {
      this.field = new MultiLevelCornfield();
    }

    this.relics = generateRelics(Array.from(this.foundRelicIds));
    this.clearedPctCache = this.field.getLevelClearedPercentage(this.currentFieldLevel);

    const viewW = container.clientWidth || window.innerWidth || 360;
    const viewH = container.clientHeight || window.innerHeight || 640;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isLowPowerMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.isLowPowerMobile ? 1.5 : 2),
    );
    this.renderer.setSize(viewW, viewH);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xedd19b, 0.005);

    this.camera = new THREE.PerspectiveCamera(68, viewW / viewH, 0.1, 450);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    if (!this.isLowPowerMobile) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(viewW, viewH),
        0.14,
        0.35,
        0.94,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    this.buildSkyAndLights();
    this.buildGroundAndFence();
    this.farmProps = buildFarmsteadAndLandscape(this.scene);
    this.initCornAssets();
    this.syncRenderedFieldLevels();
    this.rebuildFenceAndGroundBounds();
    this.buildAmbientPollen();
    this.buildRelicMeshes();
    this.buildReticleAndParticles();

    this.characterRig = new CharacterRig();
    this.characterRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.characterRig.setTool(this.equippedTool);
    this.scene.add(this.characterRig.root);
    this.scene.add(this.robot.root);

    this.rebuildHeldToolMesh();
    this.syncPovVisibility();

    this.bindEvents();
    this.emitStats();
    this.animate();
  }

  private loadSave(): SaveState | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveState;
      if (!parsed || typeof parsed.cash !== 'number') return null;
      return parsed;
    } catch {
      return null;
    }
  }

  public saveGame() {
    try {
      const levelBiomass: Record<number, number[]> = {};
      for (const [lvl, data] of this.field.levels.entries()) {
        levelBiomass[lvl] = Array.from(data.biomass);
      }
      const state: SaveState = {
        cash: this.cash,
        totalEarned: this.totalEarned,
        totalKgSold: this.totalKgSold,
        bagKg: this.bagKg,
        currentFieldLevel: this.currentFieldLevel,
        pendingOuterUnlock: this.pendingOuterUnlock,
        level: this.level,
        xp: this.xp,
        skillPoints: this.skillPoints,
        equippedTool: this.equippedTool,
        unlockedTools: Array.from(this.unlockedTools),
        upgrades: { ...this.upgrades },
        hasRobot: this.hasRobot,
        robotUpgrades: { ...this.robotUpgrades },
        robotShopDeliveries: this.robot.shopDeliveries,
        skills: { ...this.skills },
        foundRelicIds: Array.from(this.foundRelicIds),
        levelBiomass,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }

  public resetSave() {
    localStorage.removeItem(SAVE_KEY);
    this.cash = 0;
    this.totalEarned = 0;
    this.totalKgSold = 0;
    this.bagKg = 0;
    this.currentFieldLevel = 1;
    this.pendingOuterUnlock = false;
    this.level = 1;
    this.xp = 0;
    this.skillPoints = 0;
    this.equippedTool = 'husker';
    this.unlockedTools = new Set(['husker']);
    this.upgrades = { bag: 0, motor: 0, nozzle: 0, contract: 0, boots: 0 };
    this.hasRobot = false;
    this.robotUpgrades = { robotSpeed: 0, robotCapacity: 0, robotReturn: 0 };
    this.robot.reset();
    this.skills = {};
    this.foundRelicIds = new Set();
    this.frenzyActive = 0;
    this.frenzyCooldown = 0;
    this.field = new MultiLevelCornfield();
    this.relics = generateRelics([]);
    this.clearedPctCache = 0;

    this.playerPos.set(HOPPER_POS.x + 3.2, 1.65, HOPPER_POS.z + 3.2);
    this.yaw = -Math.PI * 0.75;
    this.pitch = -0.1;

    for (const { group, beacon } of this.relicMeshes.values()) {
      this.scene.remove(group);
      this.scene.remove(beacon);
    }
    this.relicMeshes.clear();
    this.buildRelicMeshes();
    this.characterRig.setTool(this.equippedTool);
    this.rebuildHeldToolMesh();

    // Clear and rebuild strictly [prev, current, next] levels
    for (const slot of this.renderedLevelMeshes.values()) {
      this.scene.remove(slot.stalkMesh);
      this.scene.remove(slot.leafMesh);
      this.scene.remove(slot.cobMesh);
      slot.stalkMesh.dispose();
      slot.leafMesh.dispose();
      slot.cobMesh.dispose();
    }
    this.renderedLevelMeshes.clear();
    this.syncRenderedFieldLevels();
    this.rebuildFenceAndGroundBounds();

    this.emitStats();
    this.onToast({
      title: 'Fresh Cornfield Lot',
      subtitle: `Level 1/${TOTAL_FIELD_LEVELS} ready. Grab your Pocket Husker!`,
      tone: 'amber',
    });
  }

  private buildSkyAndLights() {
    const sunDir = new THREE.Vector3(65, 42, 48).normalize();
    const skyGeo = new THREE.SphereGeometry(320, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2d6aa8) },
        midColor: { value: new THREE.Color(0x88b4d8) },
        horizonColor: { value: new THREE.Color(0xf7cb80) },
        sunDir: { value: sunDir },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.25, 0.85, h));
          float sunAmt = max(dot(normalize(vDir), sunDir), 0.0);
          col += vec3(1.0, 0.78, 0.42) * pow(sunAmt, 12.0) * 0.45;
          col += vec3(1.0, 0.95, 0.82) * pow(sunAmt, 180.0) * 1.1;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    const hemi = new THREE.HemisphereLight(0xfff1c4, 0x43301c, 1.05);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe0a3, 2.25);
    sun.position.copy(sunDir).multiplyScalar(62);
    sun.castShadow = true;
    const shadowSize = this.isLowPowerMobile ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 160;
    const d = 42;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    const bounce = new THREE.DirectionalLight(0x9ec5e8, 0.45);
    bounce.position.set(-40, 18, -35);
    this.scene.add(bounce);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 16, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          varying vec3 vP;
          void main(){
            vec3 sky = mix(vec3(0.95, 0.78, 0.48), vec3(0.24, 0.52, 0.85), clamp(vP.y * 1.4, 0.0, 1.0));
            vec3 ground = vec3(0.22, 0.16, 0.09);
            gl_FragColor = vec4(vP.y >= 0.0 ? sky : mix(vec3(0.65, 0.52, 0.3), ground, clamp(-vP.y * 2.0, 0.0, 1.0)), 1.0);
          }
        `,
      }),
    );
    envScene.add(envSky);
    const envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();
  }

  private buildGroundAndFence() {
    const { map, bumpMap } = createSoilTextures();
    this.soilMap = map;
    this.soilBump = bumpMap;
    const meadowMap = createMeadowTexture();

    const lotGeo = new THREE.PlaneGeometry(1, 1);
    lotGeo.rotateX(-Math.PI / 2);
    const lotMat = new THREE.MeshStandardMaterial({
      map: this.soilMap,
      bumpMap: this.soilBump,
      bumpScale: 0.08,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.lotMesh = new THREE.Mesh(lotGeo, lotMat);
    this.lotMesh.receiveShadow = true;
    this.scene.add(this.lotMesh);

    const outerPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(800, 800),
      new THREE.MeshStandardMaterial({ map: meadowMap, roughness: 0.95 }),
    );
    outerPlane.rotation.x = -Math.PI / 2;
    outerPlane.position.y = -0.04;
    outerPlane.receiveShadow = true;
    this.scene.add(outerPlane);

    this.scene.add(this.fenceGroup);
  }

  private rebuildFenceAndGroundBounds() {
    const nextVisibleLvl = Math.min(TOTAL_FIELD_LEVELS, this.currentFieldLevel + 1);
    const soilSize = getLevelBounds(nextVisibleLvl).outerHalf * 2;
    this.lotMesh.scale.set(soilSize, 1, soilSize);
    this.soilMap.repeat.set(soilSize / 6, soilSize / 6);
    this.soilBump.repeat.set(soilSize / 6, soilSize / 6);

    while (this.fenceGroup.children.length > 0) {
      this.fenceGroup.remove(this.fenceGroup.children[0]);
    }

    const half = getLevelBounds(this.currentFieldLevel).outerHalf;
    const fullLen = half * 2 + 1;
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5c3e28, roughness: 0.92 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x765238, roughness: 0.88 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x3f2a1a, roughness: 0.9 });
    const postGeo = new THREE.BoxGeometry(0.2, 1.38, 0.2);
    const capGeo = new THREE.BoxGeometry(0.25, 0.08, 0.25);

    const step = 4;
    for (let p = -half; p <= half; p += step) {
      const coords: [number, number][] = [
        [p, -half - 0.5],
        [p, half + 0.5],
        [-half - 0.5, p],
        [half + 0.5, p],
      ];
      for (const [fx, fz] of coords) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(fx, 0.66, fz);
        post.castShadow = true;
        post.receiveShadow = true;
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(fx, 1.36, fz);
        this.fenceGroup.add(post, cap);
      }
    }

    const hRailGeo = new THREE.BoxGeometry(fullLen, 0.09, 0.07);
    const vRailGeo = new THREE.BoxGeometry(0.07, 0.09, fullLen);
    for (const y of [0.55, 1.05]) {
      const r1 = new THREE.Mesh(hRailGeo, railMat);
      r1.position.set(0, y, -half - 0.5);
      const r2 = new THREE.Mesh(hRailGeo, railMat);
      r2.position.set(0, y, half + 0.5);
      const r3 = new THREE.Mesh(vRailGeo, railMat);
      r3.position.set(-half - 0.5, y, 0);
      const r4 = new THREE.Mesh(vRailGeo, railMat);
      r4.position.set(half + 0.5, y, 0);
      this.fenceGroup.add(r1, r2, r3, r4);
    }
  }

  private initCornAssets() {
    this.stalkGeo = buildCornStalkGeometry();
    const stalkTex = createCornStalkTexture();
    this.stalkMat = new THREE.MeshStandardMaterial({ map: stalkTex, roughness: 0.76 });
    injectCornWindShader(this.stalkMat, this.windUniforms);

    this.leafGeo = buildCornLeafCanopyGeometry();
    const leafTex = createCornLeafTexture();
    this.leafMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      alphaTest: 0.35,
      vertexColors: true,
      roughness: 0.68,
      side: THREE.DoubleSide,
      emissive: 0x2c4208,
      emissiveIntensity: 0.18,
    });
    injectCornWindShader(this.leafMat, this.windUniforms);

    this.cobGeo = buildCornCobsAndTasselGeometry();
    const cobTex = createCornCobTexture();
    this.cobMat = new THREE.MeshStandardMaterial({
      map: cobTex,
      roughness: 0.42,
      metalness: 0.08,
      emissive: 0x713f12,
      emissiveIntensity: 0.2,
    });
    injectCornWindShader(this.cobMat, this.windUniforms);
  }

  /**
   * Enforces the strict 3-field rendering window: only [prev, current, next] levels are rendered.
   */
  private syncRenderedFieldLevels() {
    const visible = getVisibleFieldLevels(this.currentFieldLevel);
    const visibleSet = new Set(visible);

    // Cull any levels outside [prev, current, next]
    for (const [lvl, slot] of this.renderedLevelMeshes.entries()) {
      if (!visibleSet.has(lvl)) {
        this.scene.remove(slot.stalkMesh);
        this.scene.remove(slot.leafMesh);
        this.scene.remove(slot.cobMesh);
        slot.stalkMesh.dispose();
        slot.leafMesh.dispose();
        slot.cobMesh.dispose();
        this.renderedLevelMeshes.delete(lvl);
      }
    }

    // Create meshes for any newly entered level in [prev, current, next]
    for (const lvl of visible) {
      if (this.renderedLevelMeshes.has(lvl)) continue;
      const data = this.field.levels.get(lvl);
      if (!data || data.count === 0) continue;

      const stalkMesh = new THREE.InstancedMesh(this.stalkGeo, this.stalkMat, data.count);
      stalkMesh.castShadow = true;
      stalkMesh.receiveShadow = true;

      const leafMesh = new THREE.InstancedMesh(this.leafGeo, this.leafMat, data.count);
      leafMesh.castShadow = !this.isLowPowerMobile;
      leafMesh.receiveShadow = true;

      const cobMesh = new THREE.InstancedMesh(this.cobGeo, this.cobMat, data.count);

      const color = new THREE.Color();
      for (let i = 0; i < data.count; i++) {
        const h = ((i * 37 + lvl * 13) % 100) / 100;
        color.setHSL(0.22 + h * 0.04, 0.58, 0.46 + h * 0.14);
        stalkMesh.setColorAt(i, color);
        color.setHSL(0.23 + h * 0.05, 0.65, 0.48 + h * 0.16);
        leafMesh.setColorAt(i, color);
      }
      if (stalkMesh.instanceColor) stalkMesh.instanceColor.needsUpdate = true;
      if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;

      const slot: RenderedLevelSlot = { stalkMesh, leafMesh, cobMesh };
      this.renderedLevelMeshes.set(lvl, slot);
      this.updateAllCellsForLevel(data, slot);

      this.scene.add(stalkMesh, leafMesh, cobMesh);
    }
  }

  private updateSingleCornCell(data: LevelFieldData, slot: RenderedLevelSlot, idx: number) {
    const init = data.initialBiomass[idx];
    if (init <= 0) {
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      slot.stalkMesh.setMatrixAt(idx, this.dummy.matrix);
      slot.leafMesh.setMatrixAt(idx, this.dummy.matrix);
      slot.cobMesh.setMatrixAt(idx, this.dummy.matrix);
      return;
    }

    const bio = data.biomass[idx];
    const wx = data.stalkX[idx];
    const wz = data.stalkZ[idx];
    const yaw = data.stalkYaw[idx];
    const maxH = data.stalkMaxHeight[idx];

    if (bio <= 0.001) {
      this.dummy.position.set(wx, 0, wz);
      this.dummy.rotation.set(0, yaw, 0);
      this.dummy.scale.set(0.95, 0.09, 0.95);
      this.dummy.updateMatrix();
      slot.stalkMesh.setMatrixAt(idx, this.dummy.matrix);

      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      slot.leafMesh.setMatrixAt(idx, this.dummy.matrix);
      slot.cobMesh.setMatrixAt(idx, this.dummy.matrix);
      return;
    }

    const ratio = Math.max(0.16, bio / init);
    const height = maxH * ratio;

    this.dummy.position.set(wx, 0, wz);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.set(0.95 + ratio * 0.22, height, 0.95 + ratio * 0.22);
    this.dummy.updateMatrix();
    slot.stalkMesh.setMatrixAt(idx, this.dummy.matrix);
    slot.leafMesh.setMatrixAt(idx, this.dummy.matrix);
    slot.cobMesh.setMatrixAt(idx, this.dummy.matrix);
  }

  private updateAllCellsForLevel(data: LevelFieldData, slot: RenderedLevelSlot) {
    for (let i = 0; i < data.count; i++) {
      this.updateSingleCornCell(data, slot, i);
    }
    slot.stalkMesh.instanceMatrix.needsUpdate = true;
    slot.leafMesh.instanceMatrix.needsUpdate = true;
    slot.cobMesh.instanceMatrix.needsUpdate = true;
  }

  private buildAmbientPollen() {
    const count = 360;
    const positions = new Float32Array(count * 3);
    this.pollenBasePos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 80;
      const y = 0.6 + Math.random() * 3.4;
      const z = (Math.random() - 0.5) * 80;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.pollenBasePos[i * 3] = x;
      this.pollenBasePos[i * 3 + 1] = y;
      this.pollenBasePos[i * 3 + 2] = z;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: createGlowSpriteTexture(),
      size: 0.18,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.pollenPoints = new THREE.Points(geo, mat);
    this.scene.add(this.pollenPoints);
  }

  private buildRelicMeshes() {
    for (const r of this.relics) {
      if (r.collected) continue;
      const group = new THREE.Group();
      group.position.set(r.x, 0.38, r.z);

      let geo: THREE.BufferGeometry;
      switch (r.def.shape) {
        case 'urn':
          geo = new THREE.CylinderGeometry(0.18, 0.14, 0.42, 14);
          break;
        case 'ring':
          geo = new THREE.TorusGeometry(0.22, 0.07, 12, 24);
          break;
        case 'gem':
          geo = new THREE.OctahedronGeometry(0.24, 0);
          break;
        case 'disc':
          geo = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 18);
          break;
        case 'cone':
          geo = new THREE.ConeGeometry(0.22, 0.42, 14);
          break;
        default:
          geo = new THREE.BoxGeometry(0.34, 0.24, 0.28);
          break;
      }

      const mat = new THREE.MeshStandardMaterial({
        color: r.def.color,
        emissive: r.def.color,
        emissiveIntensity: 0.75,
        metalness: 0.55,
        roughness: 0.22,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      group.add(mesh);

      const haloGeo = new THREE.RingGeometry(0.34, 0.46, 28);
      haloGeo.rotateX(-Math.PI / 2);
      const halo = new THREE.Mesh(
        haloGeo,
        new THREE.MeshBasicMaterial({
          color: r.def.color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        }),
      );
      halo.position.y = -0.32;
      group.add(halo);

      group.visible = false;
      this.scene.add(group);

      const beaconGeo = new THREE.CylinderGeometry(0.06, 0.2, 16, 12, 1, true);
      beaconGeo.translate(0, 8, 0);
      const beacon = new THREE.Mesh(
        beaconGeo,
        new THREE.MeshBasicMaterial({
          color: 0xc084fc,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beacon.position.set(r.x, 0, r.z);
      beacon.visible = false;
      this.scene.add(beacon);

      this.relicMeshes.set(r.def.id, { group, beacon });
    }
  }

  private buildReticleAndParticles() {
    const outerGeo = new THREE.RingGeometry(0.92, 1.0, 48);
    outerGeo.rotateX(-Math.PI / 2);
    this.reticleOuter = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      }),
    );

    const innerGeo = new THREE.CircleGeometry(0.92, 36);
    innerGeo.rotateX(-Math.PI / 2);
    this.reticleInner = new THREE.Mesh(
      innerGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.18,
      }),
    );

    const wallGeo = new THREE.CylinderGeometry(1.0, 1.0, 0.85, 44, 1, true);
    wallGeo.translate(0, 0.425, 0);
    this.reticleWall = new THREE.Mesh(
      wallGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    );

    const slashGeo = new THREE.RingGeometry(0.55, 1.05, 28, 1, 0, Math.PI * 1.15);
    slashGeo.rotateX(-Math.PI / 2);
    this.slashArc = new THREE.Mesh(
      slashGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      }),
    );
    this.slashArc.position.y = 0.45;

    this.reticleGroup.add(this.reticleInner, this.reticleOuter, this.reticleWall, this.slashArc);
    this.reticleGroup.visible = false;
    this.scene.add(this.reticleGroup);

    const pGeo = new THREE.BoxGeometry(0.08, 0.055, 0.08);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.scene.add(this.particleMesh);
  }

  private rebuildHeldToolMesh() {
    this.camera.remove(this.toolGroup);
    this.toolGroup = new THREE.Group();
    this.toolRotor = null;
    const tool = TOOL_MAP[this.equippedTool];

    const oakMat = new THREE.MeshStandardMaterial({ color: 0x7c3f16, roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.82,
      roughness: 0.25,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: tool.color,
      metalness: 0.85,
      roughness: 0.18,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: tool.color });

    if (this.equippedTool === 'husker') {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 10), oakMat);
      handle.rotation.x = Math.PI / 2;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10), brassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.z = -0.11;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.038, 0.19), steelMat);
      blade.position.z = -0.21;
      this.toolGroup.add(handle, collar, blade);
    } else if (this.equippedTool === 'sickle') {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.28, 10), oakMat);
      handle.rotation.x = Math.PI / 2;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.035, 10), brassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.z = -0.14;
      const hook = new THREE.Mesh(
        new THREE.TorusGeometry(0.15, 0.02, 8, 22, Math.PI * 1.15),
        steelMat,
      );
      hook.rotation.x = Math.PI / 2;
      hook.position.set(0.07, 0, -0.26);
      this.toolGroup.add(handle, collar, hook);
    } else if (this.equippedTool === 'scythe') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.027, 0.9, 10), oakMat);
      pole.rotation.x = Math.PI / 2.25;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), brassMat);
      collar.position.set(0, 0.05, -0.39);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.075), steelMat);
      blade.position.set(-0.16, 0.05, -0.43);
      blade.rotation.y = 0.28;
      this.toolGroup.add(pole, collar, blade);
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.44, 12), steelMat);
      body.rotation.x = Math.PI / 2;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 16), glowMat);
      trim.position.z = -0.18;

      const rotorGroup = new THREE.Group();
      rotorGroup.position.z = -0.28;
      const radius = this.equippedTool === 'combine_head' ? 0.2 : 0.13;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.022, 8, 18), brassMat);
      const cross1 = new THREE.Mesh(new THREE.BoxGeometry(radius * 2, 0.02, 0.03), glowMat);
      const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, radius * 2, 0.03), glowMat);
      rotorGroup.add(ring, cross1, cross2);
      this.toolRotor = rotorGroup;

      this.toolGroup.add(body, trim, rotorGroup);
    }

    this.toolGroup.position.set(0.35, -0.27, -0.52);
    this.camera.add(this.toolGroup);
  }

  // --- Computed Stats ---

  public getBagCapacity(): number {
    const bagLvl = this.upgrades.bag || 0;
    const skillRank = this.skills.log_capacity || 0;
    return 2.5 * Math.pow(1.45, bagLvl) * (1 + skillRank * 0.2);
  }

  public getEffectiveKgPerSec(): number {
    const base = TOOL_MAP[this.equippedTool].kgPerSec;
    const motorMult = 1 + (this.upgrades.motor || 0) * 0.25;
    const skillMult = 1 + (this.skills.rep_edge || 0) * 0.15;
    const frenzyMult = this.frenzyActive > 0 ? 3.0 : 1.0;
    return base * motorMult * skillMult * frenzyMult;
  }

  public getEffectiveRadius(): number {
    const base = TOOL_MAP[this.equippedTool].radius;
    const nozzleMult = 1 + (this.upgrades.nozzle || 0) * 0.12;
    const skillMult = 1 + (this.skills.rep_swath || 0) * 0.12;
    const frenzyMult = this.frenzyActive > 0 ? 1.5 : 1.0;
    return base * nozzleMult * skillMult * frenzyMult;
  }

  public getEffectiveReach(): number {
    const base = TOOL_MAP[this.equippedTool].reach;
    const skillBonus = (this.skills.end_reach || 0) * 1.2;
    return base + skillBonus;
  }

  public getEffectivePricePerKg(): number {
    const base = 1.0 + (this.upgrades.contract || 0) * 0.35;
    const skillMult = 1 + (this.skills.eco_negotiate || 0) * 0.15;
    return base * skillMult;
  }

  // --- Automatic Field Unlock ($250, exact pop-up) ---

  private checkAndTriggerAutoFieldUnlock() {
    if (this.currentFieldLevel >= TOTAL_FIELD_LEVELS) return;

    if (!this.pendingOuterUnlock) {
      const completed = this.field.forceClearTinyRemainderIfComplete(this.currentFieldLevel);
      if (!completed) return;
      // Sync visuals for snapped remainder
      const data = this.field.levels.get(this.currentFieldLevel);
      const slot = this.renderedLevelMeshes.get(this.currentFieldLevel);
      if (data && slot) this.updateAllCellsForLevel(data, slot);
      this.pendingOuterUnlock = true;
    }

    if (this.pendingOuterUnlock && this.cash >= FIELD_UNLOCK_COST) {
      this.cash -= FIELD_UNLOCK_COST;
      this.pendingOuterUnlock = false;
      this.currentFieldLevel += 1;
      this.syncRenderedFieldLevels();
      this.rebuildFenceAndGroundBounds();
      this.clearedPctCache = this.field.getLevelClearedPercentage(this.currentFieldLevel);
      soundEngine.playRelic();
      // Exact required pop-up feedback
      this.onToast({
        title: 'You have unlocked the outer field.',
        tone: 'emerald',
      });
      this.saveGame();
      this.emitStats();
    }
  }

  // --- Actions exposed to UI ---

  public setPovMode(mode: PovMode) {
    this.povMode = mode;
    this.syncPovVisibility();
    const label =
      mode === 'first' ? '1st-Person POV' : mode === 'second' ? '2nd-Person POV' : '3rd-Person POV';
    this.onToast({
      title: label,
      subtitle: 'Press V or 1 / 2 / 3 anytime to switch camera view.',
      tone: 'cyan',
    });
    this.emitStats();
  }

  public cyclePovMode() {
    const next: PovMode =
      this.povMode === 'first' ? 'third' : this.povMode === 'third' ? 'second' : 'first';
    this.setPovMode(next);
  }

  private syncPovVisibility() {
    if (this.characterRig) {
      this.characterRig.root.visible = this.povMode !== 'first';
    }
    if (this.toolGroup) {
      this.toolGroup.visible = this.povMode === 'first';
    }
  }

  private isActivePlay(): boolean {
    return this.pointerLocked || this.touchPlayActive;
  }

  public requestPointerLock() {
    if (this.isTouchDevice || typeof this.renderer.domElement.requestPointerLock !== 'function') {
      this.touchPlayActive = true;
      this.emitStats();
      return;
    }
    try {
      const res = this.renderer.domElement.requestPointerLock() as unknown;
      if (res && typeof (res as Promise<void>).catch === 'function') {
        (res as Promise<void>).catch(() => {
          this.touchPlayActive = true;
          this.emitStats();
        });
      }
    } catch {
      this.touchPlayActive = true;
      this.emitStats();
    }
  }

  public exitPointerLock() {
    this.touchPlayActive = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchHarvesting = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitStats();
  }

  public setTouchMove(x: number, y: number) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addTouchLook(dx: number, dy: number) {
    if (!this.isActivePlay()) return;
    const sens = 0.0045;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-Math.PI * 0.42, Math.min(Math.PI * 0.4, this.pitch - dy * sens));
  }

  public setTouchHarvest(active: boolean) {
    this.touchHarvesting = active;
  }

  public triggerJump() {
    if (this.grounded && this.isActivePlay()) {
      this.verticalVel = 5.6;
      this.grounded = false;
    }
  }

  public buyOrEquipTool(id: ToolId) {
    const tool = TOOL_MAP[id];
    if (!tool) return;
    if (this.unlockedTools.has(id)) {
      this.equippedTool = id;
      this.characterRig.setTool(id);
      this.rebuildHeldToolMesh();
      this.syncPovVisibility();
      soundEngine.playUpgrade();
      this.emitStats();
      return;
    }
    if (this.cash < tool.cost) return;
    this.cash -= tool.cost;
    this.unlockedTools.add(id);
    this.equippedTool = id;
    this.characterRig.setTool(id);
    this.rebuildHeldToolMesh();
    this.syncPovVisibility();
    soundEngine.playUpgrade();
    this.onToast({
      title: `Equipped ${tool.name}`,
      subtitle: `${tool.kgPerSec.toFixed(1)} kg/s • ${tool.radius.toFixed(1)}m swath`,
      tone: 'cyan',
    });
    this.saveGame();
    this.emitStats();
  }

  public buyUpgrade(id: UpgradeId, cost: number, maxLevel: number) {
    const cur = this.upgrades[id] || 0;
    if (cur >= maxLevel || this.cash < cost) return;
    this.cash -= cost;
    this.upgrades[id] = cur + 1;
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  public buyRobot() {
    if (this.hasRobot || this.cash < ROBOT_PURCHASE_COST) return;
    this.cash -= ROBOT_PURCHASE_COST;
    this.hasRobot = true;
    soundEngine.playRelic();
    this.onToast({
      title: 'Delivery Robot Deployed!',
      subtitle: 'Hauls ~half sack per trip to Checkpoint Harvester & returns to Shop.',
      tone: 'cyan',
    });
    this.saveGame();
    this.emitStats();
  }

  public buyRobotUpgrade(id: RobotUpgradeId, cost: number, maxLevel: number) {
    if (!this.hasRobot) return;
    const cur = this.robotUpgrades[id] || 0;
    if (cur >= maxLevel || this.cash < cost) return;
    this.cash -= cost;
    this.robotUpgrades[id] = cur + 1;
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  public buySkill(skillId: string, maxRank: number, costPerRank: number, requires?: string) {
    const cur = this.skills[skillId] || 0;
    if (cur >= maxRank || this.skillPoints < costPerRank) return;
    if (requires && (this.skills[requires] || 0) < 1) return;
    this.skillPoints -= costPerRank;
    this.skills[skillId] = cur + 1;
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  public respecSkills() {
    if (this.bagKg > 0.05) {
      this.onToast({
        title: 'Empty your harvest sack first',
        subtitle: 'Deposit your carried corn at the Silo Hopper before resetting skills.',
        tone: 'rose',
      });
      return;
    }
    let refunded = 0;
    for (const [id, rank] of Object.entries(this.skills)) {
      const costPer =
        id.endsWith('frenzy') ||
        id.endsWith('autolink') ||
        id.endsWith('baron') ||
        id.endsWith('sense') ||
        id.endsWith('tireless')
          ? 2
          : 1;
      refunded += rank * costPer;
    }
    this.skills = {};
    this.skillPoints += refunded;
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  public sellBagAtHopper() {
    if (this.bagKg <= 0.01) return;
    const dist = Math.hypot(this.playerPos.x - HOPPER_POS.x, this.playerPos.z - HOPPER_POS.z);
    if (dist > HOPPER_INTERACT_RADIUS) return;

    const kgSold = this.bagKg;
    const price = this.getEffectivePricePerKg();
    const earned = kgSold * price;

    this.bagKg = 0;
    this.cash += earned;
    this.totalEarned += earned;
    this.totalKgSold += kgSold;
    this.grantXp(kgSold * 3.5);

    soundEngine.playSell();
    this.onToast({
      title: `Sold ${kgSold.toFixed(2)} kg of Corn`,
      subtitle: `+$${earned.toFixed(2)} at $${price.toFixed(2)}/kg`,
      tone: 'emerald',
    });
    this.checkAndTriggerAutoFieldUnlock();
    this.saveGame();
    this.emitStats();
  }

  public triggerFrenzy() {
    if ((this.skills.rep_frenzy || 0) < 1) return;
    if (this.frenzyCooldown > 0 || this.frenzyActive > 0) return;
    this.frenzyActive = 12;
    this.frenzyCooldown = 35;
    soundEngine.playFrenzy();
    this.onToast({
      title: 'HARVEST FRENZY!',
      subtitle: '3x cut speed & +50% swath width for 12s',
      tone: 'cyan',
    });
    this.emitStats();
  }

  private grantXp(rawXp: number) {
    const mult = 1 + (this.skills.exp_xp || 0) * 0.25;
    this.xp += rawXp * mult;
    while (this.xp >= xpNeededForLevel(this.level)) {
      this.xp -= xpNeededForLevel(this.level);
      this.level += 1;
      this.skillPoints += 1;
      soundEngine.playRelic();
      this.onToast({
        title: `Level ${this.level} Reached!`,
        subtitle: '+1 Skill Point earned (Press J to open Journal)',
        tone: 'amber',
      });
    }
  }

  // --- Event Listeners ---

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.add(code);

    if (code === 'KeyB') {
      this.exitPointerLock();
      this.onOpenModal('shop');
    } else if (code === 'KeyJ') {
      this.exitPointerLock();
      this.onOpenModal('journal');
    } else if (code === 'KeyF') {
      this.sellBagAtHopper();
    } else if (code === 'KeyQ') {
      this.triggerFrenzy();
    } else if (code === 'KeyV') {
      this.cyclePovMode();
    } else if (code === 'Digit1') {
      this.setPovMode('first');
    } else if (code === 'Digit2') {
      this.setPovMode('second');
    } else if (code === 'Digit3') {
      this.setPovMode('third');
    } else if (code === 'Space' && this.grounded && this.isActivePlay()) {
      this.verticalVel = 5.6;
      this.grounded = false;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.pointerLocked) return;
    const sens = 0.0021;
    this.yaw -= e.movementX * sens;
    this.pitch = Math.max(-Math.PI * 0.42, Math.min(Math.PI * 0.4, this.pitch - e.movementY * sens));
  };

  private onWheel = (e: WheelEvent) => {
    if (!this.pointerLocked) return;
    this.pitch = Math.max(
      -Math.PI * 0.42,
      Math.min(Math.PI * 0.4, this.pitch - Math.sign(e.deltaY) * 0.055),
    );
  };

  private onMouseDown = (e: MouseEvent) => {
    if (e.button === 0 && this.pointerLocked) {
      this.isDiggingInput = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.isDiggingInput = false;
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) {
      this.isDiggingInput = false;
      this.keys.clear();
    }
    this.emitStats();
  };

  private onResize = () => {
    if (!this.container) return;
    const w = this.container.clientWidth || window.innerWidth || 360;
    const h = this.container.clientHeight || window.innerHeight || 640;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.bloomPass?.setSize(w, h);
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('resize', this.onResize);
  }

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('resize', this.onResize);
    this.saveGame();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  // --- Main Simulation Loop ---

  private animate = () => {
    this.animFrameId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    this.windUniforms.uTime.value = elapsed;
    this.windUniforms.uPlayerPos.value.copy(this.playerPos);

    this.updateTimers(dt);
    this.updateMovement(dt);
    this.updateCameraPov(dt);
    this.updateTargeting(elapsed);
    this.updateHarvesting(dt, elapsed);
    this.updateRobot(dt, elapsed);
    this.characterRig.update(dt, elapsed, {
      isMoving: this.isMovingNow,
      isSprinting: this.isSprintingNow,
      isHarvesting: this.isHarvestingNow,
      isMotorized: TOOL_MAP[this.equippedTool].isMotorized,
      grounded: this.grounded,
      bagRatio: this.bagKg / Math.max(0.1, this.getBagCapacity()),
      pitch: this.pitch,
    });
    this.updateRelics(elapsed);
    this.updateParticles(dt);
    this.updateAtmosphere(dt, elapsed);

    this.saveTimer += dt;
    if (this.saveTimer > 5) {
      this.saveTimer = 0;
      this.saveGame();
    }

    this.uiSyncTimer += dt;
    if (this.uiSyncTimer > 0.08) {
      this.uiSyncTimer = 0;
      this.emitStats();
    }

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private updateRobot(dt: number, elapsed: number) {
    const robotSpeed = 5.5 * (1 + (this.robotUpgrades.robotSpeed || 0) * 0.25);
    const perTripCapacity =
      this.getBagCapacity() * (0.5 + (this.robotUpgrades.robotCapacity || 0) * 0.05);

    this.robot.update(dt, elapsed, {
      enabled: this.hasRobot,
      speed: robotSpeed,
      perTripCapacity,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      bagKg: this.bagKg,
      onPickupFromBag: (requestedKg: number) => {
        const take = Math.min(this.bagKg, requestedKg);
        this.bagKg = Math.max(0, this.bagKg - take);
        return take;
      },
      onDeliverToHopper: (deliveredKg: number) => {
        const earned = deliveredKg * this.getEffectivePricePerKg();
        this.cash += earned;
        this.totalEarned += earned;
        this.totalKgSold += deliveredKg;
        this.grantXp(deliveredKg * 3.5);
        soundEngine.playSell();
        this.checkAndTriggerAutoFieldUnlock();
      },
      onCompleteShopReturn: () => {
        const bonus = Math.round(12 * (1 + (this.robotUpgrades.robotReturn || 0) * 0.15));
        this.cash += bonus;
        this.totalEarned += bonus;
        soundEngine.playUpgrade();
        this.onToast({
          title: 'Robot Returned Completed Item to Shop',
          subtitle: `2-trip full sack cycle finished • +$${bonus} shop bonus`,
          tone: 'cyan',
        });
        this.checkAndTriggerAutoFieldUnlock();
      },
    });
  }

  private updateAtmosphere(dt: number, elapsed: number) {
    this.farmProps.siloTurbine.rotation.y += dt * 3.8;
    this.farmProps.windmillWheel.rotation.z -= dt * 0.9;
    this.farmProps.clouds.position.x = Math.sin(elapsed * 0.025) * 18;

    const beaconPulse = Math.sin(elapsed * 4.5) > 0.2 ? 0xffbb33 : 0x7c2d12;
    (this.farmProps.beaconLight.material as THREE.MeshBasicMaterial).color.setHex(beaconPulse);

    const pulse = 0.45 + Math.sin(elapsed * 3.2) * 0.22;
    (this.farmProps.hopperRing.material as THREE.MeshBasicMaterial).opacity = pulse;

    this.farmProps.scaleBoard.update(
      this.bagKg,
      this.getEffectivePricePerKg(),
      this.clearedPctCache,
    );

    const posAttr = this.pollenPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] = this.pollenBasePos[i] + Math.sin(elapsed * 0.55 + i) * 0.9;
      arr[i + 1] = this.pollenBasePos[i + 1] + Math.cos(elapsed * 0.7 + i * 0.3) * 0.25;
      arr[i + 2] = this.pollenBasePos[i + 2] + Math.cos(elapsed * 0.48 + i * 0.7) * 0.9;
    }
    posAttr.needsUpdate = true;
  }

  private updateTimers(dt: number) {
    if (this.frenzyActive > 0) {
      this.frenzyActive = Math.max(0, this.frenzyActive - dt);
    }
    if (this.frenzyCooldown > 0) {
      this.frenzyCooldown = Math.max(0, this.frenzyCooldown - dt);
    }

    if ((this.skills.eco_baron || 0) >= 1 && this.clearedPctCache > 0.5) {
      this.baronAccumulator += dt;
      if (this.baronAccumulator >= 1.0) {
        const passive = (this.clearedPctCache / 100) * 18.0;
        this.cash += passive;
        this.totalEarned += passive;
        this.baronAccumulator -= 1.0;
        this.checkAndTriggerAutoFieldUnlock();
      }
    }
  }

  private updateMovement(dt: number) {
    const bootsMult = 1 + (this.upgrades.boots || 0) * 0.1;
    const strideMult = 1 + (this.skills.end_stride || 0) * 0.1;
    const touchMag = Math.hypot(this.touchMoveX, this.touchMoveY);
    const isSprinting =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || touchMag > 0.85;
    const tirelessBonus = (this.skills.end_tireless || 0) >= 1 ? 1.35 : 1.0;
    const speed = 5.4 * bootsMult * strideMult * (isSprinting ? 1.55 * tirelessBonus : 1.0);

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();

    if (this.isActivePlay()) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(forward);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(forward);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);

      if (Math.abs(this.touchMoveX) > 0.08 || Math.abs(this.touchMoveY) > 0.08) {
        move.addScaledVector(forward, this.touchMoveY);
        move.addScaledVector(right, this.touchMoveX);
      }
    }

    const activeHalf = getLevelBounds(this.currentFieldLevel).outerHalf;
    this.isMovingNow = move.lengthSq() > 0;
    this.isSprintingNow = isSprinting;
    if (this.isMovingNow) {
      move.normalize().multiplyScalar(speed * dt);
      this.playerPos.x = Math.max(-activeHalf + 0.6, Math.min(activeHalf - 0.6, this.playerPos.x + move.x));
      this.playerPos.z = Math.max(-activeHalf + 0.6, Math.min(activeHalf - 0.6, this.playerPos.z + move.z));
      if (this.grounded) {
        this.walkBobPhase += dt * (isSprinting ? 13 : 9);
      }
    }

    if (!this.grounded) {
      this.verticalVel -= 15.5 * dt;
      this.playerPos.y += this.verticalVel * dt;
      if (this.playerPos.y <= 1.65) {
        this.playerPos.y = 1.65;
        this.verticalVel = 0;
        this.grounded = true;
      }
    }

    this.characterRig.root.position.set(this.playerPos.x, this.playerPos.y - 1.65, this.playerPos.z);
    this.characterRig.root.rotation.y = this.yaw + Math.PI;
  }

  private updateCameraPov(dt: number) {
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const bobOffset =
      this.isMovingNow && this.grounded && this.povMode === 'first'
        ? Math.sin(this.walkBobPhase) * 0.036
        : 0;

    if (this.povMode === 'first') {
      this.camera.position.set(this.playerPos.x, this.playerPos.y + bobOffset, this.playerPos.z);
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.camPosSmooth.copy(this.camera.position);
      this.camera.updateMatrixWorld();
      return;
    }

    const alpha = 1 - Math.exp(-14 * dt);
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (this.povMode === 'third') {
      const camHeight = THREE.MathUtils.clamp(2.3 - this.pitch * 1.6, 0.75, 4.3);
      desiredPos
        .copy(this.playerPos)
        .addScaledVector(forward, -3.5)
        .addScaledVector(right, 0.52);
      desiredPos.y = camHeight;

      const lookForwardDist = THREE.MathUtils.clamp(3.6 + this.pitch * 4.8, 0.7, 9.0);
      const lookY = THREE.MathUtils.clamp(0.65 + this.pitch * 3.1, -0.35, 2.8);
      desiredLook
        .copy(this.playerPos)
        .addScaledVector(forward, lookForwardDist)
        .addScaledVector(right, 0.15);
      desiredLook.y = lookY;
    } else {
      const pitchLift = this.pitch * 1.4;
      desiredPos
        .copy(this.playerPos)
        .addScaledVector(forward, 3.55)
        .addScaledVector(right, 0.85);
      desiredPos.y = Math.max(0.6, this.playerPos.y + 0.28 + pitchLift);

      desiredLook.copy(this.playerPos);
      desiredLook.y = this.playerPos.y - 0.18;
    }

    this.camPosSmooth.lerp(desiredPos, alpha);
    this.camLookSmooth.lerp(desiredLook, alpha);
    this.camera.position.copy(this.camPosSmooth);
    this.camera.lookAt(this.camLookSmooth);
    this.camera.updateMatrixWorld();
  }

  private updateTargeting(elapsed: number) {
    const reach = this.getEffectiveReach();
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    let tx = this.playerPos.x + forward.x * 2.0;
    let tz = this.playerPos.z + forward.z * 2.0;

    if (this.povMode === 'second') {
      const norm = THREE.MathUtils.clamp((this.pitch + 0.55) / 0.95, 0, 1);
      const aimDist = THREE.MathUtils.lerp(0.6, reach, norm);
      tx = this.playerPos.x + forward.x * aimDist;
      tz = this.playerPos.z + forward.z * aimDist;
    } else {
      this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
      const hit = new THREE.Vector3();
      const hitGround = this.raycaster.ray.intersectPlane(this.groundPlane, hit);

      if (hitGround && this.raycaster.ray.direction.y < -0.02) {
        const dx = hit.x - this.playerPos.x;
        const dz = hit.z - this.playerPos.z;
        const forwardProj = dx * forward.x + dz * forward.z;
        if (this.povMode === 'third' && forwardProj < 0.45) {
          tx = this.playerPos.x + forward.x * 0.45;
          tz = this.playerPos.z + forward.z * 0.45;
        } else {
          const dist = Math.hypot(dx, dz);
          if (dist > 0.001) {
            const clampedDist = THREE.MathUtils.clamp(dist, 0.45, reach);
            tx = this.playerPos.x + (dx / dist) * clampedDist;
            tz = this.playerPos.z + (dz / dist) * clampedDist;
          }
        }
      } else {
        const dirXZ = new THREE.Vector2(
          this.raycaster.ray.direction.x,
          this.raycaster.ray.direction.z,
        );
        if (dirXZ.lengthSq() > 0.0001) dirXZ.normalize();
        else dirXZ.set(forward.x, forward.z);
        tx = this.playerPos.x + dirXZ.x * reach;
        tz = this.playerPos.z + dirXZ.y * reach;
      }
    }

    const activeHalf = getLevelBounds(this.currentFieldLevel).outerHalf;
    tx = Math.max(-activeHalf + 0.4, Math.min(activeHalf - 0.4, tx));
    tz = Math.max(-activeHalf + 0.4, Math.min(activeHalf - 0.4, tz));

    this.targetPoint.set(tx, 0.05, tz);
    this.hasValidTarget = Math.hypot(tx - this.playerPos.x, tz - this.playerPos.z) <= reach + 0.5;

    const r = this.getEffectiveRadius();
    this.reticleGroup.visible = this.hasValidTarget;
    this.reticleGroup.position.set(tx, 0.04, tz);
    this.reticleGroup.scale.set(r, 1, r);

    const bagFull = this.bagKg >= this.getBagCapacity() - 0.01;
    const colorHex = bagFull ? 0xf43f5e : this.frenzyActive > 0 ? 0x22d3ee : 0xfacc15;
    (this.reticleOuter.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (this.reticleInner.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (this.reticleWall.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (this.reticleInner.material as THREE.MeshBasicMaterial).opacity =
      0.14 + Math.sin(elapsed * 4.5) * 0.05;
  }

  private updateHarvesting(dt: number, elapsed: number) {
    const activeInput =
      (this.isDiggingInput || this.keys.has('KeyE') || this.touchHarvesting) &&
      this.isActivePlay();
    const cap = this.getBagCapacity();
    const spaceInBag = Math.max(0, cap - this.bagKg);
    const tool = TOOL_MAP[this.equippedTool];

    let harvestedNow = false;
    if (activeInput && this.hasValidTarget && spaceInBag > 0.001) {
      const rate = this.getEffectiveKgPerSec();
      const autoRatio = Math.min(
        0.75,
        (this.skills.log_compress || 0) * 0.1 + (this.skills.log_autolink || 0) * 0.45,
      );
      const maxRawKg = spaceInBag / Math.max(0.25, 1 - autoRatio);
      const budget = Math.min(rate * dt, maxRawKg);

      const { kgHarvested, changedByLevel } = this.field.harvestAt(
        this.currentFieldLevel,
        this.targetPoint.x,
        this.targetPoint.z,
        this.getEffectiveRadius(),
        budget,
      );

      if (kgHarvested > 0) {
        harvestedNow = true;
        this.slashFlash = 0.72;
        this.slashArc.rotation.y = elapsed * (tool.isMotorized ? 18 : 9);

        const autoKg = kgHarvested * autoRatio;
        const bagAdd = kgHarvested - autoKg;
        this.bagKg = Math.min(cap, this.bagKg + bagAdd);

        if (autoKg > 0) {
          const earned = autoKg * this.getEffectivePricePerKg();
          this.cash += earned;
          this.totalEarned += earned;
          this.totalKgSold += autoKg;
          this.grantXp(autoKg * 3.5);
        }

        for (const [lvl, indices] of changedByLevel.entries()) {
          const data = this.field.levels.get(lvl);
          const slot = this.renderedLevelMeshes.get(lvl);
          if (!data || !slot) continue;
          for (const idx of indices) {
            this.updateSingleCornCell(data, slot, idx);
          }
          slot.stalkMesh.instanceMatrix.needsUpdate = true;
          slot.leafMesh.instanceMatrix.needsUpdate = true;
          slot.cobMesh.instanceMatrix.needsUpdate = true;
        }

        this.clearedPctCache = this.field.getLevelClearedPercentage(this.currentFieldLevel);
        soundEngine.playHarvestTick(tool.isMotorized);
        this.spawnChaffParticles(this.targetPoint.x, this.targetPoint.z, tool.isMotorized ? 6 : 3);
        this.checkAndTriggerAutoFieldUnlock();
      }
    }

    this.isHarvestingNow = harvestedNow;
    this.slashFlash = Math.max(0, this.slashFlash - dt * 5.2);
    (this.slashArc.material as THREE.MeshBasicMaterial).opacity = this.slashFlash;

    if (this.toolRotor) {
      this.toolRotor.rotation.z += dt * (harvestedNow ? 36 : activeInput ? 22 : 3);
    }

    if (harvestedNow) {
      this.toolSwingPhase += dt * (tool.isMotorized ? 28 : 13);
      if (tool.isMotorized) {
        this.toolGroup.position.set(
          0.35 + Math.sin(this.toolSwingPhase) * 0.015,
          -0.27 + Math.cos(this.toolSwingPhase * 1.3) * 0.015,
          -0.52,
        );
        this.toolGroup.rotation.set(0, 0, Math.sin(this.toolSwingPhase) * 0.045);
      } else {
        this.toolGroup.position.set(0.32, -0.27, -0.52 + Math.sin(this.toolSwingPhase) * 0.09);
        this.toolGroup.rotation.set(-Math.sin(this.toolSwingPhase) * 0.45, 0.22, 0);
      }
    } else {
      this.toolGroup.position.lerp(
        new THREE.Vector3(0.35, -0.27 + Math.sin(elapsed * 2) * 0.008, -0.52),
        0.18,
      );
      this.toolGroup.rotation.x *= 0.82;
      this.toolGroup.rotation.z *= 0.82;
    }
  }

  private updateRelics(elapsed: number) {
    const hasSense = (this.skills.exp_sense || 0) >= 1;

    for (const r of this.relics) {
      if (r.collected) continue;
      const entry = this.relicMeshes.get(r.def.id);
      if (!entry) continue;

      entry.beacon.visible = hasSense;

      const localBio = this.field.getLocalBiomassAt(r.x, r.z);
      if (localBio <= 0.22) {
        if (!r.revealed) {
          r.revealed = true;
          this.onToast({
            title: `Uncovered ${r.def.name}!`,
            subtitle: 'Walk up to collect your field find.',
            tone: 'amber',
          });
        }
        entry.group.visible = true;
        entry.group.rotation.y = elapsed * 1.8;
        entry.group.position.y = 0.38 + Math.sin(elapsed * 3) * 0.09;

        const dist = Math.hypot(this.playerPos.x - r.x, this.playerPos.z - r.z);
        if (dist <= 2.2) {
          r.collected = true;
          this.foundRelicIds.add(r.def.id);
          entry.group.visible = false;
          entry.beacon.visible = false;

          const relicBonusMult = 1 + (this.skills.eco_relic_bonus || 0) * 0.35;
          const cashReward = Math.round(r.def.rewardCash * relicBonusMult);
          this.cash += cashReward;
          this.totalEarned += cashReward;
          this.grantXp(r.def.rewardXp);
          soundEngine.playRelic();

          this.onToast({
            title: `Collected: ${r.def.name}`,
            subtitle: `+$${cashReward} & +${r.def.rewardXp} XP • "${r.def.lore}"`,
            tone: 'emerald',
          });
          this.checkAndTriggerAutoFieldUnlock();
          this.saveGame();
          this.emitStats();
        }
      }
    }
  }

  private spawnChaffParticles(wx: number, wz: number, count: number) {
    const r = Math.min(1.5, this.getEffectiveRadius() * 0.7);
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.MAX_PARTICLES) {
        this.particles.shift();
      }
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * r;
      const roll = Math.random();
      this.particles.push({
        x: wx + Math.cos(ang) * rad,
        y: 0.3 + Math.random() * 0.95,
        z: wz + Math.sin(ang) * rad,
        vx: (Math.random() - 0.5) * 3.1,
        vy: 2.0 + Math.random() * 2.8,
        vz: (Math.random() - 0.5) * 3.1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.4,
        kind: roll > 0.5 ? 'kernel' : roll > 0.18 ? 'leaf' : 'dust',
      });
    }
  }

  private updateParticles(dt: number) {
    const color = new THREE.Color();
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 7.8 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.04, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }

    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      if (i < this.particles.length) {
        const p = this.particles[i];
        const s = (1 - p.life / p.maxLife) * (p.kind === 'leaf' ? 1.4 : 1.0);
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(p.life * 7, p.life * 5, p.life * 3);
        this.dummy.scale.set(s, p.kind === 'leaf' ? s * 0.45 : s, s);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
        color.setHex(
          p.kind === 'kernel' ? 0xfacc15 : p.kind === 'leaf' ? 0x65a30d : 0xfde68a,
        );
        this.particleMesh.setColorAt(i, color);
      } else {
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      }
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private emitStats() {
    const distToHopper = Math.hypot(
      this.playerPos.x - HOPPER_POS.x,
      this.playerPos.z - HOPPER_POS.z,
    );

    const pingRange = 7 + (this.skills.exp_ping || 0) * 6;
    let nearestRelic: number | null = null;
    for (const r of this.relics) {
      if (r.collected) continue;
      const d = Math.hypot(this.playerPos.x - r.x, this.playerPos.z - r.z);
      if (d <= pingRange && (nearestRelic === null || d < nearestRelic)) {
        nearestRelic = d;
      }
    }

    this.onStatsUpdate({
      cash: this.cash,
      totalEarned: this.totalEarned,
      totalKgSold: this.totalKgSold,
      bagKg: this.bagKg,
      bagCapacity: this.getBagCapacity(),
      lotClearedPct: this.clearedPctCache,
      currentFieldLevel: this.currentFieldLevel,
      totalFieldLevels: TOTAL_FIELD_LEVELS,
      renderedFieldLevels: getVisibleFieldLevels(this.currentFieldLevel),
      fieldUnlockCost: FIELD_UNLOCK_COST,
      pendingOuterUnlock: this.pendingOuterUnlock,
      level: this.level,
      xp: this.xp,
      xpToNext: xpNeededForLevel(this.level),
      skillPoints: this.skillPoints,
      equippedTool: this.equippedTool,
      unlockedTools: Array.from(this.unlockedTools),
      upgrades: { ...this.upgrades },
      hasRobot: this.hasRobot,
      robotUpgrades: { ...this.robotUpgrades },
      robotStateLabel: this.robot.getStateLabel(),
      robotCarryKg: this.robot.carryKg,
      robotTripCount: this.robot.tripsInCycle,
      robotShopDeliveries: this.robot.shopDeliveries,
      skills: { ...this.skills },
      foundRelicIds: Array.from(this.foundRelicIds),
      nearHopper: distToHopper <= HOPPER_INTERACT_RADIUS,
      nearRelicDistance: nearestRelic,
      lookingAtCrop: this.hasValidTarget,
      frenzyCooldown: this.frenzyCooldown,
      frenzyActive: this.frenzyActive,
      pointerLocked: this.pointerLocked,
      isPlaying: this.isActivePlay(),
      isTouchDevice: this.isTouchDevice,
      povMode: this.povMode,
      effectiveKgPerSec: this.getEffectiveKgPerSec(),
      effectiveRadius: this.getEffectiveRadius(),
      effectivePricePerKg: this.getEffectivePricePerKg(),
    });
  }
}
