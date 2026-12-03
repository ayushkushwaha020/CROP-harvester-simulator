import React, { useRef, useState } from 'react';
import { ArrowUp, Scissors, Zap } from 'lucide-react';
import { GameStatsSnapshot } from '../types/game';

interface MobileControlsProps {
  stats: GameStatsSnapshot;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchHarvest: (active: boolean) => void;
  onJump: () => void;
  onTriggerFrenzy: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  stats,
  onTouchMove,
  onTouchLook,
  onTouchHarvest,
  onJump,
  onTriggerFrenzy,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [harvestHeld, setHarvestHeld] = useState(false);

  const stickTouchId = useRef<number | null>(null);
  const stickCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const MAX_RADIUS = 40;
  const hasFrenzy = (stats.skills.rep_frenzy || 0) >= 1;

  // Virtual Joystick handlers
  const handleStickStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    stickTouchId.current = touch.identifier;
    stickCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateStick(touch.clientX, touch.clientY);
  };

  const handleStickMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === stickTouchId.current) {
        updateStick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleStickEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === stickTouchId.current) {
        stickTouchId.current = null;
        setKnobOffset({ x: 0, y: 0 });
        onTouchMove(0, 0);
        break;
      }
    }
  };

  const updateStick = (cx: number, cy: number) => {
    const dx = cx - stickCenter.current.x;
    const dy = cy - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(MAX_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ny = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: nx, y: ny });
    // Screen Y down = move backward (-Y in forward axis)
    onTouchMove(nx / MAX_RADIUS, -ny / MAX_RADIUS);
  };

  // Full-screen Touch Look handlers (behind HUD buttons)
  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    lookTouchId.current = touch.identifier;
    lastLookPos.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lastLookPos.current.x;
        const dy = t.clientY - lastLookPos.current.y;
        lastLookPos.current = { x: t.clientX, y: t.clientY };
        onTouchLook(dx, dy);
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
        break;
      }
    }
  };

  return (
    <>
      {/* Open touch-look surface across the viewport */}
      <div
        className="fixed inset-0 z-10 touch-none"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Left Virtual Movement Joystick */}
      <div
        className="fixed bottom-24 left-4 z-30 flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-amber-400/40 bg-stone-950/45 backdrop-blur-sm"
        onTouchStart={handleStickStart}
        onTouchMove={handleStickMove}
        onTouchEnd={handleStickEnd}
        onTouchCancel={handleStickEnd}
      >
        <div
          className="h-12 w-12 rounded-full border border-amber-300/80 bg-amber-400/75 shadow-lg"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Action Buttons */}
      <div className="fixed right-4 bottom-24 z-30 flex touch-none flex-col items-end gap-3">
        <div className="flex items-center gap-2.5">
          {hasFrenzy && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                onTriggerFrenzy();
              }}
              disabled={stats.frenzyCooldown > 0 || stats.frenzyActive > 0}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-cyan-400/60 bg-cyan-950/80 text-cyan-300 shadow-lg backdrop-blur-sm active:scale-95"
            >
              <Zap className="h-5 w-5" />
            </button>
          )}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-stone-500/60 bg-stone-900/80 text-stone-100 shadow-lg backdrop-blur-sm active:scale-95"
            aria-label="Jump"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          onTouchStart={(e) => {
            e.stopPropagation();
            setHarvestHeld(true);
            onTouchHarvest(true);
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            setHarvestHeld(false);
            onTouchHarvest(false);
          }}
          onTouchCancel={(e) => {
            e.stopPropagation();
            setHarvestHeld(false);
            onTouchHarvest(false);
          }}
          className={`flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 font-black shadow-2xl backdrop-blur-sm transition active:scale-95 ${
            harvestHeld
              ? 'border-amber-200 bg-amber-400 text-stone-950'
              : 'border-amber-400/70 bg-amber-500/80 text-stone-950'
          }`}
        >
          <Scissors className="h-6 w-6" />
          <span className="mt-0.5 text-[10px] uppercase tracking-wider">Cut</span>
        </button>
      </div>
    </>
  );
};
