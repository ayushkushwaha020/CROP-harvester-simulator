import React from 'react';
import {
  CHARACTERS,
  ROBOT_PURCHASE_COST,
  ROBOT_UPGRADES,
  TOOLS,
  UPGRADES,
  YARD_UPGRADES,
  getUpgradeCost,
} from '../data/gameData';
import {
  CharacterId,
  GameStatsSnapshot,
  RobotUpgradeId,
  ToolId,
  UpgradeId,
  YardUpgradeId,
} from '../types/game';
import { Bot, Check, Lock, ShoppingBag, User, Warehouse, Wrench, X, Zap } from 'lucide-react';

interface SupplyTerminalModalProps {
  stats: GameStatsSnapshot;
  onClose: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onBuyOrEquipTool: (id: ToolId) => void;
  onBuyUpgrade: (id: UpgradeId, cost: number, maxLevel: number) => void;
  onBuyYardUpgrade: (id: YardUpgradeId) => void;
  onBuyRobot: () => void;
  onBuyRobotUpgrade: (id: RobotUpgradeId, cost: number, maxLevel: number, unitIndex?: number) => void;
}

export const SupplyTerminalModal: React.FC<SupplyTerminalModalProps> = ({
  stats,
  onClose,
  onSelectCharacter,
  onBuyOrEquipTool,
  onBuyUpgrade,
  onBuyYardUpgrade,
  onBuyRobot,
  onBuyRobotUpgrade,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="supply-terminal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-4"
    >
      <div className="flex max-h-[88dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-500/30 bg-stone-950/95 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 bg-stone-900/80 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="supply-terminal-title"
                className="text-base font-bold tracking-tight text-stone-100 sm:text-lg"
              >
                Farm Supply Terminal
              </h2>
              <p className="text-xs text-stone-400">
                Field {stats.currentFieldLevel}/{stats.totalFieldLevels} • Auto-unlocks outer field
                on clear (${stats.fieldUnlockCost})
                {!stats.isTouchDevice && (
                  <>
                    {' '}
                    • Press{' '}
                    <kbd className="rounded bg-stone-800 px-1.5 py-0.5 text-stone-200">Esc</kbd> or{' '}
                    <kbd className="rounded bg-stone-800 px-1.5 py-0.5 text-stone-200">B</kbd> to
                    close
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-3 sm:gap-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-right sm:px-4">
              <div className="text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                Available Cash
              </div>
              <div className="text-base font-bold text-emerald-400 sm:text-lg">
                ${stats.cash.toFixed(2)}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Farm Supply Terminal"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2 text-stone-400 transition hover:bg-stone-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Live Stats Strip */}
        <div className="grid grid-cols-2 gap-2 border-b border-stone-800/80 bg-stone-900/40 px-4 py-2.5 text-xs sm:grid-cols-4 sm:px-6">
          <div className="text-stone-400">
            Cut Rate:{' '}
            <span className="font-semibold text-amber-300">
              {stats.effectiveKgPerSec.toFixed(2)} kg/s
            </span>
          </div>
          <div className="text-stone-400">
            Swath Width:{' '}
            <span className="font-semibold text-cyan-300">
              {stats.effectiveRadius.toFixed(2)} m
            </span>
          </div>
          <div className="text-stone-400">
            Sack Capacity:{' '}
            <span className="font-semibold text-stone-100">
              {stats.bagCapacity.toFixed(1)} kg
            </span>
          </div>
          <div className="text-stone-400">
            Grain Payout:{' '}
            <span className="font-semibold text-emerald-300">
              ${stats.effectivePricePerKg.toFixed(2)}/kg
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="touch-pan-y grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-4 sm:p-6 lg:grid-cols-2">
          {/* Character & Tools Column */}
          <div className="space-y-6">
            <div>
              <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
                <User className="h-4 w-4" />
                Change Harvester Character
              </div>
              <div className="grid grid-cols-2 gap-2">
                {CHARACTERS.map((ch) => {
                  const active = stats.characterId === ch.id;
                  return (
                    <button
                      type="button"
                      key={ch.id}
                      onClick={() => onSelectCharacter(ch.id)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-stone-800 bg-stone-900/60 hover:border-stone-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-3 w-3 rounded-full border border-white/40"
                            style={{ backgroundColor: ch.swatchHex }}
                          />
                          <span className="text-xs font-bold text-stone-100">{ch.name}</span>
                        </div>
                        {active && (
                          <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-stone-950">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10px] text-stone-400">{ch.tagline}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
                <Zap className="h-4 w-4" />
                Harvesting Tools
              </div>
              <div className="space-y-2.5">
              {TOOLS.map((tool) => {
                const owned = stats.unlockedTools.includes(tool.id);
                const equipped = stats.equippedTool === tool.id;
                const canAfford = stats.cash >= tool.cost;

                return (
                  <div
                    key={tool.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                      equipped
                        ? 'border-amber-400/70 bg-amber-500/10'
                        : 'border-stone-800 bg-stone-900/60 hover:border-stone-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: tool.color }}
                        />
                        <span className="font-semibold text-stone-100">{tool.name}</span>
                        {tool.isMotorized && (
                          <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                            Motorized
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-stone-400">{tool.tagline}</p>
                      <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-stone-300">
                        <span>{tool.kgPerSec.toFixed(1)} kg/s</span>
                        <span>•</span>
                        <span>{tool.radius.toFixed(1)}m radius</span>
                        <span>•</span>
                        <span>{tool.reach.toFixed(1)}m reach</span>
                      </div>
                    </div>

                    <button
                      onClick={() => onBuyOrEquipTool(tool.id)}
                      disabled={!owned && !canAfford}
                      className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                        equipped
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 cursor-default'
                          : owned
                            ? 'bg-stone-700 text-white hover:bg-stone-600'
                            : canAfford
                              ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      {equipped ? (
                        <span className="flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" /> Equipped
                        </span>
                      ) : owned ? (
                        'Equip'
                      ) : (
                        <span className="flex items-center gap-1">
                          {!canAfford && <Lock className="h-3 w-3" />}
                          ${tool.cost.toLocaleString()}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
              </div>
            </div>
          </div>

          {/* Upgrades & Delivery Robot Column */}
          <div className="space-y-6">
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                <Wrench className="h-4 w-4" />
                Field &amp; Bag Upgrades
              </div>
              <div className="space-y-2.5">
                {UPGRADES.map((up) => {
                  const lvl = stats.upgrades[up.id] || 0;
                  const isMax = lvl >= up.maxLevel;
                  const cost = getUpgradeCost(up, lvl);
                  const canAfford = stats.cash >= cost && !isMax;

                  return (
                    <div
                      key={up.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/60 p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-100">{up.name}</span>
                          <span className="rounded bg-stone-800 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                            Lv {lvl}/{up.maxLevel}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-stone-400">{up.description}</p>
                        <div className="mt-1.5 text-[11px] text-cyan-300">
                          Current: <span className="font-semibold">{up.unitLabel(lvl)}</span>
                          {!isMax && (
                            <span className="text-stone-400">
                              {' '}
                              → Next:{' '}
                              <span className="text-stone-200">{up.unitLabel(lvl + 1)}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => onBuyUpgrade(up.id, cost, up.maxLevel)}
                        disabled={!canAfford}
                        className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                          isMax
                            ? 'bg-stone-800/80 text-amber-400 border border-amber-500/30 cursor-default'
                            : canAfford
                              ? 'bg-cyan-500 text-stone-950 hover:bg-cyan-400'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAXED' : `$${cost.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Robot Delivery System (Unlimited Sequential Auto-Cart Fleet) */}
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                <Bot className="h-4 w-4" />
                Auto-Cart Delivery Bots ({stats.robotFleet.length} Active)
              </div>
              <div className="space-y-3">
                {stats.robotFleet.map((unit, unitIdx) => {
                  const fleetScale = Math.pow(2, unitIdx);
                  const allMaxed = ROBOT_UPGRADES.every(
                    (up) => (unit[up.id] || 0) >= up.maxLevel,
                  );
                  return (
                    <div
                      key={unitIdx}
                      className="space-y-2 rounded-xl border border-emerald-500/35 bg-emerald-950/15 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-100">
                            Auto-Cart Bot #{unitIdx + 1}
                          </span>
                          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                            {unitIdx === 0 ? `1x Cost (${stats.robotShopDeliveries} cycles)` : `${fleetScale}x Cost`}
                          </span>
                        </div>
                        {allMaxed && (
                          <span className="rounded border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                            MAXED
                          </span>
                        )}
                      </div>

                      {ROBOT_UPGRADES.map((up) => {
                        const lvl = unit[up.id] || 0;
                        const isMax = lvl >= up.maxLevel;
                        const cost = getUpgradeCost(up, lvl, fleetScale);
                        const canAfford = stats.cash >= cost && !isMax;

                        return (
                          <div
                            key={up.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-stone-800 bg-stone-900/70 p-2.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-stone-100">{up.name}</span>
                                <span className="rounded bg-stone-800 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                                  Lv {lvl}/{up.maxLevel}
                                </span>
                              </div>
                              <div className="mt-1 text-[11px] text-emerald-300">
                                Current: <span className="font-semibold">{up.unitLabel(lvl)}</span>
                                {!isMax && (
                                  <span className="text-stone-400">
                                    {' '}
                                    → Next:{' '}
                                    <span className="text-stone-200">{up.unitLabel(lvl + 1)}</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              onClick={() => onBuyRobotUpgrade(up.id, cost, up.maxLevel, unitIdx)}
                              disabled={!canAfford}
                              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                                isMax
                                  ? 'border border-amber-500/30 bg-stone-800/80 text-amber-400 cursor-default'
                                  : canAfford
                                    ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                                    : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                              }`}
                            >
                              {isMax ? 'MAXED' : `$${cost.toLocaleString()}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}

                {(() => {
                  const nextIdx = stats.robotFleet.length;
                  const prevUnit = nextIdx > 0 ? stats.robotFleet[nextIdx - 1] : null;
                  const prevMaxed =
                    !prevUnit ||
                    ROBOT_UPGRADES.every((up) => (prevUnit[up.id] || 0) >= up.maxLevel);
                  const nextCost = Math.round(ROBOT_PURCHASE_COST * Math.pow(2, nextIdx));
                  const canBuyNext = prevMaxed && stats.cash >= nextCost;

                  return (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-3.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-100">
                            {nextIdx === 0
                              ? 'Checkpoint Auto-Cart Bot #1'
                              : `Deploy Auto-Cart Bot #${nextIdx + 1} (${Math.pow(2, nextIdx)}x Upgrades)`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-stone-300">
                          {prevMaxed
                            ? 'Shuttles grain between your sack and the Silo Hopper automatically.'
                            : `Max out all upgrades on Auto-Cart Bot #${nextIdx} first to unlock Bot #${nextIdx + 1}.`}
                        </p>
                      </div>

                      <button
                        onClick={onBuyRobot}
                        disabled={!canBuyNext}
                        className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                          canBuyNext
                            ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                            : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        {!prevMaxed ? 'Max Prev First' : `$${nextCost.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Farmstead Yard & Silo Upgrades */}
            <div>
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <Warehouse className="h-4 w-4" />
                Farmstead &amp; Silo Yard Upgrades
              </div>
              <div className="space-y-2.5">
                {YARD_UPGRADES.map((up) => {
                  const lvl = stats.yardUpgrades[up.id] || 0;
                  const isMax = lvl >= up.maxLevel;
                  const cost = getUpgradeCost(up, lvl);
                  const canAfford = stats.cash >= cost && !isMax;

                  return (
                    <div
                      key={up.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/60 p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-100">{up.name}</span>
                          <span className="rounded bg-stone-800 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                            Lv {lvl}/{up.maxLevel}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-stone-400">{up.description}</p>
                        <div className="mt-1.5 text-[11px] text-amber-300">
                          Current: <span className="font-semibold">{up.unitLabel(lvl)}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onBuyYardUpgrade(up.id)}
                        disabled={!canAfford}
                        className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                          isMax
                            ? 'bg-stone-800/80 text-amber-400 border border-amber-500/30 cursor-default'
                            : canAfford
                              ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                              : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAXED' : `$${cost.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
