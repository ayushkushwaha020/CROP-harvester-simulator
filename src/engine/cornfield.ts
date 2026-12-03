import { RELICS, TOTAL_FIELD_LEVELS } from '../data/gameData';
import { RelicInstance } from '../types/game';

export const LOT_SIZE = 44; // Level 1 inner field (44m x 44m)
export const HALF_LOT = LOT_SIZE / 2;
export const RING_WIDTH = 14; // Each subsequent level adds a 14m wide concentric cornfield ring

export const HOPPER_POS = { x: -15.5, z: -15.5 };
export const HOPPER_CLEAR_RADIUS = 4.6;
export const HOPPER_INTERACT_RADIUS = 4.2;

export function getLevelBounds(level: number): { innerHalf: number; outerHalf: number } {
  const clamped = Math.max(1, Math.min(TOTAL_FIELD_LEVELS, level));
  if (clamped === 1) {
    return { innerHalf: 0, outerHalf: HALF_LOT };
  }
  return {
    innerHalf: HALF_LOT + (clamped - 2) * RING_WIDTH,
    outerHalf: HALF_LOT + (clamped - 1) * RING_WIDTH,
  };
}

/**
 * Returns strictly [prev, current, next] levels (at most 3 fields) for rendering optimization.
 */
export function getVisibleFieldLevels(currentLevel: number): number[] {
  const levels: number[] = [];
  if (currentLevel > 1) levels.push(currentLevel - 1);
  levels.push(currentLevel);
  if (currentLevel < TOTAL_FIELD_LEVELS) levels.push(currentLevel + 1);
  return levels;
}

export interface LevelFieldData {
  level: number;
  count: number;
  stalkX: Float32Array;
  stalkZ: Float32Array;
  stalkYaw: Float32Array;
  stalkPhase: Float32Array;
  stalkMaxHeight: Float32Array;
  initialBiomass: Float32Array;
  biomass: Float32Array;
  totalInitialBiomass: number;
  kgPerBiomass: number;
}

function pseudoNoise(x: number, z: number): number {
  const n1 = Math.sin(x * 0.22) * Math.cos(z * 0.24);
  const n2 = Math.sin(x * 0.48 + 1.3) * Math.sin(z * 0.41 - 0.7) * 0.5;
  return (n1 + n2) * 0.5;
}

function isClearedPropFootprint(wx: number, wz: number, boundaryHalf: number): boolean {
  if (Math.hypot(wx - HOPPER_POS.x, wz - HOPPER_POS.z) < HOPPER_CLEAR_RADIUS) return true;
  if (
    (Math.abs(Math.abs(wx) - (boundaryHalf + 0.5)) < 0.55 && Math.abs(wz) <= boundaryHalf + 0.9) ||
    (Math.abs(Math.abs(wz) - (boundaryHalf + 0.5)) < 0.55 && Math.abs(wx) <= boundaryHalf + 0.9)
  ) {
    return true;
  }
  // Barn, tractor & southwest hay bales
  if (wx >= -35 && wx <= -20.5 && wz >= -33 && wz <= -9.5) return true;
  // Hay bales near [25, 21.6]
  if (Math.hypot(wx - 25.0, wz - 21.6) < 2.4) return true;
  // Distant windmill tower
  if (Math.hypot(wx - 31, wz + 28) < 2.6) return true;
  return false;
}

export class MultiLevelCornfield {
  public readonly levels: Map<number, LevelFieldData> = new Map();

  constructor(savedLevelBiomass?: Record<number, number[]>) {
    for (let lvl = 1; lvl <= TOTAL_FIELD_LEVELS; lvl++) {
      this.levels.set(lvl, this.buildLevel(lvl, savedLevelBiomass?.[lvl]));
    }
  }

