import {
  CharacterDef,
  CharacterId,
  CropKind,
  RelicDef,
  RobotUpgradeDef,
  RobotUpgradeId,
  SkillBranch,
  SkillDef,
  ToolDef,
  ToolId,
  UpgradeDef,
  UpgradeId,
  YardUpgradeDef,
  YardUpgradeId,
} from '../types/game';

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'classic_farmer',
    name: 'Sunny Homestead',
    tagline: 'Plaid ochre flannel, indigo denim overalls, and golden straw sunhat.',
    jacketColor: 0xb45309,
    shirtColor: 0xfef3c7,
    pantsColor: 0x1e3a5f,
    hatColor: 0xeab308,
    bandColor: 0x991b1b,
    skinColor: 0xf2bfa0,
    hairColor: 0x3b2314,
    packColor: 0x3f6212,
    swatchHex: '#d97706',
    hatStyle: 'sunhat',
  },
  {
    id: 'prairie_ranger',
    name: 'Prairie Ranger',
    tagline: 'Forest-green field coat, tan trail trousers, and wide-brim campaign hat.',
    jacketColor: 0x15803d,
    shirtColor: 0xe2e8f0,
    pantsColor: 0x78552b,
    hatColor: 0x6b4c2e,
    bandColor: 0xf59e0b,
    skinColor: 0xe5aa88,
    hairColor: 0x1f2937,
    packColor: 0x713f12,
    swatchHex: '#16a34a',
    hatStyle: 'ranger',
  },
  {
    id: 'golden_baron',
    name: 'Harvest Ace',
    tagline: 'Crimson varsity jacket, charcoal work pants, aviator visor & peaked cap.',
    jacketColor: 0xb91c1c,
    shirtColor: 0xfffbeb,
    pantsColor: 0x1f2937,
    hatColor: 0x991b1b,
    bandColor: 0xfacc15,
    skinColor: 0xd19471,
    hairColor: 0x0f172a,
    packColor: 0x451a03,
    swatchHex: '#dc2626',
    hatStyle: 'cap',
  },
  {
    id: 'cyber_agronomist',
    name: 'Bio-Agri Cadet',
    tagline: 'High-vis slate & teal harvest rig with glowing holographic visor.',
    jacketColor: 0x0f766e,
    shirtColor: 0xa5f3fc,
    pantsColor: 0x0f172a,
    hatColor: 0x0284c7,
    bandColor: 0x22d3ee,
    skinColor: 0xf5cfb8,
    hairColor: 0x312e81,
    packColor: 0x1e293b,
    swatchHex: '#06b6d4',
    hatStyle: 'visor',
  },
  {
    id: 'reaper',
    name: 'Harvest Reaper',
    tagline: 'Hooded charcoal shroud, bone-pale visage, and a crescent scythe strapped across the back.',
    jacketColor: 0x1c1917,
    shirtColor: 0x57534e,
    pantsColor: 0x0c0a09,
    hatColor: 0x292524,
    bandColor: 0x7f1d1d,
    skinColor: 0xd6cfc2,
    hairColor: 0x0c0a09,
    packColor: 0x1c1917,
    swatchHex: '#7f1d1d',
    hatStyle: 'hood',
  },
];

export const CHARACTER_MAP: Record<CharacterId, CharacterDef> = CHARACTERS.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CharacterId, CharacterDef>,
);

export const TOTAL_FIELD_LEVELS = 20; // >= 18 progressive levels
export const FIELD_UNLOCK_COST = 250; // $250 (not $2,000)
export const ROBOT_PURCHASE_COST = 180;

