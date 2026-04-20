import {
  useRef,
  useCallback,
  useEffect,
  useMemo,
  lazy,
  Suspense,
  useState,
} from "react";
import { useGameState } from "./hooks/useGameState";
import { useKeyboard } from "./hooks/useKeyboard";
import { StartScreen } from "./ui/StartScreen";
import { LoadingScreen } from "./ui/LoadingScreen";
import { HUD } from "./ui/HUD";
import { GameOverScreen } from "./ui/GameOverScreen";
import { SettingsModal } from "./ui/SettingsModal";
import {
  STATUS_FINISHED,
  ACTION_PROTECT,
  ACTION_SHOOT,
  ACTION_RELOAD,
  type ActionType,
} from "@client/types";
import { TalkLogic } from "./game/TalkLogic";

const Arena = lazy(() =>
  import("./scene/components/Arena").then((m) => ({ default: m.Arena })),
);

const NAMES = ["YOU", "BOT-A", "BOT-B", "BOT-C"];
const RPC = "https://api.devnet.solana.com";

let _GameManager: typeof import("./game/GameManager").GameManager | null = null;
let _loadKeypairFromIdJson:
  | typeof import("./game/BurnerWallet").loadKeypairFromIdJson
  | null = null;
let _KpWallet: typeof import("./game/BurnerWallet").KpWallet | null = null;

async function loadSolanaModules() {
  if (_GameManager) return;
  const [
    { Connection, Keypair },
    anchor,
    { GameManager },
    { KpWallet, loadKeypairFromIdJson },
  ] = await Promise.all([
    import("@solana/web3.js"),
    import("@coral-xyz/anchor"),
    import("./game/GameManager"),
    import("./game/BurnerWallet"),
  ]);
  _GameManager = GameManager;
  _KpWallet = KpWallet;
  _loadKeypairFromIdJson = loadKeypairFromIdJson;
  (globalThis as any).__solana = { Connection, Keypair, anchor };
}

function createGameManager(kp: any): any {
  const { Connection, anchor } = (globalThis as any).__solana;
  const conn = new Connection(RPC, "confirmed");
  const wallet = new _KpWallet!(kp);
  const provider = new anchor.AnchorProvider(conn, wallet, {
    commitment: "confirmed",
  });
  return new _GameManager!(kp, provider);
}

import { TALK_DURATION, AUDIO_DELAY } from "./scene/utils/constants";
import { PlayAudio } from "./game/PlayAudio";

// Timeout references to clear talk bubbles
const talkTimeouts: Record<number, NodeJS.Timeout> = {};

