import React from 'react';
import { CHARACTER_MAP, TOOL_MAP } from '../data/gameData';
import { GameStatsSnapshot, PovMode } from '../types/game';
import {
  BookOpen,
  Bot,
  Compass,
  Eye,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShoppingBag,
  User,
  Volume2,
  VolumeX,
  Wheat,
  Zap,
} from 'lucide-react';

interface HUDProps {
  stats: GameStatsSnapshot;
  muted: boolean;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  hudScale: number;
  modalOpen: boolean;
  onEnterField: () => void;
  onExitPlay: () => void;
  onOpenShop: () => void;
  onOpenJournal: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onChangeHudScale: (next: number) => void;
  onSellAtHopper: () => void;
  onTriggerFrenzy: () => void;
  onResetLot: () => void;
  onSetPov: (mode: PovMode) => void;
  onCycleCharacter: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  stats,
  muted,
  isFullscreen,
  fullscreenSupported,
  hudScale,
  modalOpen,
  onEnterField,
  onExitPlay,
  onOpenShop,
  onOpenJournal,
  onToggleMute,
  onToggleFullscreen,
  onChangeHudScale,
  onSellAtHopper,
  onTriggerFrenzy,
  onResetLot,
  onSetPov,
  onCycleCharacter,
}) => {
  const tool = TOOL_MAP[stats.equippedTool];
  const bagPct = Math.min(100, (stats.bagKg / Math.max(0.1, stats.bagCapacity)) * 100);
  const bagFull = bagPct >= 99.5;
  const xpPct = Math.min(100, (stats.xp / Math.max(1, stats.xpToNext)) * 100);
  const hasFrenzy = (stats.skills.rep_frenzy || 0) >= 1;

  const cyclePov = () => {
    const next: PovMode =
      stats.povMode === 'first' ? 'third' : stats.povMode === 'third' ? 'second' : 'first';
    onSetPov(next);
  };

  const povShortLabel =
    stats.povMode === 'first' ? '1st' : stats.povMode === 'second' ? '2nd' : '3rd';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between"
      style={{
        paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
        paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
      }}
    >
      {/* Top Row — Sits at z-30 above pause backdrop so buttons stay interactive */}
      <div className={`relative z-30 flex items-start justify-between gap-3 ${modalOpen ? 'hidden' : ''}`}>
        {/* Top-Left Status + Docked Contract */}
        <div className="flex flex-col items-start gap-2">
          {stats.isPlaying ? (
            <div
              style={{ fontSize: `${Math.round(12 * hudScale)}px` }}
              className="pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-xl border border-amber-400/35 bg-stone-950/80 px-3 py-1.5 shadow-xl shadow-black/40 backdrop-blur-md"
            >
              <span className="font-black text-emerald-400">${stats.cash.toFixed(2)}</span>
              <span className="text-stone-600">|</span>
              <span className="flex items-center gap-1 font-semibold text-lime-300">
                <Wheat className="h-3 w-3 shrink-0" />
                {stats.allFieldsCleared
                  ? 'All 20 Cleared!'
                  : `Lot ${stats.currentFieldLevel} • ${stats.lotClearedPct.toFixed(0)}%`}
              </span>
              <span className="text-stone-600">|</span>
              <span className={`font-semibold ${bagFull ? 'text-rose-400 animate-pulse' : 'text-amber-300'}`}>
                {stats.bagKg.toFixed(1)}/{stats.bagCapacity.toFixed(1)} kg
              </span>
              {stats.feverMult > 1.01 && (
                <>
                  <span className="text-stone-600">|</span>
                  <span className="font-black text-yellow-300">
                    FEVER x{stats.feverMult.toFixed(2)}
                  </span>
                </>
              )}
              {stats.hasRobot && <Bot className="h-3.5 w-3.5 text-emerald-300" />}
            </div>
          ) : (
            <div className="pointer-events-auto hidden w-60 rounded-2xl border border-amber-400/35 bg-stone-950/80 p-3 shadow-xl backdrop-blur-md sm:block sm:w-72 sm:p-3.5">
              <div className="flex items-baseline justify-between">
                <div className="text-xl font-black tracking-tight text-emerald-400 sm:text-2xl">
                  ${stats.cash.toFixed(2)}
                </div>
                <div className="text-xs font-semibold text-amber-300">
                  ${stats.effectivePricePerKg.toFixed(2)}/kg
                </div>
              </div>

              <div className="mt-2">
                <div className="flex items-center justify-between text-[11px] font-medium text-stone-300">
                  <span>Level {stats.level}</span>
                  {stats.skillPoints > 0 ? (
                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      {stats.skillPoints} SP {!stats.isTouchDevice ? '[J]' : ''}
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

              <div className="mt-2">
                <div className="flex items-center justify-between text-[11px] font-medium text-stone-300">
                  <span className="flex items-center gap-1">
                    <Wheat className="h-3.5 w-3.5 text-lime-400" />
                    Lot {stats.currentFieldLevel}/{stats.totalFieldLevels}
                  </span>
                  <span className="font-bold text-lime-300">
                    {stats.allFieldsCleared ? '100% Complete!' : `${stats.lotClearedPct.toFixed(1)}%`}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                  <div
                    className="h-full rounded-full bg-lime-400 transition-all duration-300"
                    style={{ width: `${stats.lotClearedPct}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-end text-[10px] text-stone-400">
                  <span>
                    {stats.allFieldsCleared
                      ? 'Master Harvester'
                      : stats.pendingOuterUnlock
                        ? `Need $${stats.fieldUnlockCost}`
                        : `Next Expansion: $${stats.fieldUnlockCost}`}
                  </span>
                </div>
              </div>

              {stats.hasRobot && (
                <div className="mt-2 flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-1 text-[11px]">
                  <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                    <Bot className="h-3.5 w-3.5" />
                    {stats.robotStateLabel}
                  </span>
                  <span className="text-stone-300">#{stats.robotShopDeliveries}</span>
                </div>
              )}
            </div>
          )}

          {stats.isPlaying && (
            <div className="pointer-events-none flex flex-col gap-1.5">
              {stats.activeContract && (
                <div className="w-60 rounded-xl border border-amber-400/45 bg-stone-950/80 px-3 py-2 shadow-xl backdrop-blur-md">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    <span>Order • +${stats.activeContract.rewardCash}</span>
                    <span className="rounded bg-stone-900 px-1.5 py-0.5 text-stone-200">
                      {Math.ceil(stats.activeContract.timeRemaining)}s
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-stone-100">
                    {stats.activeContract.title}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-800">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            (stats.activeContract.progress / Math.max(1, stats.activeContract.target)) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-amber-200">
                      {stats.activeContract.progress}/{stats.activeContract.target}
                    </span>
                  </div>
                </div>
              )}

              {stats.activeCrows > 0 && (
                <div className="w-fit animate-pulse rounded-lg border border-orange-400/60 bg-orange-950/85 px-2.5 py-1 text-[11px] font-bold text-orange-200 shadow-lg backdrop-blur-md">
                  CROW FLOCK ({stats.activeCrows}) — Chase or Slash for Cash!
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Compact Controls */}
        <div className="pointer-events-auto ml-auto flex items-center gap-1.5">
          {/* Compact POV Cycle while playing, full 1st/2nd/3rd bar when paused */}
          {stats.isPlaying ? (
            <button
              type="button"
              onClick={cyclePov}
              title="Switch POV (V)"
              aria-label={`Switch camera point of view (currently ${povShortLabel})`}
              className="flex min-h-[38px] items-center gap-1 rounded-full border border-stone-700/70 bg-stone-950/65 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 shadow-lg backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Eye className="h-3.5 w-3.5" />
              {povShortLabel}
            </button>
          ) : (
            <div className="hidden items-center gap-1 rounded-xl border border-stone-700/70 bg-stone-950/80 p-1 shadow-lg backdrop-blur-md sm:flex">
              <Eye className="mx-1 h-3.5 w-3.5 text-amber-400" />
              {(
                [
                  { id: 'first', label: '1st' },
                  { id: 'second', label: '2nd' },
                  { id: 'third', label: '3rd' },
                ] as { id: PovMode; label: string }[]
              ).map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => onSetPov(opt.id)}
                  className={`rounded-lg px-2 py-1 text-xs font-bold transition ${
                    stats.povMode === opt.id
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onCycleCharacter}
            title="Switch Character (C)"
            aria-label="Switch Character"
            className="flex min-h-[38px] items-center gap-1 rounded-full border border-stone-700/70 bg-stone-950/65 px-2.5 py-1.5 text-[11px] font-bold text-violet-300 shadow-lg backdrop-blur-md hover:border-violet-400"
          >
            <User className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{CHARACTER_MAP[stats.characterId].name}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            title="Supply Shed (B)"
            aria-label="Open Farm Supply Shop"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center gap-1 rounded-full border border-stone-700/70 bg-stone-950/65 p-2 text-xs font-semibold text-stone-100 shadow-lg backdrop-blur-md transition hover:border-amber-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <ShoppingBag className="h-4 w-4 text-amber-400" />
            {!stats.isPlaying && <span className="hidden px-1 sm:inline">Shop</span>}
          </button>

          <button
            type="button"
            onClick={onOpenJournal}
            title="Journal & Skills (J)"
            aria-label="Open Field Journal and Skill Tree"
            className="relative flex min-h-[40px] min-w-[40px] items-center justify-center gap-1 rounded-full border border-stone-700/70 bg-stone-950/65 p-2 text-xs font-semibold text-stone-100 shadow-lg backdrop-blur-md transition hover:border-amber-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <BookOpen className="h-4 w-4 text-cyan-400" />
            {!stats.isPlaying && <span className="hidden px-1 sm:inline">Journal</span>}
            {stats.skillPoints > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-stone-950">
                {stats.skillPoints}
              </span>
            )}
          </button>

          {fullscreenSupported && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-stone-700/70 bg-stone-950/65 p-2 text-stone-200 shadow-lg backdrop-blur-md transition hover:border-amber-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4 text-amber-300" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          )}

          {stats.isPlaying && (
            <button
              type="button"
              onClick={onExitPlay}
              title="Menu / HUD Settings"
              aria-label="Pause game and open menu"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-stone-700/70 bg-stone-950/65 p-2 text-stone-200 shadow-lg backdrop-blur-md transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Pause className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Center Crosshair or Pause/Entry Overlay (z-10 behind top/bottom z-30 bars) */}
      {stats.isPlaying ? (
        <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div
            className={`h-2.5 w-2.5 rounded-full border-2 transition ${
              bagFull
                ? 'border-rose-400 bg-rose-400/30 scale-125'
                : stats.lookingAtCrop
                  ? 'border-amber-300 bg-amber-300/20'
                  : 'border-white/55'
            }`}
          />
        </div>
      ) : (
        !modalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-title"
            className="pointer-events-auto fixed inset-0 z-10 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-4"
          >
            <div className="touch-pan-y max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-400/40 bg-stone-950/92 p-4 text-center shadow-2xl sm:p-6">
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 sm:h-11 sm:w-11">
                <Wheat className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <h1 id="pause-title" className="text-lg font-black tracking-tight text-stone-100 sm:text-2xl">
                Every Last Grain
              </h1>
              <p className="mt-1 text-xs text-stone-300 sm:text-sm">
                Clear 20 progressive 3D cornfields, deploy a delivery robot, and uncover hidden
                relics.
              </p>

              {/* Compact inline mobile stats summary while paused */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-stone-800 bg-stone-900/70 px-3 py-2 text-xs sm:hidden">
                <span className="font-bold text-emerald-400">${stats.cash.toFixed(2)}</span>
                <span className="text-stone-600">•</span>
                <span className="font-semibold text-lime-300">
                  Field {stats.currentFieldLevel}/{stats.totalFieldLevels} ({stats.lotClearedPct.toFixed(0)}%)
                </span>
                <span className="text-stone-600">•</span>
                <span className="font-semibold text-amber-300">Lv {stats.level}</span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onEnterField}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-black text-stone-950 shadow-lg transition hover:bg-amber-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {stats.isTouchDevice ? 'Tap to Enter Cornfield' : 'Click to Enter Cornfield'}
                </button>

                <button
                  type="button"
                  onClick={onOpenShop}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2 text-xs font-bold text-stone-100 hover:border-amber-400/60 sm:hidden"
                >
                  <ShoppingBag className="h-4 w-4 text-amber-400" />
                  Shop
                </button>

                <button
                  type="button"
                  onClick={onOpenJournal}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2 text-xs font-bold text-stone-100 hover:border-cyan-400/60 sm:hidden"
                >
                  <BookOpen className="h-4 w-4 text-cyan-400" />
                  Skills
                </button>

                {fullscreenSupported && (
                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2.5 text-xs font-bold text-stone-200 transition hover:border-amber-400/60"
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="h-4 w-4 text-amber-300" /> Exit Fullscreen
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-4 w-4 text-amber-300" /> Fullscreen
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* HUD & Joystick Size Adjuster + Audio / Reset */}
              <div className="mt-4 rounded-xl border border-stone-800 bg-stone-900/80 p-3 text-left">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-200">
                    HUD &amp; Joystick Size: {Math.round(hudScale * 100)}%
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onChangeHudScale(hudScale - 0.1)}
                      className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-stone-800 p-1.5 text-stone-200 hover:bg-stone-700"
                      aria-label="Decrease HUD size"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeHudScale(1)}
                      className="min-h-[36px] rounded-lg bg-stone-800 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-stone-700"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeHudScale(hudScale + 0.1)}
                      className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-stone-800 p-1.5 text-stone-200 hover:bg-stone-700"
                      aria-label="Increase HUD size"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* POV + Audio + Reset Lot row */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800 pt-2.5">
                  <div className="flex items-center gap-1">
                    {(['first', 'second', 'third'] as PovMode[]).map((m) => (
                      <button
                        type="button"
                        key={m}
                        onClick={() => onSetPov(m)}
                        className={`min-h-[34px] rounded-md px-2.5 py-1 text-[11px] font-bold ${
                          stats.povMode === m
                            ? 'bg-amber-500 text-stone-950'
                            : 'bg-stone-800 text-stone-300'
                        }`}
                      >
                        {m === 'first' ? '1st' : m === 'second' ? '2nd' : '3rd'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className="flex min-h-[34px] items-center gap-1 rounded-md bg-stone-800 px-2.5 py-1 text-[11px] font-semibold text-stone-200"
                    >
                      {muted ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-rose-400" /> Muted
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-emerald-400" /> Sound
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onResetLot}
                      className="flex min-h-[34px] items-center gap-1 rounded-md bg-stone-800 px-2.5 py-1 text-[11px] font-semibold text-rose-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> New Lot
                    </button>
                  </div>
                </div>
              </div>

              {stats.isTouchDevice ? (
                <div className="mt-3 grid grid-cols-2 gap-2 text-left text-[11px] text-stone-300">
                  <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                    <span className="font-bold text-amber-300">Left Stick</span> — Walk / Sprint
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                    <span className="font-bold text-amber-300">Swipe Screen</span> — Look &amp; Aim
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                    <span className="font-bold text-amber-300">Tap / Hold Right</span> — Auto-Cut &amp; Look
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                    <span className="font-bold text-emerald-300">Silo Prompt</span> — Sell Grain
                  </div>
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2 text-left text-[11px] text-stone-300">
                  <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                    <span className="font-bold text-amber-300">WASD + Shift</span> — Walk / Sprint
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                    <span className="font-bold text-amber-300">Left Click / E</span> — Harvest
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                    <span className="font-bold text-emerald-300">F at Silo</span> — Weigh &amp; Sell
                  </div>
                  <div className="rounded-lg bg-stone-900/90 px-2.5 py-1.5">
                    <span className="font-bold text-cyan-300">B / J / V / C / M</span> — Shop / Skills / POV / Hero / Mute
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* Grain Target Bar */}

      {/* Bottom Row — Sits at z-30 above pause backdrop */}
      <div className="relative z-30 flex flex-col items-center gap-2">
        {stats.isPlaying && !modalOpen && stats.targetCrop && (
          <div className="pointer-events-none w-56 rounded-xl border border-stone-600/70 bg-stone-950/80 px-3 py-1.5 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span
                className={
                  stats.targetCrop.kind === 1
                    ? 'text-yellow-300'
                    : stats.targetCrop.kind === 2
                      ? 'text-rose-300'
                      : 'text-lime-300'
                }
              >
                {stats.targetCrop.name}
              </span>
              <span className="text-stone-300">
                {Math.round(
                  (stats.targetCrop.biomass / Math.max(0.1, stats.targetCrop.maxBiomass)) * 100,
                )}
                %
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  stats.targetCrop.kind === 1
                    ? 'bg-yellow-400'
                    : stats.targetCrop.kind === 2
                      ? 'bg-rose-400'
                      : 'bg-lime-400'
                }`}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(
                      100,
                      (stats.targetCrop.biomass / Math.max(0.1, stats.targetCrop.maxBiomass)) * 100,
                    ),
                  )}%`,
                }}
              />
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {stats.nearHopper && stats.bagKg > 0.05 && (
            <button
              type="button"
              onClick={onSellAtHopper}
              className="pointer-events-auto min-h-[40px] animate-pulse rounded-xl border border-emerald-400/60 bg-emerald-500/25 px-4 py-2 text-xs font-bold text-emerald-100 shadow-lg backdrop-blur-md"
            >
              {stats.isTouchDevice ? (
                <span>Tap to Weigh &amp; Sell</span>
              ) : (
                <span>
                  Press <kbd className="mx-1 rounded bg-emerald-950 px-1.5 py-0.5">F</kbd> to Sell
                </span>
              )}{' '}
              {stats.bagKg.toFixed(2)} kg (+$
              {(stats.bagKg * stats.effectivePricePerKg).toFixed(2)})
            </button>
          )}

          {stats.nearRelicDistance !== null && (
            <div className="flex items-center gap-1.5 rounded-full border border-violet-400/50 bg-violet-950/75 px-3 py-1 text-[11px] font-semibold text-violet-200 shadow-lg backdrop-blur-md">
              <Compass className="h-3.5 w-3.5 text-violet-300" />
              Relic ~{stats.nearRelicDistance.toFixed(1)}m
            </div>
          )}
        </div>

        {/* Bottom Tool/Sack Dock: hidden on touch devices while playing */}
        {!(stats.isTouchDevice && stats.isPlaying) && (
          <div className="pointer-events-auto flex w-full max-w-[min(28rem,calc(100vw-1.5rem))] items-center gap-3 rounded-2xl border border-stone-700/50 bg-stone-950/65 px-3.5 py-2 shadow-xl backdrop-blur-md">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: tool.color }}
                />
                <span className="truncate text-xs font-bold text-stone-100">{tool.name}</span>
              </div>
              <div className="text-[10px] text-stone-400">
                {stats.effectiveKgPerSec.toFixed(1)} kg/s • {stats.effectiveRadius.toFixed(1)}m
              </div>
            </div>

            <div className="w-36 sm:w-44">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span className={bagFull ? 'text-rose-400 animate-pulse' : 'text-stone-300'}>
                  {bagFull ? 'SACK FULL' : 'Sack'}
                </span>
                <span className="text-amber-300">
                  {stats.bagKg.toFixed(1)}/{stats.bagCapacity.toFixed(1)} kg
                </span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-stone-800">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    bagFull ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${bagPct}%` }}
                />
              </div>
            </div>

            {hasFrenzy && (
              <button
                onClick={onTriggerFrenzy}
                disabled={stats.frenzyCooldown > 0 || stats.frenzyActive > 0}
                className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  stats.frenzyActive > 0
                    ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                    : stats.frenzyCooldown > 0
                      ? 'border-stone-700 bg-stone-900 text-stone-500'
                      : 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/30'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Zap className="h-3 w-3" />
                  {stats.frenzyActive > 0
                    ? `${Math.ceil(stats.frenzyActive)}s`
                    : stats.frenzyCooldown > 0
                      ? `${Math.ceil(stats.frenzyCooldown)}s`
                      : 'Q'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
