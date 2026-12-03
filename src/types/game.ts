export type PovMode = 'first' | 'second' | 'third';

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

export interface RobotUpgradeDef {
  id: RobotUpgradeId;
  name: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  unitLabel: (level: number) => string;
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
  equippedTool: ToolId;
  unlockedTools: ToolId[];
  upgrades: Record<UpgradeId, number>;
  hasRobot: boolean;
  robotUpgrades: Record<RobotUpgradeId, number>;
  robotStateLabel: string;
  robotCarryKg: number;
  robotTripCount: number;
  robotShopDeliveries: number;
  skills: Record<string, number>;
  foundRelicIds: string[];
  nearHopper: boolean;
  nearRelicDistance: number | null;
  lookingAtCrop: boolean;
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