  private buildLevel(level: number, saved?: number[]): LevelFieldData {
    const { innerHalf, outerHalf } = getLevelBounds(level);
    // Target ~950 stalks in L1 and ~720 per outer ring so 3 rendered levels stay < 2,400 total stalks
    const ringArea = Math.pow(outerHalf * 2, 2) - Math.pow(innerHalf * 2, 2);
    const targetCount = level === 1 ? 950 : 720;
    const step = Math.max(1.22, Math.sqrt(ringArea / targetCount));

    const coords: { x: number; z: number; yaw: number; phase: number; initBio: number; maxH: number }[] = [];

    const steps = Math.ceil((outerHalf * 2) / step);
    for (let gz = 0; gz < steps; gz++) {
      for (let gx = 0; gx < steps; gx++) {
        const baseX = -outerHalf + (gx + 0.5) * step;
        const baseZ = -outerHalf + (gz + 0.5) * step;
        const maxAbs = Math.max(Math.abs(baseX), Math.abs(baseZ));
        if (maxAbs > outerHalf - 0.35) continue;
        if (level > 1 && maxAbs <= innerHalf + 0.35) continue;

        const hash = Math.sin((gx + level * 31) * 12.9898 + (gz + level * 17) * 78.233) * 43758.5453;
        const frac1 = hash - Math.floor(hash);
        const frac2 = hash * 1.73 - Math.floor(hash * 1.73);

        const wx = baseX + (frac1 - 0.5) * step * 0.24;
        const wz = baseZ + (frac2 - 0.5) * step * 0.34;
        if (isClearedPropFootprint(wx, wz, outerHalf)) continue;

        const patch = pseudoNoise(wx, wz);
        const initBio = Math.max(0.75, Math.min(1.55, 0.95 + (level - 1) * 0.04 + patch * 0.22));
        coords.push({
          x: wx,
          z: wz,
          yaw: frac1 * Math.PI * 2,
          phase: frac2 * Math.PI * 2,
          initBio,
          maxH: 1.85 + Math.min(0.85, initBio * 0.55),
        });
      }
    }

    const count = coords.length;
    const stalkX = new Float32Array(count);
    const stalkZ = new Float32Array(count);
    const stalkYaw = new Float32Array(count);
    const stalkPhase = new Float32Array(count);
    const stalkMaxHeight = new Float32Array(count);
    const initialBiomass = new Float32Array(count);
    const biomass = new Float32Array(count);

    let totalInitialBiomass = 0;
    const useSaved = saved && saved.length === count;

    for (let i = 0; i < count; i++) {
      const c = coords[i];
      stalkX[i] = c.x;
      stalkZ[i] = c.z;
      stalkYaw[i] = c.yaw;
      stalkPhase[i] = c.phase;
      stalkMaxHeight[i] = c.maxH;
      initialBiomass[i] = c.initBio;
      biomass[i] = useSaved ? saved[i] : c.initBio;
      totalInitialBiomass += c.initBio;
    }

    return {
      level,
      count,
      stalkX,
      stalkZ,
      stalkYaw,
      stalkPhase,
      stalkMaxHeight,
      initialBiomass,
      biomass,
      totalInitialBiomass,
      kgPerBiomass: 0.92 * Math.pow(1.24, level - 1),
    };
  }

  public getLevelClearedPercentage(level: number): number {
    const data = this.levels.get(level);
    if (!data || data.totalInitialBiomass <= 0) return 100;
    let remaining = 0;
    for (let i = 0; i < data.count; i++) {
      remaining += data.biomass[i];
    }
    const cleared = 1 - remaining / data.totalInitialBiomass;
    return Math.max(0, Math.min(100, cleared * 100));
  }

  /**
   * Snap remaining stragglers at >=99.2% cleared so players never get stuck looking for 1 stray stalk.
   */
  public forceClearTinyRemainderIfComplete(level: number): boolean {
    const pct = this.getLevelClearedPercentage(level);
    if (pct < 99.2) return false;
    const data = this.levels.get(level);
    if (!data) return false;
    for (let i = 0; i < data.count; i++) {
      data.biomass[i] = 0;
    }
    return true;
  }

