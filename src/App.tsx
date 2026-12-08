import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { HUD } from './components/HUD';
import { JournalModal } from './components/JournalModal';
import { MobileControls } from './components/MobileControls';
import { SupplyTerminalModal } from './components/SupplyTerminalModal';
import { ToastFeed } from './components/ToastFeed';
import { CornfieldScene } from './engine/CornfieldScene';
import {
  CharacterId,
  GameStatsSnapshot,
  PovMode,
  RobotUpgradeId,
  ToastItem,
  ToolId,
  UpgradeId,
  YardUpgradeId,
} from './types/game';

const HUD_SCALE_KEY = 'every_last_grain_hud_scale';

const INITIAL_STATS: GameStatsSnapshot = {
  cash: 0,
  totalEarned: 0,
  totalKgSold: 0,
  bagKg: 0,
  bagCapacity: 2.5,
  lotClearedPct: 0,
  currentFieldLevel: 1,
  totalFieldLevels: 20,
  renderedFieldLevels: [1, 2],
  fieldUnlockCost: 250,
  pendingOuterUnlock: false,
  allFieldsCleared: false,
  level: 1,
  xp: 0,
  xpToNext: 40,
  skillPoints: 0,
  characterId: 'classic_farmer',
  equippedTool: 'husker',
  unlockedTools: ['husker'],
  upgrades: { bag: 0, motor: 0, nozzle: 0, contract: 0, boots: 0 },
  yardUpgrades: { grainDryer: 0, turboAuger: 0, coopTruck: 0 },
  hasRobot: false,
  robotUpgrades: { robotSpeed: 0, robotCapacity: 0, robotReturn: 0 },
  robotFleet: [],
  robotStateLabel: 'Standby at Shop',
  robotCarryKg: 0,
  robotTripCount: 0,
  robotShopDeliveries: 0,
  skills: {},
  foundRelicIds: [],
  nearHopper: true,
  nearRelicDistance: null,
  lookingAtCrop: false,
  targetCrop: null,
  feverMult: 1.0,
  feverRemaining: 0,
  activeCrows: 0,
  activeContract: null,
  frenzyCooldown: 0,
  frenzyActive: 0,
  pointerLocked: false,
  isPlaying: false,
  isTouchDevice:
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches ||
      ('ontouchstart' in window && window.innerWidth < 1024)),
  povMode: 'third',
  effectiveKgPerSec: 0.95,
  effectiveRadius: 0.85,
  effectivePricePerKg: 1.0,
};

