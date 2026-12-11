export type PovMode = 'first' | 'second' | 'third';

export type CharacterId =
  | 'classic_farmer'
  | 'prairie_ranger'
  | 'golden_baron'
  | 'cyber_agronomist'
  | 'reaper';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  tagline: string;
  jacketColor: number;
  shirtColor: number;
  pantsColor: number;
  hatColor: number;
  bandColor: number;
  skinColor: number;
  hairColor: number;
  packColor: number;
  swatchHex: string;
  hatStyle: 'sunhat' | 'ranger' | 'cap' | 'visor' | 'hood';
}

export type ToolId =
  | 'husker'
  | 'sickle'
  | 'scythe'
  | 'brush_cutter'
  | 'auger_vac'
  | 'combine_head';

export interface ToolDef {
  id: ToolId;
  name: string;
  cost: number;
  kgPerSec: number;
  radius: number;
  reach: number;
  isMotorized: boolean;
  tagline: string;
  color: string;
}

export type UpgradeId =
  | 'bag'
  | 'motor'
  | 'nozzle'
  | 'contract'
  | 'boots';

export type YardUpgradeId =
  | 'grainDryer'
  | 'turboAuger'
  | 'coopTruck';

export type RobotUpgradeId =
  | 'robotSpeed'
  | 'robotCapacity'
  | 'robotReturn';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  unitLabel: (level: number) => string;
}

export interface YardUpgradeDef {
  id: YardUpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  unitLabel: (level: number) => string;
}

export interface RobotUpgradeDef {
  id: RobotUpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  unitLabel: (level: number) => string;
}

export type CropKind = 0 | 1 | 2;

export interface TargetCropInfo {
  name: string;
  kind: CropKind;
  biomass: number;
  maxBiomass: number;
}

export interface GrainContractSnapshot {
  id: string;
  title: string;
  progress: number;
  target: number;
  timeRemaining: number;
  rewardCash: number;
  rewardXp: number;
}

export type SkillBranch =
  | 'reaper'
  | 'logistics'
  | 'economy'
  | 'exploration'
  | 'endurance';

export interface SkillDef {
  id: string;
  branch: SkillBranch;
  tier: 1 | 2 | 3;
  name: string;
  description: string;
  maxRank: number;
  costPerRank: number;
  requires?: string;
}

export interface RelicDef {
  id: string;
  name: string;
  lore: string;
  rewardCash: number;
  rewardXp: number;
  color: string;
  shape: 'urn' | 'ring' | 'gem' | 'box' | 'disc' | 'cone';
}

export interface RelicInstance {
  def: RelicDef;
  x: number;
  z: number;
  collected: boolean;
  revealed: boolean;
}

export interface ToastItem {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'amber' | 'emerald' | 'cyan' | 'rose';
}

export interface GameStatsSnapshot {
  cash: number;
  totalEarned: number;
  totalKgSold: number;
  bagKg: number;
  bagCapacity: number;
  lotClearedPct: number;
  currentFieldLevel: number;
  totalFieldLevels: number;
  renderedFieldLevels: number[];
  fieldUnlockCost: number;
  pendingOuterUnlock: boolean;
  allFieldsCleared: boolean;
  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  characterId: CharacterId;
  equippedTool: ToolId;
  unlockedTools: ToolId[];
  upgrades: Record<UpgradeId, number>;
  yardUpgrades: Record<YardUpgradeId, number>;
  hasRobot: boolean;
  robotUpgrades: Record<RobotUpgradeId, number>;
  robotFleet: Record<RobotUpgradeId, number>[];
  robotStateLabel: string;
  robotCarryKg: number;
  robotTripCount: number;
  robotShopDeliveries: number;
  skills: Record<string, number>;
  foundRelicIds: string[];
  nearHopper: boolean;
  nearRelicDistance: number | null;
  lookingAtCrop: boolean;
  targetCrop: TargetCropInfo | null;
  feverMult: number;
  feverRemaining: number;
  activeCrows: number;
  activeContract: GrainContractSnapshot | null;
  frenzyCooldown: number;
  frenzyActive: number;
  pointerLocked: boolean;
  isPlaying: boolean;
  isTouchDevice: boolean;
  povMode: PovMode;
  effectiveKgPerSec: number;
  effectiveRadius: number;
  effectivePricePerKg: number;
}