  public getLocalBiomassAt(x: number, z: number): number {
    const lvl1 = this.levels.get(1);
    if (!lvl1) return 0;
    let sum = 0;
    let cnt = 0;
    for (let i = 0; i < lvl1.count; i++) {
      const d = Math.hypot(lvl1.stalkX[i] - x, lvl1.stalkZ[i] - z);
      if (d <= 1.6) {
        sum += lvl1.biomass[i];
        cnt++;
      }
    }
    return cnt > 0 ? sum / cnt : 0;
  }

  public harvestAt(
    currentLevel: number,
    wx: number,
    wz: number,
    radius: number,
    kgBudget: number,
  ): { kgHarvested: number; changedByLevel: Map<number, number[]> } {
    const changedByLevel = new Map<number, number[]>();
    if (kgBudget <= 0) return { kgHarvested: 0, changedByLevel };

    // Player can harvest in currentLevel (and any leftover stubble in previous cleared levels)
    const candidates: { level: number; idx: number; dist: number }[] = [];
    for (let lvl = Math.max(1, currentLevel - 1); lvl <= currentLevel; lvl++) {
      const data = this.levels.get(lvl);
      if (!data) continue;
      for (let i = 0; i < data.count; i++) {
        if (data.biomass[i] <= 0.001) continue;
        const dx = data.stalkX[i] - wx;
        if (dx > radius || dx < -radius) continue;
        const dz = data.stalkZ[i] - wz;
        if (dz > radius || dz < -radius) continue;
        const dist = Math.hypot(dx, dz);
        if (dist <= radius) {
          candidates.push({ level: lvl, idx: i, dist });
        }
      }
    }

    if (candidates.length === 0) return { kgHarvested: 0, changedByLevel };
    candidates.sort((a, b) => a.dist - b.dist);

    let remainingKgBudget = kgBudget;
    let totalKgHarvested = 0;

    for (const c of candidates) {
      if (remainingKgBudget <= 0.0001) break;
      const data = this.levels.get(c.level)!;
      const curBio = data.biomass[c.idx];
      const maxBioByBudget = remainingKgBudget / data.kgPerBiomass;
      const takeBio = Math.min(curBio, maxBioByBudget);
      if (takeBio > 0) {
        data.biomass[c.idx] = curBio - takeBio < 0.03 ? 0 : curBio - takeBio;
        const kg = takeBio * data.kgPerBiomass;
        totalKgHarvested += kg;
        remainingKgBudget -= kg;

        let list = changedByLevel.get(c.level);
        if (!list) {
          list = [];
          changedByLevel.set(c.level, list);
        }
        list.push(c.idx);
      }
    }

    return { kgHarvested: totalKgHarvested, changedByLevel };
  }
}

export function generateRelics(foundIds: string[]): RelicInstance[] {
  const foundSet = new Set(foundIds);
  const instances: RelicInstance[] = [];

  for (let i = 0; i < RELICS.length; i++) {
    const def = RELICS[i];
    const angle = i * 2.3999632 + 0.6;
    const normR = 0.25 + 0.7 * Math.sqrt((i + 0.5) / RELICS.length);
    let x = Math.cos(angle) * (HALF_LOT - 3.2) * normR;
    let z = Math.sin(angle) * (HALF_LOT - 3.2) * normR;

    const distH = Math.hypot(x - HOPPER_POS.x, z - HOPPER_POS.z);
    if (distH < HOPPER_CLEAR_RADIUS + 3.2) {
      x = Math.abs(x) + 4;
      z = Math.abs(z) + 4;
    }

    instances.push({
      def,
      x: Math.max(-HALF_LOT + 2.5, Math.min(HALF_LOT - 2.5, x)),
      z: Math.max(-HALF_LOT + 2.5, Math.min(HALF_LOT - 2.5, z)),
      collected: foundSet.has(def.id),
      revealed: false,
    });
  }

  return instances;
}