export const TOOLS: ToolDef[] = [
  {
    id: 'husker',
    name: 'Pocket Husker',
    cost: 0,
    kgPerSec: 1.0,
    radius: 0.9,
    reach: 5.5,
    isMotorized: false,
    tagline: 'One folding knife against a sea of eight-foot stalks.',
    color: '#cbd5e1',
  },
  {
    id: 'sickle',
    name: 'Hand Sickle',
    cost: 15,
    kgPerSec: 1.85,
    radius: 1.2,
    reach: 6.0,
    isMotorized: false,
    tagline: 'Curved forged steel. Slices stalks cleanly at the base.',
    color: '#38bdf8',
  },
  {
    id: 'scythe',
    name: 'Crescent Scythe',
    cost: 110,
    kgPerSec: 2.9,
    radius: 1.5,
    reach: 6.4,
    isMotorized: false,
    tagline: 'Wide sweeping arc. Cuts whole rows in a single rhythm.',
    color: '#f59e0b',
  },
  {
    id: 'brush_cutter',
    name: 'Rotary Brush Cutter',
    cost: 550,
    kgPerSec: 5.8,
    radius: 1.9,
    reach: 6.5,
    isMotorized: true,
    tagline: 'High-RPM motorized blade. Hold trigger and walk right through.',
    color: '#22d3ee',
  },
  {
    id: 'auger_vac',
    name: 'Field Auger Harvester',
    cost: 2800,
    kgPerSec: 12.5,
    radius: 2.5,
    reach: 7.5,
    isMotorized: true,
    tagline: 'Portable intake chute that strips cobs and mulches stalks.',
    color: '#a855f7',
  },
  {
    id: 'combine_head',
    name: 'Mini-Combine Header',
    cost: 14000,
    kgPerSec: 27.0,
    radius: 3.35,
    reach: 9.0,
    isMotorized: true,
    tagline: 'Industrial rotary reel. Not a single kernel escapes.',
    color: '#fb7185',
  },
];

export const TOOL_MAP: Record<ToolId, ToolDef> = TOOLS.reduce(
  (acc, tool) => {
    acc[tool.id] = tool;
    return acc;
  },
  {} as Record<ToolId, ToolDef>,
);

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'bag',
    name: 'Burlap Harvest Sack',
    description: 'Increases carried corn weight before hauling back to the Grain Silo.',
    baseCost: 12,
    costScale: 1.68,
    maxLevel: 12,
    unitLabel: (lvl) => `${(2.5 * Math.pow(1.45, lvl)).toFixed(1)} kg`,
  },
  {
    id: 'motor',
    name: 'Blade & Drive Speed',
    description: '+25% harvesting speed per level.',
    baseCost: 25,
    costScale: 1.75,
    maxLevel: 10,
    unitLabel: (lvl) => `+${lvl * 25}% speed`,
  },
  {
    id: 'nozzle',
    name: 'Swath Header Width',
    description: '+12% harvest cutting radius per level.',
    baseCost: 30,
    costScale: 1.8,
    maxLevel: 8,
    unitLabel: (lvl) => `+${lvl * 12}% radius`,
  },
  {
    id: 'contract',
    name: 'Co-op Grain Contract',
    description: 'Increases base payout by +$0.35/kg at the Silo Hopper.',
    baseCost: 20,
    costScale: 1.72,
    maxLevel: 12,
    unitLabel: (lvl) => `$${(1.0 + lvl * 0.35).toFixed(2)}/kg`,
  },
  {
    id: 'boots',
    name: 'Workman Mud Boots',
    description: '+10% movement speed between rows per level.',
    baseCost: 18,
    costScale: 1.65,
    maxLevel: 6,
    unitLabel: (lvl) => `+${lvl * 10}% move`,
  },
];

export function getUpgradeCost(
  def: { baseCost: number; costScale: number },
  currentLevel: number,
  fleetScale = 1,
): number {
  return Math.round(def.baseCost * Math.pow(def.costScale, currentLevel) * fleetScale);
}