export function App() {
  const phase = useGameState((s) => s.phase);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const gameRef = useRef<any>(null);
  const keypairRef = useRef<any>(null);
  const talkLogic = useMemo(() => new TalkLogic(), []);
  const walletAddress = useGameState((s) => s.walletAddress);
  const walletBalance = useGameState((s) => s.walletBalance);

  // Load wallet from id.json on mount
  useEffect(() => {
    loadSolanaModules()
      .then(async () => {
        const kp = await _loadKeypairFromIdJson!();
        keypairRef.current = kp;
        gameRef.current = createGameManager(kp);
        useGameState.getState().setWallet(kp.publicKey.toBase58(), 0);

        const { Connection } = (globalThis as any).__solana;
        const conn = new Connection(RPC, "confirmed");
        const bal = await conn.getBalance(kp.publicKey);
        useGameState.getState().setWallet(kp.publicKey.toBase58(), bal / 1e9);
      })
      .catch((err) => {
        console.error("Failed to load id.json:", err);
        useGameState
          .getState()
          .setError(
            "Could not load wallet. Copy ~/.config/solana/id.json to app/public/id.json",
          );
      });
  }, []);

  const handleStart = useCallback(async () => {
    const gm = gameRef.current;
    if (!gm) return;

    const store = useGameState.getState();
    store.setPhase("setup");

    try {
      await gm.setup((msg: string) => {
        useGameState.getState().setSetupProgress(msg);
      });

      const state = await gm.fetchState();
      const s = useGameState.getState();
      s.updatePlayersFromState(
        state.aliveMask,
        state.bullets,
        state.mirrors,
        state.hitsReceived,
        state.protectLock,
      );
      s.setTurn(state.turn);
      s.setSelectedTarget(2);
      s.setPhase("playing");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      useGameState.getState().setError(msg);
      console.error("Setup failed:", err);
    }
  }, []);

  const handleAction = useCallback(
    async (action: ActionType, target: number) => {
      const gm = gameRef.current;
      if (!gm) return;

      const store = useGameState.getState();
      if (store.phase !== "playing") return;

      // Sound Logic & Pre-checks
      if (action === ACTION_SHOOT) {
        const player = store.players[0]; // Active player
        if (player.bullets === 0) {
          PlayAudio.getInstance().empty();
          return;
        } else {
          PlayAudio.getInstance().ui();
        }
      } else {
        PlayAudio.getInstance().ui();
      }

      store.setPhase("processing");

      try {
        const result = await gm.executeTurn(
          action,
          target,
          store.players.map((p) => p.stats),
        );
        const s = useGameState.getState();
        s.clearAllTalk();

        s.setLastTurnResult(result);

        const hasShooting = result.actions.some(
          (a: any) => a?.action === ACTION_SHOOT,
        );

        if (hasShooting) {
          // 1. Crouch (Protect)
          result.actions.forEach((a: any, seat: number) => {
            if (a?.action === ACTION_PROTECT) {
              s.triggerAnimation(seat, "Crouch");
            }
          });
          await new Promise((r) => setTimeout(r, 200));

          // 2. Shoot
          result.actions.forEach((a: any, i: number) => {
            if (a && a.action === ACTION_SHOOT) {
              s.triggerAnimation(i, "Shoot", a.target);
            }
          });

          // SFX: Shoot & Hurt - Delay 300ms (Half-animation)
          const shooters: number[] = [];
          const victims: number[] = [];
          result.actions.forEach((a: any, seat: number) => {
            if (a?.action === ACTION_SHOOT) {
              shooters.push(seat);
              const target = a.target;
              const targetDead = result.deaths.includes(target);
              const targetAction = result.actions[target];
              const targetProtected = targetAction?.action === ACTION_PROTECT;

              // If hit and NOT dead (dead handled in step 3), play hurt
              if (!targetDead && !targetProtected) {
                victims.push(target);
              }
            }
          });

          shooters.forEach((seat, i) => {
            const delay = 300 + i * AUDIO_DELAY;
            PlayAudio.getInstance().shoot(delay);

            // Muzzle Flash
            setTimeout(() => {
              s.setShootFlash(seat, true);
              setTimeout(() => s.setShootFlash(seat, false), 100);
            }, delay);
          });

          victims.forEach((seat, i) =>
            PlayAudio.getInstance().hurt(300 + i * AUDIO_DELAY),
          );

          // Talk: Shoot Phase (Success, Fail, Hurt) - Delay 300ms
          setTimeout(() => {
            const events = talkLogic.getShootPhaseEvents(result);
            Object.entries(events).forEach(([seat, msg]) => {
              if (msg) showTalk(Number(seat), msg);
            });
          }, 300);

          await new Promise((r) => setTimeout(r, 600));

          // 3. Die / Uncrouch
          result.deaths.forEach((seat: number, i: number) => {
            s.triggerAnimation(seat, "Die");
            // SFX: Death (Start) & Fall (End ~800ms)
            PlayAudio.getInstance().death(i * AUDIO_DELAY);
            PlayAudio.getInstance().fall(800 + i * AUDIO_DELAY);
          });
          result.actions.forEach((a: any, seat: number) => {
            if (a?.action === ACTION_PROTECT && !result.deaths.includes(seat)) {
              s.triggerAnimation(seat, "Uncrouch");
            }
          });

          // Talk: Die / Uncrouch Phase (Die, Hide Success, Hide Fail) - Instant
          const dieEvents = talkLogic.getDieUncrouchPhaseEvents(result);
          Object.entries(dieEvents).forEach(([seat, msg]) => {
            if (msg) showTalk(Number(seat), msg);
          });

          await new Promise((r) => setTimeout(r, 400));

          // 4. Reload
          const reloaders = result.actions
            .map((a: any, i: number) => ({ a, i }))
            .filter(
              (x: any) =>
                x.a?.action === ACTION_RELOAD && !result.deaths.includes(x.i),
            );

          // SFX: Reload
          reloaders.forEach(({ i }: any, idx: number) => {
            PlayAudio.getInstance().reload(idx * AUDIO_DELAY);
          });

          if (reloaders.length > 0) {
            reloaders.forEach(({ i }: any) => s.triggerAnimation(i, "Reload"));

            // Talk: Reload Phase - Instant
            const reloadEvents = talkLogic.getReloadPhaseEvents(result);
            Object.entries(reloadEvents).forEach(([seat, msg]) => {
              if (msg) showTalk(Number(seat), msg);
            });

            await new Promise((r) => setTimeout(r, 1290));
            reloaders.forEach(({ i }: any) =>
              s.triggerAnimation(i, "Reload_end"),
            );
            await new Promise((r) => setTimeout(r, 760));
          }
        } else {
          // Concurrent logic (No shooting)
          const reloaders = result.actions
            .map((a: any, i: number) => ({ a, i }))
            .filter((x: any) => x.a?.action === ACTION_RELOAD);

          // SFX: Reload (Concurrent case)
          reloaders.forEach(({ i }: any, idx: number) => {
            PlayAudio.getInstance().reload(idx * AUDIO_DELAY);
          });

          const crouchers = result.actions
            .map((a: any, i: number) => ({ a, i }))
            .filter((x: any) => x.a?.action === ACTION_PROTECT);

          // Trigger Start: Crouch & Reload
          crouchers.forEach(({ i }: any) => s.triggerAnimation(i, "Crouch"));
          reloaders.forEach(({ i }: any) => s.triggerAnimation(i, "Reload"));

          if (reloaders.length > 0) {
            await new Promise((r) => setTimeout(r, 1290));
          } else if (crouchers.length > 0) {
            await new Promise((r) => setTimeout(r, 200));
          } else {
            await new Promise((r) => setTimeout(r, 500));
          }

          // Trigger End: Uncrouch & Reload End
          crouchers.forEach(({ i }: any) => s.triggerAnimation(i, "Uncrouch"));
          reloaders.forEach(({ i }: any) =>
            s.triggerAnimation(i, "Reload_end"),
          );

          if (reloaders.length > 0) {
            await new Promise((r) => setTimeout(r, 760));
          } else if (crouchers.length > 0) {
            await new Promise((r) => setTimeout(r, 250));
          } else {
            await new Promise((r) => setTimeout(r, 500));
          }
        }

        // 5. Idle logic: Everyone alive goes back to Idle
        for (let i = 0; i < 4; i++) {
          const isAlive = (result.newState.aliveMask & (1 << i)) !== 0;
          if (isAlive) {
            s.triggerAnimation(i, "Idle");
          }
        }

        s.updatePlayersFromState(
          result.newState.aliveMask,
          result.newState.bullets,
          result.newState.mirrors,
          result.newState.hitsReceived,
          result.newState.protectLock,
        );
        s.setTurn(result.newState.turn);

        if (result.newState.status === STATUS_FINISHED) {
          s.setPhase("turn-result");
          setTimeout(() => {
            const gs = useGameState.getState();
            if (result.newState.winnerCount === 0) {
              gs.setWinner(null);
            } else {
              const winnerKey = result.newState.winners[0];
              if (winnerKey.equals(gm.humanPubkey)) {
                gs.setWinner("YOU");
                PlayAudio.getInstance().victory();
              } else {
                for (let i = 1; i < 4; i++) {
                  if (gs.players[i] && result.newState.aliveMask & (1 << i)) {
                    gs.setWinner(NAMES[i]);
                    break;
                  }
                }
              }
            }
            gs.setPhase("game-over");
          }, 2000);
        } else {
          s.setPhase("turn-result");

          // Auto-target valid enemy only if current target is dead
          const currentTarget = s.players[s.selectedTarget];
          if (!currentTarget || !currentTarget.alive) {
            const enemies = s.players.filter((p) => p.seat > 0 && p.alive);
            if (enemies.length > 0) {
              s.setSelectedTarget(enemies[0].seat);
            }
          }

          setTimeout(() => {
            useGameState.getState().setPhase("playing");
          }, 1500);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error("Turn failed:", err);
        useGameState.getState().setError(msg);
        useGameState.getState().setPhase("playing");
      }
    },
    [],
  );

  const handlePlayAgain = useCallback(async () => {
    const gm = gameRef.current;
    if (!gm) return;

    // Stop music and reset cursor
    const audio = PlayAudio.getInstance();
    audio.stopMusic();

    useGameState.getState().setPhase("cleanup");
    try {
      await gm.cleanup();
    } catch (err) {
      console.error("Cleanup failed:", err);
    }

    const kp = keypairRef.current!;
    gameRef.current = createGameManager(kp);

    useGameState.getState().reset();
    const { Connection } = (globalThis as any).__solana;
    const conn = new Connection(RPC, "confirmed");
    const bal = await conn.getBalance(kp.publicKey);
    // Re-set wallet after reset() which might have cleared it (if I update reset to clear everything)
    useGameState.getState().setWallet(kp.publicKey.toBase58(), bal / 1e9);
  }, []);

  useKeyboard(handleAction);

  const renderPhase = useMemo(() => {
    switch (phase) {
      case "landing":
        return <StartScreen onStart={handleStart} />;
      case "setup":
      case "funding":
        return <LoadingScreen />;
      case "playing":
      case "processing":
      case "turn-result":
        return <HUD handleAction={handleAction} />;
      case "game-over":
      case "cleanup":
        return <GameOverScreen onPlayAgain={handlePlayAgain} />;
    }
  }, [phase]);

  const showTalk = (seat: number, msg: string) => {
    const s = useGameState.getState();
    s.setTalk(seat, msg);

    // Clear existing timeout if any
    if (talkTimeouts[seat]) clearTimeout(talkTimeouts[seat]);

    // Set new timeout to clear message
    talkTimeouts[seat] = setTimeout(() => {
      s.setTalk(seat, null);
      delete talkTimeouts[seat];
    }, TALK_DURATION);
  };

  return (
    <div style={{ width: "100vw", height: "100vh", position: "relative" }}>
      <Suspense fallback={null}>
        <Arena />
      </Suspense>
      {renderPhase}

      {/* Settings Button */}
      {/* bg-[#1a120b]/80 border-2 border-[#5d4632] hover:bg-[#2a1f16] */}
      <button
        onClick={() => {
          PlayAudio.getInstance().ui();
          setIsSettingsOpen(true);
        }}
        title="Settings"
        className="absolute top-7 right-2 sm:top-8 sm:right-4 z-20 group flex gap-2 text-[#e8dcc0] sm:!p-2 rounded-lg cursor-pointer"
      >
        <div className="hidden sm:flex font-bronco text-lg flex-col items-start">
          <div>
            {walletAddress
              ? `${walletAddress.slice(0, 8)}...${walletAddress.slice(-6)}`
              : "Loading..."}
          </div>
          <div>{walletBalance.toFixed(4)} SOL</div>
        </div>
        <div className=" rounded-full w-12 h-12 flex items-center justify-center transition-transform group-hover:scale-115 group-active:scale-95">
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
            <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.44.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.57 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
          </svg>
        </div>
      </button>

      {isSettingsOpen && (
        <SettingsModal
          onClose={() => {
            PlayAudio.getInstance().ui();
            setIsSettingsOpen(false);
          }}
        />
      )}
    </div>
  );
}
