import React from 'react';
import { TOOL_MAP } from '../data/gameData';
import { GameStatsSnapshot, PovMode } from '../types/game';
import {
  BookOpen,
  Bot,
  Compass,
  Eye,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Volume2,
  VolumeX,
  Wheat,
  Zap,
} from 'lucide-react';

interface HUDProps {
  stats: GameStatsSnapshot;
  muted: boolean;
  modalOpen: boolean;
  onEnterField: () => void;
  onExitPlay: () => void;
  onOpenShop: () => void;
  onOpenJournal: () => void;
  onToggleMute: () => void;
  onSellAtHopper: () => void;
  onTriggerFrenzy: () => void;
  onResetLot: () => void;
  onSetPov: (mode: PovMode) => void;
}

export const HUD: React.FC<HUDProps> = ({
  stats,
  muted,
  modalOpen,
  onEnterField,
  onExitPlay,
  onOpenShop,
  onOpenJournal,
  onToggleMute,
  onSellAtHopper,
  onTriggerFrenzy,
  onResetLot,
  onSetPov,
}) => {
  const tool = TOOL_MAP[stats.equippedTool];
  const bagPct = Math.min(100, (stats.bagKg / Math.max(0.1, stats.bagCapacity)) * 100);
  const bagFull = bagPct >= 99.5;
  const xpPct = Math.min(100, (stats.xp / Math.max(1, stats.xpToNext)) * 100);
  const hasFrenzy = (stats.skills.rep_frenzy || 0) >= 1;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left Economy & Progress */}
        <div className="pointer-events-auto w-44 rounded-2xl border border-stone-700/60 bg-stone-950/75 p-2.5 shadow-xl backdrop-blur-md sm:w-72 sm:p-3.5">
          <div className="flex items-baseline justify-between">
            <div className="text-2xl font-black tracking-tight text-emerald-400">
              ${stats.cash.toFixed(2)}
            </div>
            <div className="text-xs font-semibold text-amber-300">
              ${stats.effectivePricePerKg.toFixed(2)}/kg
            </div>
          </div>

          {/* Level & XP */}
          <div className="mt-2">
            <div className="flex items-center justify-between text-[11px] font-medium text-stone-300">
              <span>Level {stats.level}</span>
              {stats.skillPoints > 0 ? (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  {stats.skillPoints} SP Ready [J]
                </span>
              ) : (
                <span className="text-stone-400">
                  {Math.floor(stats.xp)}/{stats.xpToNext} XP
                </span>
              )}
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-200"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          {/* Cornfield Level & Cleared % */}
          <div className="mt-2.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-stone-300">
              <span className="flex items-center gap-1">
                <Wheat className="h-3.5 w-3.5 text-lime-400" />
                Field {stats.currentFieldLevel}/{stats.totalFieldLevels}
              </span>
              <span className="font-bold text-lime-300">{stats.lotClearedPct.toFixed(1)}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className="h-full rounded-full bg-lime-400 transition-all duration-300"
                style={{ width: `${stats.lotClearedPct}%` }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-stone-400">
              <span>Rendered: L{stats.renderedFieldLevels.join(', L')}</span>
              {stats.pendingOuterUnlock ? (
                <span className="font-semibold text-amber-300">
                  Outer Unlock: ${stats.fieldUnlockCost}
                </span>
              ) : (
                <span>Auto-unlock: ${stats.fieldUnlockCost}</span>
              )}
            </div>
          </div>

          {stats.hasRobot && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-1.5 text-[11px]">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <Bot className="h-3.5 w-3.5" />
                {stats.robotStateLabel}
              </span>
              <span className="text-stone-300">#{stats.robotShopDeliveries}</span>
            </div>
          )}
        </div>

        {/* Top-Right Quick Actions & POV Switcher */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          {/* 1st / 2nd / 3rd Person POV Selector */}
          <div className="flex items-center gap-1 rounded-xl border border-stone-700/70 bg-stone-950/80 p-1 shadow-lg backdrop-blur-md">
            <Eye className="mx-1.5 h-3.5 w-3.5 text-amber-400" />
            {(
              [
                { id: 'first', label: '1st', keyHint: '1' },
                { id: 'second', label: '2nd', keyHint: '2' },
                { id: 'third', label: '3rd', keyHint: '3' },
              ] as { id: PovMode; label: string; keyHint: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => onSetPov(opt.id)}
                title={`Switch to ${opt.label}-Person POV (${opt.keyHint})`}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  stats.povMode === opt.id
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <kbd className="mx-1 rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-400">
              V
            </kbd>
          </div>

          <button
            onClick={onOpenShop}
            className="flex items-center gap-1 rounded-xl border border-stone-700/70 bg-stone-950/80 px-2.5 py-2 text-xs font-semibold text-stone-100 shadow-lg backdrop-blur-md transition hover:border-amber-400/60 hover:bg-stone-900 sm:gap-1.5 sm:px-3"
          >
            <ShoppingBag className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">Supply Shed</span>
            <span className="sm:hidden">Shop</span>
            <kbd className="hidden rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300 sm:inline">
              B
            </kbd>
          </button>

          <button
            onClick={onOpenJournal}
            className="relative flex items-center gap-1 rounded-xl border border-stone-700/70 bg-stone-950/80 px-2.5 py-2 text-xs font-semibold text-stone-100 shadow-lg backdrop-blur-md transition hover:border-amber-400/60 hover:bg-stone-900 sm:gap-1.5 sm:px-3"
          >
            <BookOpen className="h-4 w-4 text-cyan-400" />
            <span className="hidden sm:inline">Journal</span>
            <kbd className="hidden rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300 sm:inline">
              J
            </kbd>
            {stats.skillPoints > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-stone-950">
                {stats.skillPoints}
              </span>
            )}
          </button>

          {stats.isTouchDevice && stats.isPlaying && (
            <button
              onClick={onExitPlay}
              title="Pause / Menu"
              className="rounded-xl border border-stone-700/70 bg-stone-950/80 p-2 text-stone-200 shadow-lg backdrop-blur-md"
            >
              <Pause className="h-4 w-4" />
            </button>
          )}

          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            className="rounded-xl border border-stone-700/70 bg-stone-950/80 p-2 text-stone-200 shadow-lg backdrop-blur-md transition hover:border-stone-500 hover:text-white"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            onClick={onResetLot}
            title="Start Fresh Cornfield"
            className="rounded-xl border border-stone-700/70 bg-stone-950/80 p-2 text-stone-300 shadow-lg backdrop-blur-md transition hover:border-rose-500/60 hover:text-rose-300"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center Crosshair or Click/Tap-to-Play Overlay */}
      {stats.isPlaying ? (
        <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div
            className={`h-3 w-3 rounded-full border-2 transition ${
              bagFull
                ? 'border-rose-400 bg-rose-400/30 scale-125'
                : stats.lookingAtCrop
                  ? 'border-amber-300 bg-amber-300/20'
                  : 'border-white/60'
            }`}
          />
        </div>
      ) : (
        !modalOpen && (
          <div className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
            <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-400/40 bg-stone-950/90 p-5 text-center shadow-2xl sm:p-6">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                <Wheat className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-black tracking-tight text-stone-100">
                Every Last Grain
              </h1>
              <p className="mt-1.5 text-sm text-stone-300">
                Clear the towering 3D cornfield down to bare soil, haul your harvest to the Grain
                Silo, and uncover 14 hidden relics.
              </p>

              <button
                onClick={onEnterField}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-black text-stone-950 shadow-lg transition hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" />
                {stats.isTouchDevice ? 'Tap to Enter Cornfield' : 'Click to Enter Cornfield'}
              </button>

              {stats.isTouchDevice ? (
                <div className="mt-5 grid grid-cols-2 gap-2 text-left text-xs text-stone-300">
                  <div className="rounded-lg bg-stone-900/90 px-3 py-2">
                    <span className="font-bold text-amber-300">Left Stick</span> — Walk / Sprint
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-3 py-2">
                    <span className="font-bold text-amber-300">Swipe Screen</span> — Look &amp; Aim
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-3 py-2">
                    <span className="font-bold text-amber-300">Hold Cut</span> — Harvest Corn
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-3 py-2">
                    <span className="font-bold text-emerald-300">Silo Prompt</span> — Sell Grain
                  </div>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-2 text-left text-xs text-stone-300">
                  <div className="rounded-lg bg-stone-900/90 px-3 py-2">
                    <span className="font-bold text-amber-300">WASD + Shift</span> — Walk / Sprint
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-3 py-2">
                    <span className="font-bold text-amber-300">Left Click / E</span> — Harvest Corn
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-3 py-2">
                    <span className="font-bold text-emerald-300">F at Silo</span> — Weigh &amp; Sell
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-3 py-2">
                    <span className="font-bold text-cyan-300">B / J</span> — Shop &amp; Skills
                  </div>
                  <div className="col-span-2 rounded-lg bg-stone-900/90 px-3 py-2 text-center">
                    <span className="font-bold text-amber-300">V or 1 / 2 / 3</span> — Switch 1st /
                    2nd / 3rd Person POV
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* Bottom Row */}
      <div className="flex flex-col items-center gap-2.5">
        {/* Contextual Prompts */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {stats.nearHopper && stats.bagKg > 0.05 && (
            <button
              onClick={onSellAtHopper}
              className="pointer-events-auto animate-pulse rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-200 shadow-lg backdrop-blur-md"
            >
              {stats.isTouchDevice ? (
                <span>Tap to Weigh &amp; Sell</span>
              ) : (
                <span>
                  Press <kbd className="mx-1 rounded bg-emerald-950 px-1.5 py-0.5">F</kbd> to Weigh
                  &amp; Sell
                </span>
              )}{' '}
              {stats.bagKg.toFixed(2)} kg (+$
              {(stats.bagKg * stats.effectivePricePerKg).toFixed(2)})
            </button>
          )}

          {stats.nearRelicDistance !== null && (
            <div className="flex items-center gap-1.5 rounded-xl border border-violet-400/50 bg-violet-950/80 px-3.5 py-1.5 text-xs font-semibold text-violet-200 shadow-lg backdrop-blur-md">
              <Compass className="h-3.5 w-3.5 text-violet-300" />
              Detector Ping: Hidden relic ~{stats.nearRelicDistance.toFixed(1)}m away
            </div>
          )}
        </div>

        {/* Bottom Dock */}
        <div className="pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-2xl border border-stone-700/60 bg-stone-950/80 px-3 py-2.5 shadow-2xl backdrop-blur-md sm:gap-4 sm:px-4 sm:py-3">
          {/* Active Tool */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: tool.color }}
              />
              <span className="truncate text-xs font-bold text-stone-100 sm:text-sm">
                {tool.name}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] text-stone-400 sm:text-[11px]">
              {stats.effectiveKgPerSec.toFixed(2)} kg/s • {stats.effectiveRadius.toFixed(2)}m
            </div>
          </div>

          {/* Bag Gauge */}
          <div className="w-36 sm:w-56">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className={bagFull ? 'text-rose-400 animate-pulse' : 'text-stone-200'}>
                {bagFull ? 'SACK FULL → Return to Silo' : 'Harvest Sack'}
              </span>
              <span className="text-amber-300">
                {stats.bagKg.toFixed(2)} / {stats.bagCapacity.toFixed(1)} kg
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  bagFull ? 'bg-rose-500' : 'bg-amber-400'
                }`}
                style={{ width: `${bagPct}%` }}
              />
            </div>
          </div>

          {/* Frenzy Ability */}
          {hasFrenzy && (
            <button
              onClick={onTriggerFrenzy}
              disabled={stats.frenzyCooldown > 0 || stats.frenzyActive > 0}
              className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                stats.frenzyActive > 0
                  ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                  : stats.frenzyCooldown > 0
                    ? 'border-stone-700 bg-stone-900 text-stone-500'
                    : 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/30'
              }`}
            >
              <span className="flex items-center gap-1">
                <Zap className="h-3.5 w-3.5" />
                {stats.frenzyActive > 0
                  ? `${Math.ceil(stats.frenzyActive)}s`
                  : stats.frenzyCooldown > 0
                    ? `${Math.ceil(stats.frenzyCooldown)}s`
                    : 'Frenzy [Q]'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