export const YARD_UPGRADES: YardUpgradeDef[] = [
  {
    id: 'grainDryer',
    name: 'Brick Grain Dryer',
    description: 'Constructs a heated grain tower by the Silo that adds +$8/level bonus per haul.',
    baseCost: 85,
    costScale: 1.85,
    maxLevel: 5,
    unitLabel: (lvl) => `+$${lvl * 8} haul bonus`,
  },
  {
    id: 'turboAuger',
    name: 'High-Lift Silo Auger',
    description: 'Upgrades the weigh hopper rotor & raises sold grain price +18% per level.',
    baseCost: 115,
    costScale: 1.9,
    maxLevel: 4,
    unitLabel: (lvl) => `+${lvl * 18}% silo price`,
  },
  {
    id: 'coopTruck',
    name: 'Co-op Grain Hauler Truck',
    description: 'Deploys a vintage harvest truck by the Barn, boosting contract rewards +22%/lv.',
    baseCost: 155,
    costScale: 1.95,
    maxLevel: 4,
    unitLabel: (lvl) => `+${lvl * 22}% contracts`,
  },
];

export const YARD_UPGRADE_MAP: Record<YardUpgradeId, YardUpgradeDef> = YARD_UPGRADES.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<YardUpgradeId, YardUpgradeDef>,
);

export const CROP_KIND_META: Record<
  CropKind,
  { name: string; colorHex: number; bioMult: number; valueMult: number }
> = {
  0: { name: 'Corn', colorHex: 0x84cc16, bioMult: 1.0, valueMult: 1.0 },
  1: { name: 'Barley', colorHex: 0xfbbf24, bioMult: 1.0, valueMult: 1.5 },
  2: { name: 'Barley', colorHex: 0x34d399, bioMult: 1.0, valueMult: 2.1 },
};

export const ROBOT_UPGRADES: RobotUpgradeDef[] = [
  {
    id: 'robotSpeed',
    name: 'Robot Drive Motors',
    description: '+25% robot travel speed between your sack and the checkpoint harvester.',
    baseCost: 45,
    costScale: 1.65,
    maxLevel: 10,
    unitLabel: (lvl) => `${(5.5 * (1 + lvl * 0.25)).toFixed(1)} m/s`,
  },
  {
    id: 'robotCapacity',
    name: 'Robot Cargo Hopper',
    description: 'Boosts per-trip sack haul above the base half-sack capacity.',
    baseCost: 60,
    costScale: 1.72,
    maxLevel: 8,
    unitLabel: (lvl) => `${Math.round((0.5 + lvl * 0.05) * 100)}% sack/trip`,
  },
  {
    id: 'robotReturn',
    name: 'Shop Return Processing',
    description: '+15% bonus payout when the robot completes its 2-trip cycle to the shop.',
    baseCost: 75,
    costScale: 1.75,
    maxLevel: 8,
    unitLabel: (lvl) => `+${lvl * 15}% bonus`,
  },
];