function readInitialHudScale(): number {
  try {
    const raw = localStorage.getItem(HUD_SCALE_KEY);
    if (!raw) return 0.95;
    const val = parseFloat(raw);
    return Number.isFinite(val) ? Math.max(0.7, Math.min(1.3, val)) : 0.95;
  } catch {
    return 0.95;
  }
}

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CornfieldScene | null>(null);
  const toastIdRef = useRef(1);
  const resumeAfterModalRef = useRef(false);

  const [stats, setStats] = useState<GameStatsSnapshot>(INITIAL_STATS);
  const [modal, setModal] = useState<'shop' | 'journal' | null>(null);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudScale, setHudScale] = useState<number>(readInitialHudScale);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);
  const fullscreenSupported =
    typeof document !== 'undefined' &&
    !isStandalone &&
    Boolean(
      document.fullscreenEnabled ||
        (document as Document & { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled,
    );

  const pushToast = (toast: Omit<ToastItem, 'id'>) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  useEffect(() => {
    if (!mountRef.current) return;
    try {
      const game = new CornfieldScene(mountRef.current, {
        onStatsUpdate: setStats,
        onToast: pushToast,
        onOpenModal: (next) => {
          setModal((prev) => {
            if (prev === next) {
              if (resumeAfterModalRef.current) {
                resumeAfterModalRef.current = false;
                sceneRef.current?.requestPointerLock();
              }
              return null;
            }
            return next;
          });
        },
        onToggleMute: () => {
          const next = !soundEngine.isMuted();
          soundEngine.setMuted(next);
          setMuted(next);
        },
        onContextLostChange: setContextLost,
      });
      sceneRef.current = game;
      return () => {
        game.dispose();
        sceneRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'WebGL could not be initialized on this browser.',
      );
      return undefined;
    }
  }, []);

  useEffect(() => {
    sceneRef.current?.setModalOpen(modal !== null);
  }, [modal]);

  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const closeModal = useCallback(() => {
    setModal(null);
    if (resumeAfterModalRef.current) {
      resumeAfterModalRef.current = false;
      sceneRef.current?.requestPointerLock();
    }
  }, []);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && modal !== null) {
        closeModal();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [modal, closeModal]);

  const handleToggleFullscreen = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };

    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else if (root.requestFullscreen) {
        await root.requestFullscreen();
      } else if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
      } else {
        pushToast({
          title: 'Fullscreen Tip',
          subtitle: 'Use Share → Add to Home Screen on iOS for full-screen play.',
          tone: 'amber',
        });
      }
    } catch {
      pushToast({
        title: 'Fullscreen blocked by browser',
        subtitle: 'Try adding to Home Screen or enabling fullscreen in browser settings.',
        tone: 'amber',
      });
    }
  };

  const handleChangeHudScale = (next: number) => {
    const clamped = Math.round(Math.max(0.7, Math.min(1.3, next)) * 100) / 100;
    setHudScale(clamped);
    try {
      localStorage.setItem(HUD_SCALE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const handleResetLot = () => {
    if (window.confirm('Regrow a fresh cornfield and reset your farm progress?')) {
      sceneRef.current?.resetSave();
    }
  };

  const handleTouchMove = useCallback((x: number, y: number) => {
    sceneRef.current?.setTouchMove(x, y);
  }, []);
  const handleTouchLook = useCallback((dx: number, dy: number) => {
    sceneRef.current?.addTouchLook(dx, dy);
  }, []);
  const handleTouchHarvest = useCallback((active: boolean) => {
    sceneRef.current?.setTouchHarvest(active);
  }, []);
  const handleJump = useCallback(() => {
    sceneRef.current?.triggerJump();
  }, []);
  const handleTriggerFrenzy = useCallback(() => {
    sceneRef.current?.triggerFrenzy();
  }, []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-stone-950">
      <div ref={mountRef} className="h-full w-full touch-none" aria-label="3D Cornfield Viewport" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950 p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-rose-500/40 bg-stone-900 p-6">
            <h1 className="text-lg font-bold text-rose-300">3D Graphics Unavailable</h1>
            <p className="mt-2 text-xs text-stone-300">
              Your browser could not initialize WebGL ({webglError}). Try enabling hardware
              acceleration or opening in Chrome / Safari.
            </p>
          </div>
        </div>
      )}

      {contextLost && !webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/90 p-6 text-center backdrop-blur-sm">
          <div className="max-w-sm rounded-2xl border border-amber-500/40 bg-stone-900 p-6 shadow-2xl">
            <h2 className="text-base font-bold text-amber-300">3D Graphics Paused</h2>
            <p className="mt-2 text-xs text-stone-300">
              Your device temporarily paused WebGL graphics (e.g. after switching apps). Progress is
              saved automatically.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400"
            >
              Restore View
            </button>
          </div>
        </div>
      )}

      {stats.isTouchDevice && stats.isPlaying && modal === null && (
        <MobileControls
          stats={stats}
          hudScale={hudScale}
          onTouchMove={handleTouchMove}
          onTouchLook={handleTouchLook}
          onTouchHarvest={handleTouchHarvest}
          onJump={handleJump}
          onTriggerFrenzy={handleTriggerFrenzy}
        />
      )}

      <HUD
        stats={stats}
        muted={muted}
        isFullscreen={isFullscreen}
        fullscreenSupported={fullscreenSupported}
        hudScale={hudScale}
        modalOpen={modal !== null}
        onEnterField={() => sceneRef.current?.requestPointerLock(stats.isTouchDevice)}
        onExitPlay={() => sceneRef.current?.exitPointerLock()}
        onOpenShop={() => {
          resumeAfterModalRef.current = stats.isPlaying;
          sceneRef.current?.exitPointerLock();
          setModal('shop');
        }}
        onOpenJournal={() => {
          resumeAfterModalRef.current = stats.isPlaying;
          sceneRef.current?.exitPointerLock();
          setModal('journal');
        }}
        onToggleMute={handleToggleMute}
        onToggleFullscreen={handleToggleFullscreen}
        onChangeHudScale={handleChangeHudScale}
        onSellAtHopper={() => sceneRef.current?.sellBagAtHopper()}
        onTriggerFrenzy={() => sceneRef.current?.triggerFrenzy()}
        onResetLot={handleResetLot}
        onSetPov={(mode: PovMode) => sceneRef.current?.setPovMode(mode)}
        onCycleCharacter={() => sceneRef.current?.cycleCharacter()}
      />

      <ToastFeed toasts={toasts} />

      {modal === 'shop' && (
        <SupplyTerminalModal
          stats={stats}
          onClose={closeModal}
          onSelectCharacter={(id: CharacterId) => sceneRef.current?.setCharacter(id)}
          onBuyOrEquipTool={(id: ToolId) => sceneRef.current?.buyOrEquipTool(id)}
          onBuyUpgrade={(id: UpgradeId, cost: number, max: number) =>
            sceneRef.current?.buyUpgrade(id, cost, max)
          }
          onBuyYardUpgrade={(id: YardUpgradeId) => sceneRef.current?.buyYardUpgrade(id)}
          onBuyRobot={() => sceneRef.current?.buyRobot()}
          onBuyRobotUpgrade={(id: RobotUpgradeId, cost: number, max: number, unitIdx?: number) =>
            sceneRef.current?.buyRobotUpgrade(id, cost, max, unitIdx)
          }
        />
      )}

      {modal === 'journal' && (
        <JournalModal
          stats={stats}
          onClose={closeModal}
          onBuySkill={(id, maxRank, costPerRank, req) =>
            sceneRef.current?.buySkill(id, maxRank, costPerRank, req)
          }
          onRespecSkills={() => sceneRef.current?.respecSkills()}
        />
      )}
    </main>
  );
}

export default App;
