import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import { publishRiftTelemetry } from './riftTelemetry';
import {
  CHARACTERS,
  CHARACTER_MAP,
  CROP_KIND_META,
  FIELD_UNLOCK_COST,
  getUpgradeCost,
  ROBOT_PURCHASE_COST,
  ROBOT_UPGRADE_MAP,
  SKILL_MAP,
  TOOL_MAP,
  TOTAL_FIELD_LEVELS,
  UPGRADE_MAP,
  YARD_UPGRADE_MAP,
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
import { DeliveryRobot, RobotState } from './DeliveryRobot';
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
  CharacterId,
  CropKind,
  GameStatsSnapshot,
  GrainContractSnapshot,
  PovMode,
  RelicInstance,
  RobotUpgradeId,
  TargetCropInfo,
  ToastItem,
  ToolId,
  UpgradeId,
  YardUpgradeId,
} from '../types/game';

export interface SaveState {
  version?: number;
  cash: number;
  totalEarned: number;
  totalKgSold: number;
  bagKg: number;
  currentFieldLevel: number;
  pendingOuterUnlock: boolean;
  allFieldsCleared?: boolean;
  level: number;
  xp: number;
  skillPoints: number;
  characterId?: CharacterId;
  equippedTool: ToolId;
  unlockedTools: ToolId[];
  upgrades: Record<UpgradeId, number>;
  yardUpgrades?: Record<YardUpgradeId, number>;
  hasRobot: boolean;
  robotUpgrades: Record<RobotUpgradeId, number>;
  robotFleet?: Record<RobotUpgradeId, number>[];
  robotShopDeliveries: number;
  robotState?: RobotState;
  robotCarryKg?: number;
  robotTripsInCycle?: number;
  robotCarriedInCycleKg?: number;
  skills: Record<string, number>;
  foundRelicIds: string[];
  revealedRelicIds?: string[];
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

function disposeObjectTree(root: THREE.Object3D) {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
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

export class CornfieldScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private animFrameId = 0;
  private clock = new THREE.Clock();
  private readonly isTouchDevice =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ||
      ('ontouchstart' in window && window.innerWidth < 1024));
  private readonly isLowPowerMobile =
    typeof window !== 'undefined' && (window.innerWidth < 768 || this.isTouchDevice);

  // World & Data
  private field: MultiLevelCornfield;
  private currentFieldLevel = 1;
  private pendingOuterUnlock = false;
  private allFieldsCleared = false;
  private relics: RelicInstance[] = [];
  private relicMeshes: Map<string, { group: THREE.Group; beacon: THREE.Mesh }> = new Map();
  private farmProps!: AnimatedFarmProps;
  private fenceGroup = new THREE.Group();
  private lotMesh!: THREE.Mesh;
  private outerPlaneMesh!: THREE.Mesh;
  private skyMesh!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private sunLight!: THREE.DirectionalLight;
  private sessionElapsed = 0;
  private bestRunSec: number | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private soilMap!: THREE.CanvasTexture;
  private soilBump!: THREE.CanvasTexture;
  private meadowMap!: THREE.CanvasTexture;
  private pollenTexture!: THREE.CanvasTexture;
  private cornTextures: THREE.Texture[] = [];

  // Shared Corn Geometries & Materials + Strictly-3-Level Render Window
  private stalkGeo!: THREE.BufferGeometry;
  private stalkMat!: THREE.MeshLambertMaterial;
  private leafGeo!: THREE.BufferGeometry;
  private leafMat!: THREE.MeshLambertMaterial;
  private cobGeo!: THREE.BufferGeometry;
  private cobMat!: THREE.MeshLambertMaterial;
  private renderedLevelMeshes: Map<number, RenderedLevelSlot> = new Map();

