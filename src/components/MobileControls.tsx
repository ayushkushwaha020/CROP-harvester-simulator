import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Scissors, Zap } from 'lucide-react';
import { GameStatsSnapshot } from '../types/game';

interface MobileControlsProps {
  stats: GameStatsSnapshot;
  hudScale: number;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchHarvest: (active: boolean) => void;
  onJump: () => void;
  onTriggerFrenzy: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  stats,
  hudScale,
  onTouchMove,
  onTouchLook,
  onTouchHarvest,
  onJump,
  onTriggerFrenzy,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [harvestHeld, setHarvestHeld] = useState(false);

  const stickTouchId = useRef<number | null>(null);
  const stickCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const cutTouchId = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      onTouchMove(0, 0);
      onTouchHarvest(false);
    };
  }, [onTouchMove, onTouchHarvest]);

  const baseSize = Math.round(104 * hudScale);
  const knobSize = Math.round(42 * hudScale);
  const maxRadius = Math.round(36 * hudScale);
  const cutSize = Math.max(56, Math.round(70 * hudScale));
  const subBtnSize = Math.max(44, Math.round(44 * hudScale));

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
    setStickActive(true);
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
        setStickActive(false);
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
    const clamped = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ny = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: nx, y: ny });
    onTouchMove(nx / maxRadius, -ny / maxRadius);
  };

  // Full-screen Touch Look handlers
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
        className={`fixed z-30 flex touch-none items-center justify-center rounded-full border-2 border-amber-400/45 bg-stone-950/35 backdrop-blur-[2px] transition-opacity ${
          stickActive ? 'opacity-95' : 'opacity-65'
        }`}
        style={{
          width: `${baseSize}px`,
          height: `${baseSize}px`,
          bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
          left: 'max(1rem, env(safe-area-inset-left))',
        }}
        onTouchStart={handleStickStart}
        onTouchMove={handleStickMove}
        onTouchEnd={handleStickEnd}
        onTouchCancel={handleStickEnd}
      >
        <div
          className="rounded-full border border-amber-200/80 bg-amber-400/80 shadow-lg"
          style={{
            width: `${knobSize}px`,
            height: `${knobSize}px`,
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Action Buttons */}
      <div
        className="fixed z-30 flex touch-none flex-col items-end gap-2.5"
        style={{
          right: 'max(1rem, env(safe-area-inset-right))',
          bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="flex items-center gap-2">
          {hasFrenzy && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                onTriggerFrenzy();
              }}
              disabled={stats.frenzyCooldown > 0 || stats.frenzyActive > 0}
              style={{ width: `${subBtnSize}px`, height: `${subBtnSize}px` }}
              className="flex items-center justify-center rounded-full border border-cyan-400/60 bg-cyan-950/70 text-cyan-300 opacity-80 shadow-lg backdrop-blur-sm active:scale-95 active:opacity-100"
              aria-label="Frenzy"
            >
              <Zap className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onJump();
            }}
            style={{ width: `${subBtnSize}px`, height: `${subBtnSize}px` }}
            className="flex items-center justify-center rounded-full border border-stone-400/50 bg-stone-900/65 text-stone-100 opacity-75 shadow-lg backdrop-blur-sm active:scale-95 active:opacity-100"
            aria-label="Jump"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          aria-label="Hold to harvest corn"
          onTouchStart={(e) => {
            e.stopPropagation();
            if (cutTouchId.current !== null) return;
            const t = e.changedTouches[0];
            if (!t) return;
            cutTouchId.current = t.identifier;
            setHarvestHeld(true);
            onTouchHarvest(true);
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            for (let i = 0; i < e.changedTouches.length; i++) {
              if (e.changedTouches[i].identifier === cutTouchId.current) {
                cutTouchId.current = null;
                setHarvestHeld(false);
                onTouchHarvest(false);
                break;
              }
            }
          }}
          onTouchCancel={(e) => {
            e.stopPropagation();
            for (let i = 0; i < e.changedTouches.length; i++) {
              if (e.changedTouches[i].identifier === cutTouchId.current) {
                cutTouchId.current = null;
                setHarvestHeld(false);
                onTouchHarvest(false);
                break;
              }
            }
          }}
          style={{ width: `${cutSize}px`, height: `${cutSize}px` }}
          className={`flex flex-col items-center justify-center rounded-full border-2 font-black shadow-2xl backdrop-blur-sm transition active:scale-95 ${
            harvestHeld
              ? 'border-amber-100 bg-amber-400 text-stone-950 opacity-100'
              : 'border-amber-300/75 bg-amber-500/70 text-stone-950 opacity-80'
          }`}
        >
          <Scissors className="h-5 w-5" />
          <span className="mt-0.5 text-[9px] uppercase tracking-wider">Cut</span>
        </button>
      </div>
    </>
  );
};
