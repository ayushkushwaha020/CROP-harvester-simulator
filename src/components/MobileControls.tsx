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
  const [autoCut, setAutoCut] = useState(false);
  const [holdCut, setHoldCut] = useState(false);

  const stickTouchId = useRef<number | null>(null);
  const stickCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const lookTouchId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookStartPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookStartTime = useRef<number>(0);
  const lookMovedDist = useRef<number>(0);
  const lookIsRightHalf = useRef<boolean>(false);
  const autoCutRef = useRef<boolean>(false);
  const holdCutRef = useRef<boolean>(false);
  const lastRightTapTime = useRef<number>(0);

  const onTouchMoveRef = useRef(onTouchMove);
  const onTouchHarvestRef = useRef(onTouchHarvest);
  onTouchMoveRef.current = onTouchMove;
  onTouchHarvestRef.current = onTouchHarvest;

  useEffect(() => {
    return () => {
      onTouchMoveRef.current(0, 0);
      onTouchHarvestRef.current(false);
    };
  }, []);

  const baseSize = Math.round(104 * hudScale);
  const knobSize = Math.round(42 * hudScale);
  const maxRadius = Math.round(36 * hudScale);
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

  // Full-screen Touch Look + Right-Half Tap/Hold Auto-Cut
  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    lookTouchId.current = touch.identifier;
    lastLookPos.current = { x: touch.clientX, y: touch.clientY };
    lookStartPos.current = { x: touch.clientX, y: touch.clientY };
    lookStartTime.current = performance.now();
    lookMovedDist.current = 0;

    const isRight = touch.clientX >= window.innerWidth * 0.5;
    lookIsRightHalf.current = isRight;
    if (isRight) {
      holdCutRef.current = true;
      setHoldCut(true);
      onTouchHarvestRef.current(true);
    }
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lastLookPos.current.x;
        const dy = t.clientY - lastLookPos.current.y;
        lookMovedDist.current = Math.max(
          lookMovedDist.current,
          Math.hypot(t.clientX - lookStartPos.current.x, t.clientY - lookStartPos.current.y),
        );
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
        const now = performance.now();
        const elapsed = now - lookStartTime.current;
        const isTap = lookMovedDist.current < 14 && elapsed < 280;

        if (lookIsRightHalf.current && isTap) {
          // Double-tap keeps auto-cut ON; only a deliberate single tap (>400ms later) toggles it OFF
          const isDoubleTap = now - lastRightTapTime.current < 400;
          lastRightTapTime.current = now;
          const next = isDoubleTap ? true : !autoCutRef.current;
          autoCutRef.current = next;
          holdCutRef.current = false;
          setAutoCut(next);
          setHoldCut(false);
          onTouchHarvestRef.current(next);
        } else {
          holdCutRef.current = false;
          setHoldCut(false);
          onTouchHarvestRef.current(autoCutRef.current);
        }
        lookIsRightHalf.current = false;
        break;
      }
    }
  };

  const isCuttingActive = autoCut || holdCut;

  return (
    <>
      {/* Open touch-look & right-half tap/hold cut surface across the viewport */}
      <div
        className="fixed inset-0 z-10 touch-none"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Subtle cutting status indicator (tappable to stop auto-cut) */}
      {isCuttingActive && (
        <button
          type="button"
          onTouchStart={(e) => {
            e.stopPropagation();
            autoCutRef.current = false;
            holdCutRef.current = false;
            setAutoCut(false);
            setHoldCut(false);
            onTouchHarvestRef.current(false);
          }}
          onClick={() => {
            autoCutRef.current = false;
            holdCutRef.current = false;
            setAutoCut(false);
            setHoldCut(false);
            onTouchHarvestRef.current(false);
          }}
          className="pointer-events-auto fixed z-20 flex items-center gap-1 rounded-full border border-amber-400/50 bg-stone-950/70 px-2.5 py-1 text-[10px] font-bold text-amber-300 backdrop-blur-sm"
          style={{
            right: 'max(1rem, env(safe-area-inset-right))',
            top: 'max(4rem, calc(env(safe-area-inset-top) + 3.2rem))',
          }}
        >
          <Scissors className="h-3 w-3" />
          {autoCut ? 'AUTO-CUT (TAP TO STOP)' : 'CUTTING'}
        </button>
      )}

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

      {/* Compact Right Action Buttons (Jump + Frenzy; Cut button removed) */}
      <div
        className="fixed z-30 flex touch-none items-center gap-2"
        style={{
          right: 'max(1rem, env(safe-area-inset-right))',
          bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
        }}
      >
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
    </>
  );
};
