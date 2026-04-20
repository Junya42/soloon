import { create } from "zustand";
import type { TurnResult } from "../game/GameManager";

export type GamePhase =
  | "landing"
  | "funding"
  | "setup"
  | "playing"
  | "processing"
  | "turn-result"
  | "game-over"
  | "cleanup";

import type { ActionType } from "@client/types";

export interface PlayerStats {
  protectPercent: number;
  reloadPercent: number;
  shootPercent: number;
  consecutiveHides: number;
  lastTargets: number[];
  actionHistory: ActionType[];
}

export interface PlayerState {
  seat: number;
  name: string;
  alive: boolean;
  bullets: number;
  mirrors: number;
  hitsReceived: number;
  protectLock: number;
  stats: PlayerStats;
}

const NAMES = ["YOU", "BOT-A", "BOT-B", "BOT-C"];

function defaultPlayers(): PlayerState[] {
  return NAMES.map((name, i) => ({
    seat: i,
    name,
    alive: true,
    bullets: 1,
    mirrors: 1,
    hitsReceived: 0,
    protectLock: 0,
    stats: {
      protectPercent: 0,
      reloadPercent: 0,
      shootPercent: 0,
      consecutiveHides: 0,
      lastTargets: [],
      actionHistory: [],
    },
  }));
}

interface GameStore {
  phase: GamePhase;
  setupProgress: string;
  turn: number;
  players: PlayerState[];
  selectedTarget: number;
  lastTurnResult: TurnResult | null;
  winner: string | null;
  walletAddress: string;
  walletBalance: number;
  errorMessage: string | null;
  cameraMode: "smart" | "static";
  triggerMap: Record<
    number,
    { animation: string; id: number; targetSeat?: number }
  >;
  talkMap: Record<number, string | null>;
  // seat -> boolean
  shootFlash: Record<number, boolean>;
  gameResetCount: number;

  setPhase: (phase: GamePhase) => void;
  setCameraMode: (mode: "smart" | "static") => void;
  setSetupProgress: (msg: string) => void;
  setTurn: (turn: number) => void;
  setPlayers: (players: PlayerState[]) => void;
  updatePlayersFromState: (
    aliveMask: number,
    bullets: number[],
    mirrors: number[],
    hitsReceived: number[],
    protectLock: number[],
  ) => void;
  setSelectedTarget: (seat: number) => void;
  cycleTargetLeft: () => void;
  cycleTargetRight: () => void;
  setLastTurnResult: (result: TurnResult | null) => void;
  setWinner: (name: string | null) => void;
  setWallet: (address: string, balance: number) => void;
  setError: (msg: string | null) => void;
  triggerAnimation: (
    seat: number,
    animation: string,
    targetSeat?: number,
  ) => void;
  setTalk: (seat: number, message: string | null) => void;
  setShootFlash: (seat: number, active: boolean) => void;
  clearAllTalk: () => void;
  reset: () => void;
}

function getAliveEnemies(players: PlayerState[]): number[] {
  return players.filter((p) => p.seat > 0 && p.alive).map((p) => p.seat);
}