export const SKILLS: SkillDef[] = [
  // Reaper branch
  {
    id: 'rep_edge',
    branch: 'reaper',
    tier: 1,
    name: 'Honed Edge',
    description: '+15% harvesting speed per rank.',
    maxRank: 3,
    costPerRank: 1,
  },
  {
    id: 'rep_swath',
    branch: 'reaper',
    tier: 2,
    name: 'Wide Swath',
    description: '+12% cut radius per rank.',
    maxRank: 2,
    costPerRank: 1,
    requires: 'rep_edge',
  },
  {
    id: 'rep_frenzy',
    branch: 'reaper',
    tier: 3,
    name: 'Harvest Frenzy [Q]',
    description: 'Capstone: Press Q for 3x harvest speed & +50% cut radius for 12s (35s CD).',
    maxRank: 1,
    costPerRank: 2,
    requires: 'rep_swath',
  },

  // Logistics branch
  {
    id: 'log_capacity',
    branch: 'logistics',
    tier: 1,
    name: 'Reinforced Sacks',
    description: '+20% harvest bag capacity per rank.',
    maxRank: 3,
    costPerRank: 1,
  },
  {
    id: 'log_compress',
    branch: 'logistics',
    tier: 2,
    name: 'Kernel Thresher',
    description: 'Automatically sells 10% of harvested grain on the spot per rank.',
    maxRank: 2,
    costPerRank: 1,
    requires: 'log_capacity',
  },
  {
    id: 'log_autolink',
    branch: 'logistics',
    tier: 3,
    name: 'Silo Auger Link',
    description: 'Capstone: 45% of all harvested grain teleports straight to the Silo!',
    maxRank: 1,
    costPerRank: 2,
    requires: 'log_compress',
  },

  // Economy branch
  {
    id: 'eco_negotiate',
    branch: 'economy',
    tier: 1,
    name: 'Grade-A Bushels',
    description: '+15% cash earned from every kg sold per rank.',
    maxRank: 3,
    costPerRank: 1,
  },
  {
    id: 'eco_relic_bonus',
    branch: 'economy',
    tier: 2,
    name: 'Antique Appraiser',
    description: '+35% cash payout from field relics per rank.',
    maxRank: 2,
    costPerRank: 1,
    requires: 'eco_negotiate',
  },
  {
    id: 'eco_baron',
    branch: 'economy',
    tier: 3,
    name: 'Grain Baron',
    description: 'Capstone: Earn passive $/sec scaling with % of the cornfield cleared.',
    maxRank: 1,
    costPerRank: 2,
    requires: 'eco_relic_bonus',
  },

  // Exploration branch
  {
    id: 'exp_ping',
    branch: 'exploration',
    tier: 1,
    name: 'Field Detector',
    description: 'Extends HUD proximity ping range for hidden relics (+6m per rank).',
    maxRank: 3,
    costPerRank: 1,
  },
  {
    id: 'exp_xp',
    branch: 'exploration',
    tier: 2,
    name: 'Agronomy Notes',
    description: '+25% XP gained from harvests & relics per rank.',
    maxRank: 2,
    costPerRank: 1,
    requires: 'exp_ping',
  },
  {
    id: 'exp_sense',
    branch: 'exploration',
    tier: 3,
    name: 'Crop Sense',
    description: 'Capstone: Projects glowing vertical beacons above remaining hidden relics.',
    maxRank: 1,
    costPerRank: 2,
    requires: 'exp_xp',
  },

  // Endurance branch
  {
    id: 'end_stride',
    branch: 'endurance',
    tier: 1,
    name: 'Row Runner',
    description: '+10% base walk speed per rank.',
    maxRank: 3,
    costPerRank: 1,
  },
  {
    id: 'end_reach',
    branch: 'endurance',
    tier: 2,
    name: 'Long Reach',
    description: '+1.2m tool reach per rank.',
    maxRank: 2,
    costPerRank: 1,
    requires: 'end_stride',
  },
  {
    id: 'end_tireless',
    branch: 'endurance',
    tier: 3,
    name: 'Tireless',
    description: 'Capstone: +35% sprint speed across the whole farm.',
    maxRank: 1,
    costPerRank: 2,
    requires: 'end_reach',
  },
];

