import { useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { HUD } from './components/HUD';
import { JournalModal } from './components/JournalModal';
import { SupplyTerminalModal } from './components/SupplyTerminalModal';
import { ToastFeed } from './components/ToastFeed';
import { CornfieldScene } from './engine/CornfieldScene';
import {
  GameStatsSnapshot,
  PovMode,
  RobotUpgradeId,
  ToastItem,
  ToolId,
  UpgradeId,
} from './types/game';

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
  level: 1,
  xp: 0,
  xpToNext: 40,
  skillPoints: 0,
  equippedTool: 'husker',
  unlockedTools: ['husker'],
  upgrades: { bag: 0, motor: 0, nozzle: 0, contract: 0, boots: 0 },
  hasRobot: false,
  robotUpgrades: { robotSpeed: 0, robotCapacity: 0, robotReturn: 0 },
  robotStateLabel: 'Standby at Shop',
  robotCarryKg: 0,
  robotTripCount: 0,
  robotShopDeliveries: 0,
  skills: {},
  foundRelicIds: [],
  nearHopper: true,
  nearRelicDistance: null,
  lookingAtCrop: false,
  frenzyCooldown: 0,
  frenzyActive: 0,
  pointerLocked: false,
  povMode: 'third',
  effectiveKgPerSec: 0.95,
  effectiveRadius: 0.85,
  effectivePricePerKg: 1.0,
};

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CornfieldScene | null>(null);
  const toastIdRef = useRef(1);

  const [stats, setStats] = useState<GameStatsSnapshot>(INITIAL_STATS);
  const [modal, setModal] = useState<'shop' | 'journal' | null>(null);
  const [muted, setMuted] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = (toast: Omit<ToastItem, 'id'>) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  useEffect(() => {
    if (!mountRef.current) return;
    const game = new CornfieldScene(mountRef.current, {
      onStatsUpdate: setStats,
      onToast: pushToast,
      onOpenModal: (next) => {
        setModal((prev) => (prev === next ? null : next));
      },
    });
    sceneRef.current = game;

    return () => {
      game.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && modal !== null) {
        setModal(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [modal]);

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

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-stone-950">
      <div ref={mountRef} className="h-full w-full" aria-label="3D Cornfield Viewport" />

      <HUD
        stats={stats}
        muted={muted}
        modalOpen={modal !== null}
        onEnterField={() => sceneRef.current?.requestPointerLock()}
        onOpenShop={() => {
          sceneRef.current?.exitPointerLock();
          setModal('shop');
        }}
        onOpenJournal={() => {
          sceneRef.current?.exitPointerLock();
          setModal('journal');
        }}
        onToggleMute={handleToggleMute}
        onSellAtHopper={() => sceneRef.current?.sellBagAtHopper()}
        onTriggerFrenzy={() => sceneRef.current?.triggerFrenzy()}
        onResetLot={handleResetLot}
        onSetPov={(mode: PovMode) => sceneRef.current?.setPovMode(mode)}
      />

      <ToastFeed toasts={toasts} />

      {modal === 'shop' && (
        <SupplyTerminalModal
          stats={stats}
          onClose={() => setModal(null)}
          onBuyOrEquipTool={(id: ToolId) => sceneRef.current?.buyOrEquipTool(id)}
          onBuyUpgrade={(id: UpgradeId, cost: number, max: number) =>
            sceneRef.current?.buyUpgrade(id, cost, max)
          }
          onBuyRobot={() => sceneRef.current?.buyRobot()}
          onBuyRobotUpgrade={(id: RobotUpgradeId, cost: number, max: number) =>
            sceneRef.current?.buyRobotUpgrade(id, cost, max)
          }
        />
      )}

      {modal === 'journal' && (
        <JournalModal
          stats={stats}
          onClose={() => setModal(null)}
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