  private windUniforms: CornWindUniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3() },
  };
  private dummy = new THREE.Object3D();

  // Pre-allocated scratch objects to eliminate per-frame GC allocations
  private readonly _fwd = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _move = new THREE.Vector3();
  private readonly _desiredPos = new THREE.Vector3();
  private readonly _desiredLook = new THREE.Vector3();
  private readonly _rayHit = new THREE.Vector3();
  private readonly _centerNdc = new THREE.Vector2(0, 0);
  private readonly _dirXZ = new THREE.Vector2();
  private readonly _toolRestPos = new THREE.Vector3();
  private readonly _particleColor = new THREE.Color();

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
  private modalOpen = false;
  private contextLost = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchHarvesting = false;
  private isDiggingInput = false;
  private dragOrbitActive = false;
  private autoHarvest = false;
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
  private particlesWasActive = false;
  private particleMesh!: THREE.InstancedMesh;
  private readonly MAX_PARTICLES = 240;

  // Game Economy & Progression
  private cash = 0;
  private totalEarned = 0;
  private totalKgSold = 0;
  private bagKg = 0;
  private bagValueBonusKg = 0;
  private level = 1;
  private xp = 0;
  private skillPoints = 0;
  private characterId: CharacterId = 'classic_farmer';
  private equippedTool: ToolId = 'husker';
  private unlockedTools: Set<ToolId> = new Set(['husker']);
  private upgrades: Record<UpgradeId, number> = {
    bag: 0,
    motor: 0,
    nozzle: 0,
    contract: 0,
    boots: 0,
  };
  private yardUpgrades: Record<YardUpgradeId, number> = {
    grainDryer: 0,
    turboAuger: 0,
    coopTruck: 0,
  };
  private hasRobot = false;
  private robotUpgrades: Record<RobotUpgradeId, number> = {
    robotSpeed: 0,
    robotCapacity: 0,
    robotReturn: 0,
  };
  private robotFleet: Record<RobotUpgradeId, number>[] = [];
  private extraRobots: DeliveryRobot[] = [];
  private skills: Record<string, number> = {};
  private foundRelicIds: Set<string> = new Set();

  // Timers & Addictive Loops
  private frenzyActive = 0;
  private frenzyCooldown = 0;
  private feverMult = 1.0;
  private feverTimer = 0;
  private currentTargetCrop: TargetCropInfo | null = null;
  private activeContract: (GrainContractSnapshot & { kind: 'cut' | 'kg' | 'sell' }) | null = null;
  private contractCooldown = 3.0;
  private contractCounter = 0;
  private baronAccumulator = 0;
  private saveTimer = 0;
  private uiSyncTimer = 0;
  private relicCheckTimer = 0;
  private pollenTimer = 0;
  private mobileFrameAccum = 0;
  private clearedPctCache = 0;
  private lastEmittedActive = false;
  private povToastShown = false;
  private lastQuotaToastAt = 0;
  private resizeObserver: ResizeObserver | null = null;

  // Bound robot callbacks (zero per-frame closure allocations)
  private readonly robotOnPickup = (requestedKg: number) => {
    const take = Math.min(this.bagKg, requestedKg);
    this.bagKg = Math.max(0, this.bagKg - take);
    return take;
  };
  private readonly robotOnDeliver = (deliveredKg: number) => {
    const earned = deliveredKg * this.getEffectivePricePerKg() * this.feverMult;
    this.cash += earned;
    this.totalEarned += earned;
    this.totalKgSold += deliveredKg;
    this.advanceContract('sell', deliveredKg);
    this.grantXp(deliveredKg * 3.5);
    soundEngine.playSell();
    this.checkAndTriggerAutoFieldUnlock();
  };
  private readonly robotOnShopReturn = () => {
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
  };

  // Callbacks to React UI
  private onStatsUpdate: (stats: GameStatsSnapshot) => void;
  private onToast: (toast: Omit<ToastItem, 'id'>) => void;
  private onOpenModal: (modal: 'shop' | 'journal' | null) => void;
  private onToggleMute?: () => void;
  private onContextLostChange?: (lost: boolean) => void;

  constructor(
    container: HTMLElement,
    callbacks: {
      onStatsUpdate: (stats: GameStatsSnapshot) => void;
      onToast: (toast: Omit<ToastItem, 'id'>) => void;
      onOpenModal: (modal: 'shop' | 'journal' | null) => void;
      onToggleMute?: () => void;
      onContextLostChange?: (lost: boolean) => void;
    },
  ) {
    this.container = container;
    this.onStatsUpdate = callbacks.onStatsUpdate;
    this.onToast = callbacks.onToast;
    this.onOpenModal = callbacks.onOpenModal;
    this.onToggleMute = callbacks.onToggleMute;
    this.onContextLostChange = callbacks.onContextLostChange;

    const saved = this.loadSave();
    let revealedIds: string[] = [];
    if (saved) {
      this.cash = saved.cash;
      this.totalEarned = saved.totalEarned;
      this.totalKgSold = saved.totalKgSold;
      this.bagKg = saved.bagKg;
      this.currentFieldLevel = saved.currentFieldLevel;
      this.pendingOuterUnlock = saved.pendingOuterUnlock;
      this.allFieldsCleared = Boolean(saved.allFieldsCleared);
      this.level = saved.level;
      this.xp = saved.xp;
      this.skillPoints = saved.skillPoints;
      this.equippedTool = saved.equippedTool;
      this.unlockedTools = new Set(saved.unlockedTools);
      this.upgrades = saved.upgrades;
      if (saved.characterId) this.characterId = saved.characterId;
      if (saved.yardUpgrades) this.yardUpgrades = saved.yardUpgrades;
      this.hasRobot = saved.hasRobot;
      this.robotUpgrades = saved.robotUpgrades;
      this.robotFleet =
        saved.robotFleet && saved.robotFleet.length > 0
          ? saved.robotFleet
          : saved.hasRobot
            ? [{ ...saved.robotUpgrades }]
            : [];
      if (this.robotFleet.length > 0) {
        this.hasRobot = true;
        this.robotUpgrades = { ...this.robotFleet[0] };
      }
      this.robot.restoreState(
        saved.robotState || 'idle',
        saved.robotCarryKg || 0,
        saved.robotTripsInCycle || 0,
        saved.robotShopDeliveries || 0,
        saved.robotCarriedInCycleKg || 0,
      );
      this.skills = saved.skills;
      this.foundRelicIds = new Set(saved.foundRelicIds);
      revealedIds = saved.revealedRelicIds || [];
      this.field = new MultiLevelCornfield(saved.levelBiomass);
    } else {
      this.field = new MultiLevelCornfield();
    }

    this.relics = generateRelics(Array.from(this.foundRelicIds), revealedIds, this.field);
    this.clearedPctCache = this.field.getLevelClearedPercentage(this.currentFieldLevel);

    const viewW = container.clientWidth || window.innerWidth || 360;
    const viewH = container.clientHeight || window.innerHeight || 640;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isLowPowerMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.isLowPowerMobile ? 1.15 : 1.5),
    );
    this.renderer.setSize(viewW, viewH);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xedd19b, 0.005);

    this.camera = new THREE.PerspectiveCamera(68, viewW / viewH, 0.1, 400);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.buildSkyAndLights();
    this.buildGroundAndFence();
    this.farmProps = buildFarmsteadAndLandscape(this.scene);
    this.initCornAssets();
    this.syncRenderedFieldLevels();
    this.rebuildFenceAndGroundBounds();
    this.buildAmbientPollen();
    this.buildRelicMeshes();
    this.buildReticleAndParticles();

    this.characterRig = new CharacterRig(this.characterId);
    this.characterRig.root.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.characterRig.setTool(this.equippedTool);
    this.scene.add(this.characterRig.root);
    this.scene.add(this.robot.root);
    this.syncExtraRobots();
    this.farmProps.updateYardTier(
      this.yardUpgrades.grainDryer,
      this.yardUpgrades.turboAuger,
      this.yardUpgrades.coopTruck,
    );
    this.rollNewContract();

    this.rebuildHeldToolMesh();
    this.syncPovVisibility();

    this.bindEvents();
    this.emitStats();
    this.animate();
  }

  private sanitizeFinite(val: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
    if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
    return Math.max(min, Math.min(max, val));
  }

  private loadSave(): SaveState | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

      const equippedCandidate = parsed.equippedTool;
      const equippedTool: ToolId =
        typeof equippedCandidate === 'string' &&
        Object.prototype.hasOwnProperty.call(TOOL_MAP, equippedCandidate)
          ? (equippedCandidate as ToolId)
          : 'husker';

      const unlockedRaw = Array.isArray(parsed.unlockedTools) ? parsed.unlockedTools : [];
      const unlockedSet = new Set<ToolId>(['husker']);
      for (const item of unlockedRaw) {
        if (typeof item === 'string' && Object.prototype.hasOwnProperty.call(TOOL_MAP, item)) {
          unlockedSet.add(item as ToolId);
        }
      }
      unlockedSet.add(equippedTool);

      const upgrades: Record<UpgradeId, number> = {
        bag: 0,
        motor: 0,
        nozzle: 0,
        contract: 0,
        boots: 0,
      };
      if (parsed.upgrades && typeof parsed.upgrades === 'object') {
        const rawUpg = parsed.upgrades as Record<string, unknown>;
        for (const id of Object.keys(upgrades) as UpgradeId[]) {
          const def = UPGRADE_MAP[id];
          upgrades[id] = Math.floor(this.sanitizeFinite(rawUpg[id], 0, 0, def.maxLevel));
        }
      }

      const robotUpgrades: Record<RobotUpgradeId, number> = {
        robotSpeed: 0,
        robotCapacity: 0,
        robotReturn: 0,
      };
      if (parsed.robotUpgrades && typeof parsed.robotUpgrades === 'object') {
        const rawRUpg = parsed.robotUpgrades as Record<string, unknown>;
        for (const id of Object.keys(robotUpgrades) as RobotUpgradeId[]) {
          const def = ROBOT_UPGRADE_MAP[id];
          robotUpgrades[id] = Math.floor(this.sanitizeFinite(rawRUpg[id], 0, 0, def.maxLevel));
        }
      }

      const robotFleet: Record<RobotUpgradeId, number>[] = [];
      if (Array.isArray(parsed.robotFleet)) {
        for (const item of parsed.robotFleet) {
          if (!item || typeof item !== 'object') continue;
          const rawItem = item as Record<string, unknown>;
          const u: Record<RobotUpgradeId, number> = {
            robotSpeed: 0,
            robotCapacity: 0,
            robotReturn: 0,
          };
          for (const id of Object.keys(u) as RobotUpgradeId[]) {
            const def = ROBOT_UPGRADE_MAP[id];
            u[id] = Math.floor(this.sanitizeFinite(rawItem[id], 0, 0, def.maxLevel));
          }
          robotFleet.push(u);
        }
      }
      const skills: Record<string, number> = {};
      if (parsed.skills && typeof parsed.skills === 'object') {
        const rawSkills = parsed.skills as Record<string, unknown>;
        for (const id of Object.keys(SKILL_MAP)) {
          if (Object.prototype.hasOwnProperty.call(rawSkills, id)) {
            const rank = Math.floor(this.sanitizeFinite(rawSkills[id], 0, 0, SKILL_MAP[id].maxRank));
            if (rank > 0) skills[id] = rank;
          }
        }
      }

      const foundRelicIds = Array.isArray(parsed.foundRelicIds)
        ? parsed.foundRelicIds.filter((v): v is string => typeof v === 'string')
        : [];
      const revealedRelicIds = Array.isArray(parsed.revealedRelicIds)
        ? parsed.revealedRelicIds.filter((v): v is string => typeof v === 'string')
        : [];

      const rawRobotState = parsed.robotState;
      const robotState: RobotState =
        rawRobotState === 'idle' ||
        rawRobotState === 'to_player' ||
        rawRobotState === 'to_hopper' ||
        rawRobotState === 'returning_shop'
          ? rawRobotState
          : 'idle';

      const levelBiomass: Record<number, number[]> = {};
      if (parsed.levelBiomass && typeof parsed.levelBiomass === 'object') {
        const rawBio = parsed.levelBiomass as Record<string, unknown>;
        for (let lvl = 1; lvl <= TOTAL_FIELD_LEVELS; lvl++) {
          const arr = rawBio[String(lvl)];
          if (Array.isArray(arr)) {
            levelBiomass[lvl] = arr.map((v) =>
              typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 1,
            );
          }
        }
      }

      const yardUpgrades: Record<YardUpgradeId, number> = {
        grainDryer: 0,
        turboAuger: 0,
        coopTruck: 0,
      };
      if (parsed.yardUpgrades && typeof parsed.yardUpgrades === 'object') {
        const rawY = parsed.yardUpgrades as Record<string, unknown>;
        for (const id of Object.keys(yardUpgrades) as YardUpgradeId[]) {
          yardUpgrades[id] = Math.floor(
            this.sanitizeFinite(rawY[id], 0, 0, YARD_UPGRADE_MAP[id].maxLevel),
          );
        }
      }

      const characterId: CharacterId =
        typeof parsed.characterId === 'string' &&
        Object.prototype.hasOwnProperty.call(CHARACTER_MAP, parsed.characterId)
          ? (parsed.characterId as CharacterId)
          : 'classic_farmer';

      return {
        version: 1,
        cash: this.sanitizeFinite(parsed.cash, 0, 0, 1e12),
        totalEarned: this.sanitizeFinite(parsed.totalEarned, 0, 0, 1e12),
        totalKgSold: this.sanitizeFinite(parsed.totalKgSold, 0, 0, 1e12),
        bagKg: this.sanitizeFinite(parsed.bagKg, 0, 0, 1e9),
        currentFieldLevel: Math.floor(
          this.sanitizeFinite(parsed.currentFieldLevel, 1, 1, TOTAL_FIELD_LEVELS),
        ),
        pendingOuterUnlock: Boolean(parsed.pendingOuterUnlock),
        allFieldsCleared: Boolean(parsed.allFieldsCleared),
        level: Math.floor(this.sanitizeFinite(parsed.level, 1, 1, 200)),
        xp: this.sanitizeFinite(parsed.xp, 0, 0, 1e9),
        skillPoints: Math.floor(this.sanitizeFinite(parsed.skillPoints, 0, 0, 1000)),
        characterId,
        equippedTool,
        unlockedTools: Array.from(unlockedSet),
        upgrades,
        yardUpgrades,
        hasRobot: Boolean(parsed.hasRobot) || robotFleet.length > 0,
        robotUpgrades: robotFleet[0] ?? robotUpgrades,
        robotFleet,
        robotShopDeliveries: Math.floor(this.sanitizeFinite(parsed.robotShopDeliveries, 0, 0, 1e6)),
        robotState,
        robotCarryKg: this.sanitizeFinite(parsed.robotCarryKg, 0, 0, 1e6),
        robotTripsInCycle: Math.floor(this.sanitizeFinite(parsed.robotTripsInCycle, 0, 0, 2)),
        robotCarriedInCycleKg: this.sanitizeFinite(parsed.robotCarriedInCycleKg, 0, 0, 1e6),
        skills,
        foundRelicIds,
        revealedRelicIds,
        levelBiomass,
      };
    } catch {
      return null;
    }
  }

  public saveGame() {
    try {
      const levelBiomass: Record<number, number[]> = {};
      for (const [lvl, data] of this.field.levels.entries()) {
        const rounded = new Array<number>(data.biomass.length);
        for (let i = 0; i < data.biomass.length; i++) {
          rounded[i] = Math.round(data.biomass[i] * 1000) / 1000;
        }
        levelBiomass[lvl] = rounded;
      }
      const revealedRelicIds = this.relics
        .filter((r) => r.revealed && !r.collected)
        .map((r) => r.def.id);

      const state: SaveState = {
        version: 1,
        cash: Math.round(this.cash * 100) / 100,
        totalEarned: Math.round(this.totalEarned * 100) / 100,
        totalKgSold: Math.round(this.totalKgSold * 1000) / 1000,
        bagKg: Math.round(this.bagKg * 1000) / 1000,
        currentFieldLevel: this.currentFieldLevel,
        pendingOuterUnlock: this.pendingOuterUnlock,
        allFieldsCleared: this.allFieldsCleared,
        level: this.level,
        xp: Math.round(this.xp * 100) / 100,
        skillPoints: this.skillPoints,
        characterId: this.characterId,
        equippedTool: this.equippedTool,
        unlockedTools: Array.from(this.unlockedTools),
        upgrades: { ...this.upgrades },
        yardUpgrades: { ...this.yardUpgrades },
        hasRobot: this.hasRobot,
        robotUpgrades: { ...this.robotUpgrades },
        robotFleet: this.robotFleet.map((u) => ({ ...u })),
        robotShopDeliveries: this.robot.shopDeliveries,
        robotState: this.robot.state,
        robotCarryKg: Math.round(this.robot.carryKg * 1000) / 1000,
        robotTripsInCycle: this.robot.tripsInCycle,
        robotCarriedInCycleKg: Math.round(this.robot.getCarriedInCycleKg() * 1000) / 1000,
        skills: { ...this.skills },
        foundRelicIds: Array.from(this.foundRelicIds),
        revealedRelicIds,
        levelBiomass,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      const now = performance.now();
      if (now - this.lastQuotaToastAt > 30000) {
        this.lastQuotaToastAt = now;
        this.onToast({
          title: 'Auto-Save Skipped',
          subtitle: 'Browser storage is unavailable or full.',
          tone: 'rose',
        });
      }
    }
  }

  public resetSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore restricted storage contexts
    }
    this.cash = 0;
    this.totalEarned = 0;
    this.totalKgSold = 0;
    this.bagKg = 0;
    this.bagValueBonusKg = 0;
    this.currentFieldLevel = 1;
    this.pendingOuterUnlock = false;
    this.allFieldsCleared = false;
    this.level = 1;
    this.xp = 0;
    this.skillPoints = 0;
    this.equippedTool = 'husker';
    this.unlockedTools = new Set(['husker']);
    this.upgrades = { bag: 0, motor: 0, nozzle: 0, contract: 0, boots: 0 };
    this.yardUpgrades = { grainDryer: 0, turboAuger: 0, coopTruck: 0 };
    this.farmProps?.updateYardTier(0, 0, 0);
    this.feverMult = 1.0;
    this.feverTimer = 0;
    this.rollNewContract();
    this.hasRobot = false;
    this.robotUpgrades = { robotSpeed: 0, robotCapacity: 0, robotReturn: 0 };
    this.robotFleet = [];
    this.syncExtraRobots();
    this.robot.reset();
    this.skills = {};
    this.foundRelicIds = new Set();
    this.frenzyActive = 0;
    this.frenzyCooldown = 0;
    this.baronAccumulator = 0;
    this.verticalVel = 0;
    this.grounded = true;
    this.keys.clear();
    this.isDiggingInput = false;
    this.touchHarvesting = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.particles.length = 0;
    this.particlesWasActive = true;
    this.field = new MultiLevelCornfield();
    this.relics = generateRelics([], [], this.field);
    this.clearedPctCache = 0;

    this.playerPos.set(HOPPER_POS.x + 3.2, 1.65, HOPPER_POS.z + 3.2);
    this.camPosSmooth.set(HOPPER_POS.x + 5.8, 3.6, HOPPER_POS.z + 5.8);
    this.camLookSmooth.set(HOPPER_POS.x + 3.2, 1.3, HOPPER_POS.z + 3.2);
    this.yaw = -Math.PI * 0.75;
    this.pitch = -0.1;

    for (const { group, beacon } of this.relicMeshes.values()) {
      this.scene.remove(group);
      this.scene.remove(beacon);
      disposeObjectTree(group);
      disposeObjectTree(beacon);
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
        uCycle: { value: 0 },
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
        uniform float uCycle;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 hCol = mix(horizonColor, vec3(0.99, 0.65, 0.36), uCycle);
          vec3 mCol = mix(midColor, vec3(0.94, 0.58, 0.44), uCycle * 0.72);
          vec3 tCol = mix(topColor, vec3(0.24, 0.28, 0.58), uCycle * 0.75);
          vec3 col = mix(hCol, mCol, smoothstep(0.0, 0.28, h));
          col = mix(col, tCol, smoothstep(0.25, 0.85, h));
          float sunAmt = max(dot(normalize(vDir), sunDir), 0.0);
          col += mix(vec3(1.0, 0.85, 0.54), vec3(1.0, 0.62, 0.32), uCycle) * pow(sunAmt, 7.0) * (0.55 + 0.16 * uCycle);
          col += vec3(1.0, 0.96, 0.84) * smoothstep(0.9965, 0.9994, sunAmt) * 1.45;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMat = skyMat;
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x43301c, 1.32);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe6b3, 2.45);
    sun.position.copy(sunDir).multiplyScalar(62);
    sun.castShadow = true;
    const shadowSize = this.isLowPowerMobile ? 512 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 160;
    const d = this.isLowPowerMobile ? 24 : 32;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;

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
    this.envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;
    envSky.geometry.dispose();
    (envSky.material as THREE.Material).dispose();
    pmrem.dispose();
  }

  private buildGroundAndFence() {
    const { map, bumpMap } = createSoilTextures();
    const maxAniso = Math.min(
      this.isLowPowerMobile ? 2 : 4,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    map.anisotropy = maxAniso;
    bumpMap.anisotropy = maxAniso;
    this.soilMap = map;
    this.soilBump = bumpMap;
    this.meadowMap = createMeadowTexture();
    this.meadowMap.anisotropy = maxAniso;

    const lotGeo = new THREE.PlaneGeometry(1, 1);
    lotGeo.rotateX(-Math.PI / 2);
    const lotMat = new THREE.MeshLambertMaterial({
      map: this.soilMap,
      bumpMap: this.soilBump,
      bumpScale: 0.22,
    });
    this.lotMesh = new THREE.Mesh(lotGeo, lotMat);
    this.lotMesh.receiveShadow = true;
    this.scene.add(this.lotMesh);

    this.outerPlaneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(800, 800),
      new THREE.MeshLambertMaterial({ map: this.meadowMap }),
    );
    this.outerPlaneMesh.rotation.x = -Math.PI / 2;
    this.outerPlaneMesh.position.y = -0.04;
    this.outerPlaneMesh.receiveShadow = true;
    this.scene.add(this.outerPlaneMesh);

    this.scene.add(this.fenceGroup);
  }

  private rebuildFenceAndGroundBounds() {
    const nextVisibleLvl = Math.min(TOTAL_FIELD_LEVELS, this.currentFieldLevel + 1);
    const soilSize = getLevelBounds(nextVisibleLvl).outerHalf * 2;
    this.lotMesh.scale.set(soilSize, 1, soilSize);
    this.soilMap.repeat.set(soilSize / 6, soilSize / 6);
    this.soilBump.repeat.set(soilSize / 6, soilSize / 6);

    disposeObjectTree(this.fenceGroup);
    while (this.fenceGroup.children.length > 0) {
      this.fenceGroup.remove(this.fenceGroup.children[0]);
    }

    const half = getLevelBounds(this.currentFieldLevel).outerHalf;
    const fullLen = half * 2 + 1;
    const postMat = new THREE.MeshLambertMaterial({ color: 0x5c3e28 });
    const railMat = new THREE.MeshLambertMaterial({ color: 0x765238 });
    const capMat = new THREE.MeshLambertMaterial({ color: 0x3f2a1a });
    const postGeo = new THREE.BoxGeometry(0.2, 1.38, 0.2);
    const capGeo = new THREE.BoxGeometry(0.25, 0.08, 0.25);

    const step = 4;
    const coords: [number, number][] = [];
    for (let p = -half; p <= half; p += step) {
      coords.push([p, -half - 0.5], [p, half + 0.5], [-half - 0.5, p], [half + 0.5, p]);
    }

    const postMesh = new THREE.InstancedMesh(postGeo, postMat, coords.length);
    postMesh.castShadow = !this.isLowPowerMobile;
    postMesh.receiveShadow = true;
    postMesh.frustumCulled = false;

    const capMesh = new THREE.InstancedMesh(capGeo, capMat, coords.length);
    capMesh.frustumCulled = false;

    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(1, 1, 1);
    for (let i = 0; i < coords.length; i++) {
      const [fx, fz] = coords[i];
      this.dummy.position.set(fx, 0.66, fz);
      this.dummy.updateMatrix();
      postMesh.setMatrixAt(i, this.dummy.matrix);

      this.dummy.position.set(fx, 1.36, fz);
      this.dummy.updateMatrix();
      capMesh.setMatrixAt(i, this.dummy.matrix);
    }
    postMesh.instanceMatrix.needsUpdate = true;
    capMesh.instanceMatrix.needsUpdate = true;
    this.fenceGroup.add(postMesh, capMesh);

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
    const maxAniso = Math.min(
      this.isLowPowerMobile ? 2 : 4,
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    this.stalkGeo = buildCornStalkGeometry();
    const stalkTex = createCornStalkTexture();
    stalkTex.anisotropy = maxAniso;
    this.stalkMat = new THREE.MeshLambertMaterial({ map: stalkTex });
    injectCornWindShader(this.stalkMat, this.windUniforms);

    this.leafGeo = buildCornLeafCanopyGeometry();
    const leafTex = createCornLeafTexture();
    leafTex.anisotropy = maxAniso;
    this.leafMat = new THREE.MeshLambertMaterial({
      map: leafTex,
      vertexColors: true,
      side: THREE.DoubleSide,
      emissive: 0x2c4208,
      emissiveIntensity: 0.18,
    });
    injectCornWindShader(this.leafMat, this.windUniforms);

    this.cobGeo = buildCornCobsAndTasselGeometry();
    const cobTex = createCornCobTexture();
    cobTex.anisotropy = maxAniso;
    this.cobMat = new THREE.MeshLambertMaterial({
      map: cobTex,
      emissive: 0x713f12,
      emissiveIntensity: 0.2,
    });
    injectCornWindShader(this.cobMat, this.windUniforms);
    this.cornTextures = [stalkTex, leafTex, cobTex];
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
      stalkMesh.castShadow = false;
      stalkMesh.receiveShadow = true;
      stalkMesh.frustumCulled = false;

      const leafMesh = new THREE.InstancedMesh(this.leafGeo, this.leafMat, data.count);
      leafMesh.castShadow = false;
      leafMesh.receiveShadow = true;
      leafMesh.frustumCulled = false;

      const cobMesh = new THREE.InstancedMesh(this.cobGeo, this.cobMat, data.count);
      cobMesh.frustumCulled = false;

      const color = new THREE.Color();
      for (let i = 0; i < data.count; i++) {
        const kind = data.cropKind[i] as CropKind;
        if (kind === 1) {
          color.setHex(0xfacc15);
          stalkMesh.setColorAt(i, color);
          color.setHex(0xfef08a);
          leafMesh.setColorAt(i, color);
        } else if (kind === 2) {
          color.setHex(0xfb7185);
          stalkMesh.setColorAt(i, color);
          color.setHex(0xfda4af);
          leafMesh.setColorAt(i, color);
        } else {
          const h = ((i * 37 + lvl * 13) % 100) / 100;
          color.setHSL(0.22 + h * 0.04, 0.58, 0.46 + h * 0.14);
          stalkMesh.setColorAt(i, color);
          color.setHSL(0.23 + h * 0.05, 0.65, 0.48 + h * 0.16);
          leafMesh.setColorAt(i, color);
        }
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
    this.dummy.scale.set(1.18 + ratio * 0.28, height, 1.18 + ratio * 0.28);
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
    const count = this.isLowPowerMobile ? 80 : 140;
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
    this.pollenTexture = createGlowSpriteTexture();
    const mat = new THREE.PointsMaterial({
      map: this.pollenTexture,
      size: 0.18,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.pollenPoints = new THREE.Points(geo, mat);
    this.pollenPoints.frustumCulled = false;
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
          depthWrite: false,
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
        depthWrite: false,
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
        depthWrite: false,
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
        depthWrite: false,
      }),
    );
    this.slashArc.position.y = 0.45;

    this.reticleGroup.add(this.reticleInner, this.reticleOuter, this.reticleWall, this.slashArc);
    this.reticleGroup.visible = false;
    this.scene.add(this.reticleGroup);

    const pGeo = new THREE.BoxGeometry(0.08, 0.055, 0.08);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  private rebuildHeldToolMesh() {
    this.camera.remove(this.toolGroup);
    disposeObjectTree(this.toolGroup);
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
    const augerMult = 1 + (this.yardUpgrades.turboAuger || 0) * 0.18;
    return base * skillMult * augerMult;
  }

  public setCharacter(id: CharacterId) {
    const def = CHARACTER_MAP[id];
    if (!def) return;
    this.characterId = id;
    this.characterRig.setCharacter(id);
    soundEngine.playUpgrade();
    this.onToast({
      title: `Switched Character: ${def.name}`,
      subtitle: def.tagline,
      tone: 'amber',
    });
    this.saveGame();
    this.emitStats();
  }

  public cycleCharacter() {
    const idx = CHARACTERS.findIndex((c) => c.id === this.characterId);
    const next = CHARACTERS[(idx + 1) % CHARACTERS.length];
    this.setCharacter(next.id);
  }

  public buyYardUpgrade(id: YardUpgradeId) {
    const def = YARD_UPGRADE_MAP[id];
    if (!def) return;
    const cur = this.yardUpgrades[id] || 0;
    const cost = getUpgradeCost(def, cur);
    if (cur >= def.maxLevel || this.cash < cost) return;
    this.cash -= cost;
    this.yardUpgrades[id] = cur + 1;
    this.farmProps.updateYardTier(
      this.yardUpgrades.grainDryer,
      this.yardUpgrades.turboAuger,
      this.yardUpgrades.coopTruck,
    );
    soundEngine.playRelic();
    this.onToast({
      title: `${def.name} Lv ${cur + 1}!`,
      subtitle: 'Farmstead Silo Yard upgraded!',
      tone: 'emerald',
    });
    this.saveGame();
    this.emitStats();
  }

  // --- Automatic Field Unlock ($250, exact pop-up) ---

  private checkAndTriggerAutoFieldUnlock() {
    if (this.currentFieldLevel >= TOTAL_FIELD_LEVELS) {
      if (!this.allFieldsCleared) {
        const completed = this.field.forceClearTinyRemainderIfComplete(this.currentFieldLevel);
        if (completed) {
          const data = this.field.levels.get(this.currentFieldLevel);
          const slot = this.renderedLevelMeshes.get(this.currentFieldLevel);
          if (data && slot) this.updateAllCellsForLevel(data, slot);
          this.clearedPctCache = 100;
          this.allFieldsCleared = true;
          const runSec = Math.round(this.sessionElapsed);
          if (this.bestRunSec === null || runSec < this.bestRunSec) this.bestRunSec = runSec;
          soundEngine.playRelic();
          this.onToast({
            title: 'All 20 Cornfields Cleared!',
            subtitle: 'Every last grain harvested across the entire farm!',
            tone: 'emerald',
          });
          this.syncRiftTelemetry();
          this.saveGame();
          this.emitStats();
        }
      }
      return;
    }

    if (!this.pendingOuterUnlock) {
      const completed = this.field.forceClearTinyRemainderIfComplete(this.currentFieldLevel);
      if (!completed) return;
      const data = this.field.levels.get(this.currentFieldLevel);
      const slot = this.renderedLevelMeshes.get(this.currentFieldLevel);
      if (data && slot) this.updateAllCellsForLevel(data, slot);
      this.clearedPctCache = 100;
      this.pendingOuterUnlock = true;
      this.saveGame();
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
      this.syncRiftTelemetry();
      this.saveGame();
      this.emitStats();
      return;
    }

    // Prevent softlock if player cleared level, spent cash below $250, and has zero harvestable grain/income left
    if (
      this.pendingOuterUnlock &&
      this.cash < FIELD_UNLOCK_COST &&
      this.bagKg < 0.05 &&
      this.robot.carryKg < 0.05 &&
      (this.skills.eco_baron || 0) < 1 &&
      !this.field.hasRemainingBiomassUpTo(this.currentFieldLevel)
    ) {
      const hasAvailableRelic = this.relics.some((r) => {
        if (r.collected) return false;
        const { outerHalf } = getLevelBounds(this.currentFieldLevel);
        return Math.abs(r.x) <= outerHalf && Math.abs(r.z) <= outerHalf;
      });
      if (!hasAvailableRelic) {
        this.pendingOuterUnlock = false;
        this.currentFieldLevel += 1;
        this.syncRenderedFieldLevels();
        this.rebuildFenceAndGroundBounds();
        this.clearedPctCache = this.field.getLevelClearedPercentage(this.currentFieldLevel);
        soundEngine.playRelic();
        this.onToast({
          title: 'Co-op Grant: Outer Field Opened!',
          subtitle: 'Emergency grain subsidy waived the $250 boundary fee.',
          tone: 'emerald',
        });
        this.saveGame();
        this.emitStats();
      }
    }
  }

  // --- Actions exposed to UI ---

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.isDiggingInput = false;
      this.dragOrbitActive = false;
      this.autoHarvest = false;
      this.touchHarvesting = false;
    }
    this.emitStats();
  }

  public setPovMode(mode: PovMode) {
    this.povMode = mode;
    this.syncPovVisibility();
    const label =
      mode === 'first' ? '1st-Person POV' : mode === 'second' ? '2nd-Person POV' : '3rd-Person POV';
    if (!this.povToastShown || !this.isTouchDevice) {
      this.povToastShown = true;
      this.onToast({
        title: label,
        subtitle: this.isTouchDevice
          ? 'Tap the Eye icon anytime to cycle camera view.'
          : 'Press V or 1 / 2 / 3 anytime to switch camera view.',
        tone: 'cyan',
      });
    }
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
    return !this.modalOpen && !this.contextLost && (this.pointerLocked || this.touchPlayActive);
  }

  public requestPointerLock(preferTouch = false) {
    soundEngine.unlock();
    this.touchPlayActive = true;
    this.emitStats();
    if (
      preferTouch ||
      this.isTouchDevice ||
      typeof this.renderer.domElement.requestPointerLock !== 'function'
    ) {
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
    this.isDiggingInput = false;
    this.dragOrbitActive = false;
    this.autoHarvest = false;
    this.keys.clear();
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

  public buyUpgrade(id: UpgradeId, _cost?: number, _maxLevel?: number) {
    const def = UPGRADE_MAP[id];
    if (!def) return;
    const cur = this.upgrades[id] || 0;
    const cost = getUpgradeCost(def, cur);
    if (cur >= def.maxLevel || this.cash < cost) return;
    this.cash -= cost;
    this.upgrades[id] = cur + 1;
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  private isRobotUnitMaxed(u: Record<RobotUpgradeId, number>): boolean {
    for (const id of Object.keys(ROBOT_UPGRADE_MAP) as RobotUpgradeId[]) {
      if ((u[id] || 0) < ROBOT_UPGRADE_MAP[id].maxLevel) return false;
    }
    return true;
  }

  private syncExtraRobots() {
    const desiredExtra = Math.min(11, Math.max(0, this.robotFleet.length - 1));
    while (this.extraRobots.length < desiredExtra) {
      const bot = new DeliveryRobot();
      if (this.scene) this.scene.add(bot.root);
      this.extraRobots.push(bot);
    }
    while (this.extraRobots.length > desiredExtra) {
      const popped = this.extraRobots.pop();
      if (popped) {
        this.scene?.remove(popped.root);
        popped.dispose();
      }
    }
  }

  public buyRobot() {
    const count = this.robotFleet.length;
    if (count > 0 && !this.isRobotUnitMaxed(this.robotFleet[count - 1])) return;
    const cost = Math.round(ROBOT_PURCHASE_COST * Math.pow(2, count));
    if (this.cash < cost) return;
    this.cash -= cost;
    const fresh: Record<RobotUpgradeId, number> = {
      robotSpeed: 0,
      robotCapacity: 0,
      robotReturn: 0,
    };
    this.robotFleet.push(fresh);
    this.hasRobot = true;
    this.robotUpgrades = { ...this.robotFleet[0] };
    this.syncExtraRobots();
    soundEngine.playRelic();
    this.onToast({
      title: `Auto-Cart Bot #${this.robotFleet.length} Deployed!`,
      subtitle:
        count === 0
          ? 'Hauls ~half sack per trip to Checkpoint Harvester & returns to Shop.'
          : `Parallel fleet expanded! Upgrades for Bot #${this.robotFleet.length} scale ${Math.pow(2, count)}x.`,
      tone: 'cyan',
    });
    this.saveGame();
    this.emitStats();
  }

  public buyRobotUpgrade(
    id: RobotUpgradeId,
    _cost?: number,
    _maxLevel?: number,
    unitIndex = Math.max(0, this.robotFleet.length - 1),
  ) {
    if (this.robotFleet.length === 0) return;
    const idx = Math.max(0, Math.min(this.robotFleet.length - 1, unitIndex));
    const unit = this.robotFleet[idx];
    const def = ROBOT_UPGRADE_MAP[id];
    if (!def || !unit) return;
    const cur = unit[id] || 0;
    const cost = getUpgradeCost(def, cur, Math.pow(2, idx));
    if (cur >= def.maxLevel || this.cash < cost) return;
    this.cash -= cost;
    unit[id] = cur + 1;
    this.robotUpgrades = { ...this.robotFleet[0] };
    soundEngine.playUpgrade();
    this.saveGame();
    this.emitStats();
  }

  public buySkill(skillId: string, _maxRank?: number, _costPerRank?: number, _requires?: string) {
    const def = SKILL_MAP[skillId];
    if (!def) return;
    const cur = this.skills[skillId] || 0;
    if (cur >= def.maxRank || this.skillPoints < def.costPerRank) return;
    if (def.requires && (this.skills[def.requires] || 0) < 1) return;
    this.skillPoints -= def.costPerRank;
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
      const def = SKILL_MAP[id];
      const costPer = def ? def.costPerRank : 1;
      refunded += rank * costPer;
    }
    this.skills = {};
    this.frenzyActive = 0;
    this.frenzyCooldown = 0;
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
    this.boostFever(0.28);
    const price = this.getEffectivePricePerKg();
    const dryerBonus = (this.yardUpgrades.grainDryer || 0) * 8;
    const avgRareMult = kgSold > 0 ? 1 + this.bagValueBonusKg / kgSold : 1;
    const earned = kgSold * price * avgRareMult * this.feverMult + dryerBonus;

    this.bagKg = 0;
    this.bagValueBonusKg = 0;
    this.cash += earned;
    this.totalEarned += earned;
    this.totalKgSold += kgSold;
    this.advanceContract('sell', kgSold);
    this.grantXp(kgSold * 3.5);

    soundEngine.playSell();
    this.spawnTrailParticles(this.playerPos.x, 1.0, this.playerPos.z, HOPPER_POS.x, HOPPER_POS.z, 'kernel', 6);
    this.syncRiftTelemetry();
    this.onToast({
      title: `Sold ${kgSold.toFixed(2)} kg of Corn`,
      subtitle: `+$${earned.toFixed(2)} (x${this.feverMult.toFixed(2)} Fever)`,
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
    if (!Number.isFinite(rawXp) || rawXp <= 0) return;
    const mult = 1 + (this.skills.exp_xp || 0) * 0.25;
    this.xp += rawXp * mult;
    let leveledUp = false;
    let guard = 0;
    while (guard < 50 && this.xp >= xpNeededForLevel(this.level)) {
      this.xp -= xpNeededForLevel(this.level);
      this.level += 1;
      this.skillPoints += 1;
      leveledUp = true;
      guard++;
    }
    if (leveledUp) {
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
    soundEngine.unlock();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

    const code = e.code;

    if (code === 'KeyB') {
      this.exitPointerLock();
      this.onOpenModal('shop');
      return;
    }
    if (code === 'KeyJ') {
      this.exitPointerLock();
      this.onOpenModal('journal');
      return;
    }
    if (code === 'KeyM') {
      this.onToggleMute?.();
      return;
    }

    if (this.modalOpen) return;

    if (code === 'Escape' && this.touchPlayActive) {
      this.exitPointerLock();
      return;
    }
    if (code === 'KeyV') {
      this.cyclePovMode();
      return;
    }
    if (code === 'KeyC') {
      this.cycleCharacter();
      return;
    }
    if (code === 'Digit1') {
      this.setPovMode('first');
      return;
    }
    if (code === 'Digit2') {
      this.setPovMode('second');
      return;
    }
    if (code === 'Digit3') {
      this.setPovMode('third');
      return;
    }

    this.keys.add(code);

    if (!this.isActivePlay()) return;

    if (code === 'KeyF') {
      this.sellBagAtHopper();
    } else if (code === 'KeyQ') {
      this.triggerFrenzy();
    } else if (code === 'Space' && this.grounded) {
      this.verticalVel = 5.6;
      this.grounded = false;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.modalOpen) return;
    if (!this.pointerLocked && !this.dragOrbitActive) return;
    const sens = 0.0021;
    this.yaw -= e.movementX * sens;
    this.pitch = Math.max(-Math.PI * 0.42, Math.min(Math.PI * 0.4, this.pitch - e.movementY * sens));
  };

  private onWheel = (e: WheelEvent) => {
    if ((!this.pointerLocked && !this.touchPlayActive) || this.modalOpen) return;
    this.pitch = Math.max(
      -Math.PI * 0.42,
      Math.min(Math.PI * 0.4, this.pitch - Math.sign(e.deltaY) * 0.055),
    );
  };

  private onMouseDown = (e: MouseEvent) => {
    soundEngine.unlock();
    if (e.button !== 0 || this.modalOpen) return;
    if (this.pointerLocked) {
      this.isDiggingInput = true;
    } else if (
      this.touchPlayActive &&
      !this.isTouchDevice &&
      e.target === this.renderer.domElement
    ) {
      // Allow continuous cutting & camera drag-look even without pointer lock
      this.isDiggingInput = true;
      this.dragOrbitActive = true;
    }
  };

  private onDblClick = (e: MouseEvent) => {
    if (this.modalOpen || this.isTouchDevice || !this.isActivePlay()) return;
    if (!this.pointerLocked && e.target !== this.renderer.domElement) return;
    this.autoHarvest = !this.autoHarvest;
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.isDiggingInput = false;
      this.dragOrbitActive = false;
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

  private onPointerLockError = () => {
    if (!this.modalOpen) {
      this.touchPlayActive = true;
      this.emitStats();
    }
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.isDiggingInput = false;
    this.dragOrbitActive = false;
    this.autoHarvest = false;
    this.touchHarvesting = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.onWindowBlur();
      this.saveGame();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.onWindowBlur();
    this.onContextLostChange?.(true);
    this.emitStats();
  };

  private onContextRestored = () => {
    this.contextLost = false;
    this.characterRig.restoreTextures();
    this.onContextLostChange?.(false);
    this.onResize();
    this.emitStats();
  };

  private onResize = () => {
    if (!this.container) return;
    const w = this.container.clientWidth || window.innerWidth || 360;
    const h = this.container.clientHeight || window.innerHeight || 640;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.addEventListener('dblclick', this.onDblClick);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.onResize);
      this.resizeObserver.observe(this.container);
    }
  }

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('dblclick', this.onDblClick);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.saveGame();

    for (const slot of this.renderedLevelMeshes.values()) {
      slot.stalkMesh.dispose();
      slot.leafMesh.dispose();
      slot.cobMesh.dispose();
    }
    this.renderedLevelMeshes.clear();

    this.stalkGeo?.dispose();
    this.stalkMat?.dispose();
    this.leafGeo?.dispose();
    this.leafMat?.dispose();
    this.cobGeo?.dispose();
    this.cobMat?.dispose();
    this.cornTextures.forEach((t) => t.dispose());
    this.soilMap?.dispose();
    this.soilBump?.dispose();
    this.meadowMap?.dispose();
    this.pollenTexture?.dispose();
    this.envRT?.dispose();

    disposeObjectTree(this.fenceGroup);
    disposeObjectTree(this.reticleGroup);
    disposeObjectTree(this.toolGroup);
    if (this.lotMesh) disposeObjectTree(this.lotMesh);
    if (this.outerPlaneMesh) disposeObjectTree(this.outerPlaneMesh);
    if (this.skyMesh) disposeObjectTree(this.skyMesh);
    if (this.pollenPoints) disposeObjectTree(this.pollenPoints);
    if (this.particleMesh) {
      this.particleMesh.geometry.dispose();
      (this.particleMesh.material as THREE.Material).dispose();
      this.particleMesh.dispose();
    }
    for (const { group, beacon } of this.relicMeshes.values()) {
      disposeObjectTree(group);
      disposeObjectTree(beacon);
    }
    this.relicMeshes.clear();

    this.characterRig?.dispose();
    this.robot.dispose();
    for (const bot of this.extraRobots) bot.dispose();
    this.extraRobots.length = 0;
    this.farmProps?.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  // --- Main Simulation Loop ---

  private animate = () => {
    this.animFrameId = requestAnimationFrame(this.animate);
    if (this.contextLost) return;

    const rawDt = Math.min(0.05, this.clock.getDelta());
    // Cap 120Hz ProMotion mobile displays smoothly to ~60Hz to prevent thermal throttling
    if (this.isLowPowerMobile) {
      this.mobileFrameAccum += rawDt;
      if (this.mobileFrameAccum < 0.0155) return;
    }
    const dt = this.isLowPowerMobile ? Math.min(0.05, this.mobileFrameAccum) : rawDt;
    this.mobileFrameAccum = 0;

    const elapsed = this.clock.elapsedTime;
    const activePlay = this.isActivePlay();

    this.windUniforms.uTime.value = elapsed;
    this.windUniforms.uPlayerPos.value.copy(this.playerPos);

    if (activePlay) {
      this.updateTimers(dt);
      this.updateContracts(dt);
      this.updateRelics(dt, elapsed);
    }
    this.updateMovement(dt);
    this.updateCameraPov(dt);
    this.updateShadowFrustum();
    this.updateTargeting(elapsed);
    this.updateHarvesting(dt, elapsed);
    if (activePlay && this.hasRobot) {
      this.updateRobot(dt, elapsed);
    }
    this.characterRig.update(dt, elapsed, {
      isMoving: this.isMovingNow,
      isSprinting: this.isSprintingNow,
      isHarvesting: this.isHarvestingNow,
      isMotorized: TOOL_MAP[this.equippedTool].isMotorized,
      grounded: this.grounded,
      bagRatio: this.bagKg / Math.max(0.1, this.getBagCapacity()),
      pitch: this.pitch,
    });
    this.updateParticles(dt);
    this.updateAtmosphere(dt, elapsed);

    if (activePlay) {
      this.saveTimer += dt;
      if (this.saveTimer > 5) {
        this.saveTimer = 0;
        this.saveGame();
      }
    }

    this.uiSyncTimer += dt;
    if (activePlay !== this.lastEmittedActive || (activePlay && this.uiSyncTimer > 0.15)) {
      this.uiSyncTimer = 0;
      this.lastEmittedActive = activePlay;
      this.emitStats();
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updateShadowFrustum() {
    if (!this.sunLight) return;
    // Snap shadow camera to world texel grid to keep sharp shadows around player without shimmering
    const frustumWidth = (this.isLowPowerMobile ? 24 : 32) * 2;
    const shadowSize = this.isLowPowerMobile ? 512 : 1024;
    const texel = frustumWidth / shadowSize;
    const snapX = Math.round(this.playerPos.x / texel) * texel;
    const snapZ = Math.round(this.playerPos.z / texel) * texel;
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(snapX + 43.2, 27.9, snapZ + 31.9);
  }

  private updateRobot(dt: number, elapsed: number) {
    const primary = this.robotFleet[0] ?? this.robotUpgrades;
    const overflowBoost = 1 + Math.max(0, this.robotFleet.length - 12) * 0.25;
    const robotSpeed = 5.5 * (1 + (primary.robotSpeed || 0) * 0.25) * overflowBoost;
    const perTripCapacity =
      this.getBagCapacity() * (0.5 + (primary.robotCapacity || 0) * 0.05) * overflowBoost;

    this.robot.update(dt, elapsed, {
      enabled: this.hasRobot,
      speed: robotSpeed,
      perTripCapacity,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      bagKg: this.bagKg,
      onPickupFromBag: this.robotOnPickup,
      onDeliverToHopper: this.robotOnDeliver,
      onCompleteShopReturn: this.robotOnShopReturn,
    });

    for (let i = 0; i < this.extraRobots.length; i++) {
      const unit = this.robotFleet[i + 1];
      if (!unit) continue;
      const uSpeed = 5.5 * (1 + (unit.robotSpeed || 0) * 0.25);
      const uCap = this.getBagCapacity() * (0.5 + (unit.robotCapacity || 0) * 0.05);
      const ang = ((i + 1) * 1.15);
      this.extraRobots[i].update(dt, elapsed, {
        enabled: true,
        speed: uSpeed,
        perTripCapacity: uCap,
        playerX: this.playerPos.x + Math.cos(ang) * 0.65,
        playerZ: this.playerPos.z + Math.sin(ang) * 0.65,
        bagKg: this.bagKg,
        onPickupFromBag: this.robotOnPickup,
        onDeliverToHopper: this.robotOnDeliver,
        onCompleteShopReturn: this.robotOnShopReturn,
      });
    }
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
    if (this.skyMat) {
      const cyc = 0.5 - 0.5 * Math.cos(((elapsed % 300) / 300) * Math.PI * 2);
      this.skyMat.uniforms.uCycle.value = cyc;
    }

    this.pollenTimer += dt;
    if (!this.isLowPowerMobile && this.pollenTimer > 0.05) {
      this.pollenTimer = 0;
      const posAttr = this.pollenPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = this.pollenBasePos[i] + Math.sin(elapsed * 0.55 + i) * 0.9;
        arr[i + 1] = this.pollenBasePos[i + 1] + Math.cos(elapsed * 0.7 + i * 0.3) * 0.25;
        arr[i + 2] = this.pollenBasePos[i + 2] + Math.cos(elapsed * 0.48 + i * 0.7) * 0.9;
      }
      posAttr.needsUpdate = true;
    }
  }

  private boostFever(delta: number) {
    this.feverTimer = 10.0;
    this.feverMult = Math.min(3.0, Math.round((this.feverMult + delta) * 100) / 100);
    soundEngine.playComboChime(this.feverMult);
  }

  private rollNewContract() {
    this.contractCounter += 1;
    const roll = this.contractCounter % 3;
    const truckMult = 1 + (this.yardUpgrades.coopTruck || 0) * 0.22;
    const scale = (1 + (this.currentFieldLevel - 1) * 0.35) * truckMult;
    if (roll === 1) {
      const tgt = Math.round(9 + this.currentFieldLevel * 3);
      this.activeContract = {
        id: `gc_${this.contractCounter}`,
        kind: 'cut',
        title: `Harvest Blitz: Cut ${tgt} Stalks`,
        progress: 0,
        target: tgt,
        timeRemaining: 50,
        rewardCash: Math.round(55 * scale),
        rewardXp: 24,
      };
    } else if (roll === 2) {
      const tgtKg = Math.round((4 + this.currentFieldLevel * 2) * 10) / 10;
      this.activeContract = {
        id: `gc_${this.contractCounter}`,
        kind: 'kg',
        title: `Sack Quota: Gather ${tgtKg} kg`,
        progress: 0,
        target: tgtKg,
        timeRemaining: 55,
        rewardCash: Math.round(65 * scale),
        rewardXp: 28,
      };
    } else {
      const sellKg = Math.round((4 + this.currentFieldLevel * 1.8) * 10) / 10;
      this.activeContract = {
        id: `gc_${this.contractCounter}`,
        kind: 'sell',
        title: `Silo Order: Weigh ${sellKg} kg`,
        progress: 0,
        target: sellKg,
        timeRemaining: 60,
        rewardCash: Math.round(75 * scale),
        rewardXp: 32,
      };
    }
  }

  private advanceContract(kind: 'cut' | 'kg' | 'sell', amount: number) {
    if (!this.activeContract || this.activeContract.kind !== kind) return;
    this.activeContract.progress = Math.min(
      this.activeContract.target,
      Math.round((this.activeContract.progress + amount) * 10) / 10,
    );
    if (this.activeContract.progress >= this.activeContract.target) {
      const bonusCash = this.activeContract.rewardCash;
      const bonusXp = this.activeContract.rewardXp;
      this.cash += bonusCash;
      this.totalEarned += bonusCash;
      this.grantXp(bonusXp);
      this.boostFever(0.4);
      soundEngine.playRelic();
      this.onToast({
        title: `GRAIN ORDER COMPLETE! +$${bonusCash}`,
        subtitle: `+${bonusXp} XP & Harvest Fever x${this.feverMult.toFixed(2)}`,
        tone: 'emerald',
      });
      this.activeContract = null;
      this.contractCooldown = 4.5;
      this.checkAndTriggerAutoFieldUnlock();
    }
  }

  private updateContracts(dt: number) {
    if (this.activeContract) {
      this.activeContract.timeRemaining -= dt;
      if (this.activeContract.timeRemaining <= 0) {
        this.activeContract = null;
        this.contractCooldown = 4.5;
      }
    } else {
      this.contractCooldown -= dt;
      if (this.contractCooldown <= 0) {
        this.rollNewContract();
      }
    }
  }

  private updateTimers(dt: number) {
    this.sessionElapsed += dt;
    if (this.frenzyActive > 0) {
      this.frenzyActive = Math.max(0, this.frenzyActive - dt);
    }
    if (this.frenzyCooldown > 0) {
      this.frenzyCooldown = Math.max(0, this.frenzyCooldown - dt);
    }
    if (this.feverTimer > 0) {
      this.feverTimer -= dt;
      if (this.feverTimer <= 0) {
        this.feverTimer = 0;
        this.feverMult = 1.0;
      }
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

    const forward = this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = this._move.set(0, 0, 0);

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
      // Solid Silo Hopper collider so player doesn't walk into funnel geometry
      const hdx = this.playerPos.x - HOPPER_POS.x;
      const hdz = this.playerPos.z - HOPPER_POS.z;
      const hDist = Math.hypot(hdx, hdz);
      if (hDist > 0.001 && hDist < 1.85) {
        this.playerPos.x = HOPPER_POS.x + (hdx / hDist) * 1.85;
        this.playerPos.z = HOPPER_POS.z + (hdz / hDist) * 1.85;
      }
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
    const forward = this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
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
    const desiredPos = this._desiredPos;
    const desiredLook = this._desiredLook;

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
    this.camera.position.set(this.camPosSmooth.x, this.camPosSmooth.y, this.camPosSmooth.z);
    this.camera.lookAt(this.camLookSmooth);
    this.camera.updateMatrixWorld();
  }

  private updateTargeting(elapsed: number) {
    const reach = this.getEffectiveReach();
    const forward = this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    let tx = this.playerPos.x + forward.x * 2.0;
    let tz = this.playerPos.z + forward.z * 2.0;

    if (this.povMode === 'second') {
      const norm = THREE.MathUtils.clamp((this.pitch + 0.55) / 0.95, 0, 1);
      const aimDist = THREE.MathUtils.lerp(0.6, reach, norm);
      tx = this.playerPos.x + forward.x * aimDist;
      tz = this.playerPos.z + forward.z * aimDist;
    } else {
      this.raycaster.setFromCamera(this._centerNdc, this.camera);
      const hit = this._rayHit;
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
        const dirXZ = this._dirXZ.set(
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
    const blockedBySilo =
      Math.hypot(tx - HOPPER_POS.x, tz - HOPPER_POS.z) < 1.75;
    this.hasValidTarget =
      !blockedBySilo &&
      Math.hypot(tx - this.playerPos.x, tz - this.playerPos.z) <= reach + 0.5;

    const r = this.getEffectiveRadius();
    this.reticleGroup.visible = this.hasValidTarget;
    this.reticleGroup.position.set(tx, 0.04, tz);
    this.reticleGroup.scale.set(r, 1, r);

    const nearest = this.hasValidTarget
      ? this.field.findNearestStalk(this.currentFieldLevel, tx, tz, r)
      : null;
    this.currentTargetCrop = nearest
      ? {
          name: CROP_KIND_META[nearest.kind].name,
          kind: nearest.kind,
          biomass: nearest.biomass,
          maxBiomass: nearest.maxBiomass,
        }
      : null;

    const bagFull = this.bagKg >= this.getBagCapacity() - 0.01;
    const colorHex = bagFull
      ? 0xf43f5e
      : nearest?.kind === 1
        ? 0xfacc15
        : nearest?.kind === 2
          ? 0xfb7185
          : this.frenzyActive > 0
            ? 0x22d3ee
            : 0xfacc15;
    (this.reticleOuter.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (this.reticleInner.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (this.reticleWall.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (this.reticleInner.material as THREE.MeshBasicMaterial).opacity =
      0.14 + Math.sin(elapsed * 4.5) * 0.05;
  }

  private updateHarvesting(dt: number, elapsed: number) {
    const activeInput =
      (this.isDiggingInput ||
        this.autoHarvest ||
        this.keys.has('KeyE') ||
        this.touchHarvesting) &&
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

      const {
        kgHarvested,
        weightedValueMult,
        stalksCleared,
        changedByLevel,
      } = this.field.harvestAt(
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
        if (weightedValueMult > 1.001) {
          this.bagValueBonusKg += bagAdd * (weightedValueMult - 1.0);
        }

        if (stalksCleared > 0) {
          this.boostFever(Math.min(0.28, stalksCleared * 0.07));
          this.advanceContract('cut', stalksCleared);
        }
        this.advanceContract('kg', kgHarvested);

        if (autoKg > 0) {
          const earned = autoKg * this.getEffectivePricePerKg() * weightedValueMult * this.feverMult;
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
        if (stalksCleared > 0) {
          this.spawnTrailParticles(this.targetPoint.x, 0.7, this.targetPoint.z, this.playerPos.x, this.playerPos.z, 'kernel', 3);
        }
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
      const toolAlpha = 1 - Math.exp(-12 * dt);
      const toolDecay = Math.exp(-12 * dt);
      this._toolRestPos.set(0.35, -0.27 + Math.sin(elapsed * 2) * 0.008, -0.52);
      this.toolGroup.position.lerp(this._toolRestPos, toolAlpha);
      this.toolGroup.rotation.x *= toolDecay;
      this.toolGroup.rotation.z *= toolDecay;
    }
  }

  private updateRelics(dt: number, elapsed: number) {
    const hasSense = (this.skills.exp_sense || 0) >= 1;
    this.relicCheckTimer += dt;
    const shouldCheckBiomass = this.relicCheckTimer >= 0.3;
    if (shouldCheckBiomass) this.relicCheckTimer = 0;

    const activeHalf = getLevelBounds(this.currentFieldLevel).outerHalf;

    for (const r of this.relics) {
      if (r.collected) continue;
      const entry = this.relicMeshes.get(r.def.id);
      if (!entry) continue;

      const inUnlockedBounds = Math.abs(r.x) <= activeHalf && Math.abs(r.z) <= activeHalf;
      entry.beacon.visible = hasSense && inUnlockedBounds;

      if (!r.revealed && shouldCheckBiomass && inUnlockedBounds) {
        const localBio = this.field.getLocalBiomassAt(r.x, r.z, this.currentFieldLevel);
        if (localBio <= 0.22) {
          r.revealed = true;
          this.onToast({
            title: `Uncovered ${r.def.name}!`,
            subtitle: 'Walk up to collect your field find.',
            tone: 'amber',
          });
        }
      }

      if (r.revealed) {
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
        // Evict oldest without O(N) Array.shift
        this.particles[0] = this.particles[this.particles.length - 1];
        this.particles.pop();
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

  private spawnTrailParticles(
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    tz: number,
    kind: 'kernel' | 'leaf' | 'dust',
    count: number,
  ) {
    const dx = tx - sx;
    const dz = tz - sz;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.MAX_PARTICLES) {
        this.particles[0] = this.particles[this.particles.length - 1];
        this.particles.pop();
      }
      const maxLife = 0.32 + i * 0.04;
      this.particles.push({
        x: sx + (Math.random() - 0.5) * 0.35,
        y: sy + Math.random() * 0.25,
        z: sz + (Math.random() - 0.5) * 0.35,
        vx: dx / maxLife + (Math.random() - 0.5) * 0.6,
        vy: 2.4 + Math.random() * 0.8,
        vz: dz / maxLife + (Math.random() - 0.5) * 0.6,
        life: 0,
        maxLife,
        kind,
      });
    }
  }

  private syncRiftTelemetry() {
    const badges: string[] = [];
    if (this.totalKgSold >= 5) badges.push('First Harvest');
    if (this.hasRobot) badges.push('Harvester Bot');
    if (this.feverMult >= 2.0) badges.push('Fever x2');
    if (this.currentFieldLevel >= 6) badges.push('Barley Pioneer');
    if (this.allFieldsCleared) badges.push('Master Agronomist');
    publishRiftTelemetry({
      gameId: 'every-last-grain',
      title: 'Crop Harvester Simulator',
      scoreLabel: 'Kg Sold',
      scoreValue: Math.round(this.totalKgSold),
      bestMilestone: this.currentFieldLevel,
      bestRunSec: this.bestRunSec,
      badges,
      updatedAt: new Date().toISOString(),
    });
  }

  private updateParticles(dt: number) {
    if (this.particles.length === 0 && !this.particlesWasActive) {
      return;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
        continue;
      }
      p.vy -= 7.8 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.04, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }

    const activeCount = this.particles.length;
    const color = this._particleColor;
    for (let i = 0; i < activeCount; i++) {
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
    }

    // Zero only remaining slots if needed when transitioning/shrinking
    if (this.particlesWasActive || activeCount > 0) {
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      for (let i = activeCount; i < this.MAX_PARTICLES; i++) {
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor && activeCount > 0) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
    this.particlesWasActive = activeCount > 0;
  }

  private emitStats() {
    const distToHopper = Math.hypot(
      this.playerPos.x - HOPPER_POS.x,
      this.playerPos.z - HOPPER_POS.z,
    );

    const pingRange = 7 + (this.skills.exp_ping || 0) * 6;
    const activeHalf = getLevelBounds(this.currentFieldLevel).outerHalf;
    let nearestRelic: number | null = null;
    for (const r of this.relics) {
      if (r.collected) continue;
      if (Math.abs(r.x) > activeHalf || Math.abs(r.z) > activeHalf) continue;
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
      allFieldsCleared: this.allFieldsCleared,
      level: this.level,
      xp: this.xp,
      xpToNext: xpNeededForLevel(this.level),
      skillPoints: this.skillPoints,
      characterId: this.characterId,
      equippedTool: this.equippedTool,
      unlockedTools: Array.from(this.unlockedTools),
      upgrades: { ...this.upgrades },
      yardUpgrades: { ...this.yardUpgrades },
      hasRobot: this.hasRobot,
      robotUpgrades: { ...this.robotUpgrades },
      robotFleet: this.robotFleet.map((u) => ({ ...u })),
      robotStateLabel: this.robot.getStateLabel(),
      robotCarryKg: this.robot.carryKg,
      robotTripCount: this.robot.tripsInCycle,
      robotShopDeliveries: this.robot.shopDeliveries,
      skills: { ...this.skills },
      foundRelicIds: Array.from(this.foundRelicIds),
      nearHopper: distToHopper <= HOPPER_INTERACT_RADIUS,
      nearRelicDistance: nearestRelic,
      lookingAtCrop: this.hasValidTarget,
      targetCrop: this.currentTargetCrop ? { ...this.currentTargetCrop } : null,
      feverMult: this.feverMult,
      feverRemaining: this.feverTimer,
      activeCrows: 0,
      activeContract: this.activeContract
        ? {
            id: this.activeContract.id,
            title: this.activeContract.title,
            progress: this.activeContract.progress,
            target: this.activeContract.target,
            timeRemaining: this.activeContract.timeRemaining,
            rewardCash: this.activeContract.rewardCash,
            rewardXp: this.activeContract.rewardXp,
          }
        : null,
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