export const useGameState = create<GameStore>((set, get) => ({
  phase: "landing",
  setupProgress: "",
  turn: 1,
  players: defaultPlayers(),
  selectedTarget: 1,
  lastTurnResult: null,
  winner: null,
  walletAddress: "",
  walletBalance: 0,
  errorMessage: null,
  cameraMode:
    (localStorage.getItem("cameraMode") as "smart" | "static") || "smart",
  triggerMap: {},
  talkMap: {},
  shootFlash: {},

  setPhase: (phase) => set({ phase }),
  setCameraMode: (cameraMode) => {
    localStorage.setItem("cameraMode", cameraMode);
    set({ cameraMode });
  },
  setSetupProgress: (setupProgress) => set({ setupProgress }),
  setTurn: (turn) => set({ turn }),
  setPlayers: (players) => set({ players }),

  updatePlayersFromState: (
    aliveMask,
    bullets,
    mirrors,
    hitsReceived,
    protectLock,
  ) => {
    set((state) => ({
      players: NAMES.map((name, i) => ({
        seat: i,
        name,
        alive: (aliveMask & (1 << i)) !== 0,
        bullets: bullets[i],
        mirrors: mirrors[i],
        hitsReceived: hitsReceived[i],
        protectLock: protectLock[i],
        stats: state.players[i]?.stats || {
          protectPercent: 0,
          reloadPercent: 0,
          shootPercent: 0,
          consecutiveHides: 0,
          lastTargets: [],
          actionHistory: [],
        },
      })),
    }));
  },

  setSelectedTarget: (selectedTarget) => set({ selectedTarget }),

  cycleTargetLeft: () => {
    const { players, selectedTarget } = get();
    const enemies = getAliveEnemies(players);
    if (enemies.length === 0) return;
    const idx = enemies.indexOf(selectedTarget);
    const newIdx = idx <= 0 ? enemies.length - 1 : idx - 1;
    set({ selectedTarget: enemies[newIdx] });
  },

  cycleTargetRight: () => {
    const { players, selectedTarget } = get();
    const enemies = getAliveEnemies(players);
    if (enemies.length === 0) return;
    const idx = enemies.indexOf(selectedTarget);
    const newIdx = idx < 0 || idx >= enemies.length - 1 ? 0 : idx + 1;
    set({ selectedTarget: enemies[newIdx] });
  },

  setLastTurnResult: (lastTurnResult) => {
    if (!lastTurnResult) {
      set({ lastTurnResult });
      return;
    }

    set((state) => {
      const newPlayers = state.players.map((p, i) => {
        const actionObj = lastTurnResult.actions[i];
        if (!actionObj) return p; // Dead or no action

        const { action, target } = actionObj;
        const stats = { ...p.stats };

        // 1. Update Action History (Max 4)
        stats.actionHistory = [action, ...stats.actionHistory].slice(0, 4);

        // 2. Update Percentages
        const total = stats.actionHistory.length;
        if (total > 0) {
          const protects = stats.actionHistory.filter((a) => a === 1).length;
          const reloads = stats.actionHistory.filter((a) => a === 2).length;
          const shoots = stats.actionHistory.filter((a) => a === 4).length;

          stats.protectPercent = Math.round((protects / total) * 100);
          stats.reloadPercent = Math.round((reloads / total) * 100);
          stats.shootPercent = Math.round((shoots / total) * 100);
        }

        // 3. Consecutive Hides (Protect)
        if (action === 1) {
          stats.consecutiveHides += 1;
        } else {
          stats.consecutiveHides = 0;
        }

        // 4. Last 3 Targets (Adverse only = SHOOT)
        if (action === 4) {
          if (target !== i) {
            stats.lastTargets = [target, ...stats.lastTargets].slice(0, 3);
          }
        }

        return { ...p, stats };
      });

      return { lastTurnResult, players: newPlayers };
    });
  },
  setWinner: (winner) => set({ winner }),
  setWallet: (walletAddress, walletBalance) =>
    set({ walletAddress, walletBalance }),
  setError: (errorMessage) => set({ errorMessage }),
  triggerAnimation: (seat, animation, targetSeat) =>
    set((state) => ({
      triggerMap: {
        ...state.triggerMap,
        [seat]: { animation, id: Math.random(), targetSeat },
      },
    })),
  setTalk: (seat, message) =>
    set((state) => ({
      talkMap: { ...state.talkMap, [seat]: message },
    })),
  setShootFlash: (seat, active) =>
    set((state) => ({ shootFlash: { ...state.shootFlash, [seat]: active } })),
  clearAllTalk: () => set({ talkMap: {} }),

  gameResetCount: 0,
  reset: () =>
    set((state) => ({
      phase: "landing",
      setupProgress: "",
      turn: 1,
      players: defaultPlayers(),
      selectedTarget: 1,
      lastTurnResult: null,
      winner: null,
      errorMessage: null,
      talkMap: {},
      triggerMap: {},
      shootFlash: {},
      gameResetCount: state.gameResetCount + 1,
    })),
}));