export const RELICS: RelicDef[] = [
  {
    id: 'rusty_key',
    name: 'Rusted Tractor Key',
    lore: 'Dropped by the last farmhand three summers ago. The tractor is nowhere in sight.',
    rewardCash: 35,
    rewardXp: 30,
    color: '#cbd5e1',
    shape: 'disc',
  },
  {
    id: 'straw_hat',
    name: 'Sun-Faded Straw Hat',
    lore: 'Slightly chewed by crows, still provides respectable shade.',
    rewardCash: 55,
    rewardXp: 40,
    color: '#fde047',
    shape: 'disc',
  },
  {
    id: 'tin_lunchbox',
    name: 'Vintage Tin Lunchbox',
    lore: 'Contains a fossilized thermos and two pristine butterscotch candies.',
    rewardCash: 75,
    rewardXp: 55,
    color: '#ef4444',
    shape: 'box',
  },
  {
    id: 'scarecrow_button',
    name: 'Scarecrow Brass Button',
    lore: 'Oversized, polished, and surprisingly intimidating to pigeons.',
    rewardCash: 105,
    rewardXp: 70,
    color: '#f59e0b',
    shape: 'ring',
  },
  {
    id: 'corn_pipe',
    name: 'Carved Cob Pipe',
    lore: 'Someone really committed to the theme out here.',
    rewardCash: 135,
    rewardXp: 85,
    color: '#fb923c',
    shape: 'urn',
  },
  {
    id: 'thermos_flask',
    name: 'Grandpa’s Steel Thermos',
    lore: 'Somehow still lukewarm coffee inside. Do not open.',
    rewardCash: 185,
    rewardXp: 115,
    color: '#38bdf8',
    shape: 'urn',
  },
  {
    id: 'arrowhead',
    name: 'Flint Arrowhead',
    lore: 'Proof that people hunted across this prairie long before corn rows existed.',
    rewardCash: 250,
    rewardXp: 145,
    color: '#d6d3d1',
    shape: 'gem',
  },
  {
    id: 'toy_tractor',
    name: 'Cast-Iron Toy Tractor',
    lore: '1:32 scale model. Probably cleared more corn today than the real one.',
    rewardCash: 340,
    rewardXp: 180,
    color: '#22c55e',
    shape: 'box',
  },
  {
    id: 'amber_kernel',
    name: 'Fossilized Amber Kernel',
    lore: 'Translucent golden resin catching the afternoon sun.',
    rewardCash: 475,
    rewardXp: 220,
    color: '#facc15',
    shape: 'gem',
  },
  {
    id: 'weathervane',
    name: 'Copper Rooster Vane',
    lore: 'Must have blown off the barn roof during the ’98 gale.',
    rewardCash: 680,
    rewardXp: 270,
    color: '#fb7185',
    shape: 'cone',
  },
  {
    id: 'meteorite',
    name: 'Prairie Meteorite',
    lore: 'Heavy iron-nickel stone nestled right between two stalk roots.',
    rewardCash: 950,
    rewardXp: 330,
    color: '#94a3b8',
    shape: 'gem',
  },
  {
    id: 'golden_cob',
    name: 'Solid-Gold Ear of Corn',
    lore: 'County Fair grand prize from 1952. Every kernel is 24-karat.',
    rewardCash: 1450,
    rewardXp: 440,
    color: '#fbbf24',
    shape: 'urn',
  },
  {
    id: 'crop_beacon',
    name: 'Strange Crop Transponder',
    lore: 'Hums softly in C-major. Probably explains why this corn grew 9 feet tall.',
    rewardCash: 2200,
    rewardXp: 580,
    color: '#22d3ee',
    shape: 'ring',
  },
  {
    id: 'last_farmer',
    name: 'The Previous Owner’s Clipboard',
    lore: 'Note clipped inside: "Counted 2,304 stalks. Bought a condo in the city instead."',
    rewardCash: 3600,
    rewardXp: 820,
    color: '#f97316',
    shape: 'box',
  },
];

export const BRANCH_META: Record<
  SkillBranch,
  { label: string; accent: string; bg: string; border: string }
> = {
  reaper: {
    label: 'Reaper',
    accent: 'text-cyan-300',
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/30',
  },
  logistics: {
    label: 'Logistics',
    accent: 'text-amber-300',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30',
  },
  economy: {
    label: 'Economy',
    accent: 'text-emerald-300',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
  },
  exploration: {
    label: 'Exploration',
    accent: 'text-violet-300',
    bg: 'bg-violet-500/10',
    border: 'border-violet-500/30',
  },
  endurance: {
    label: 'Endurance',
    accent: 'text-rose-300',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/30',
  },
};

export const UPGRADE_MAP: Record<UpgradeId, UpgradeDef> = UPGRADES.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<UpgradeId, UpgradeDef>,
);

export const ROBOT_UPGRADE_MAP: Record<RobotUpgradeId, RobotUpgradeDef> = ROBOT_UPGRADES.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<RobotUpgradeId, RobotUpgradeDef>,
);

export const SKILL_MAP: Record<string, SkillDef> = SKILLS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<string, SkillDef>,
);

export function xpNeededForLevel(level: number): number {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.min(200, Math.floor(level))) : 1;
  return Math.round(40 * Math.pow(1.38, safeLevel - 1));
}
