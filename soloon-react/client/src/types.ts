import { PublicKey } from "@solana/web3.js";

// ── Action constants ────────────────────────────────────────────────
export const ACTION_NOOP = 0;
export const ACTION_PROTECT = 1;
export const ACTION_RELOAD = 2;
export const ACTION_MIRROR = 3;
export const ACTION_SHOOT = 4;

export type ActionType =
  | typeof ACTION_NOOP
  | typeof ACTION_PROTECT
  | typeof ACTION_RELOAD
  | typeof ACTION_MIRROR
  | typeof ACTION_SHOOT;

export const ACTION_NAMES: Record<number, string> = {
  [ACTION_NOOP]: "Noop",
  [ACTION_PROTECT]: "Protect",
  [ACTION_RELOAD]: "Reload",
  [ACTION_MIRROR]: "Mirror",
  [ACTION_SHOOT]: "Shoot",
};

// ── Status constants ────────────────────────────────────────────────
export const STATUS_INIT = 0;
export const STATUS_RUNNING = 1;
export const STATUS_FINISHED = 2;
export const STATUS_CANCELLED = 3;

export const STATUS_NAMES: Record<number, string> = {
  [STATUS_INIT]: "Init",
  [STATUS_RUNNING]: "Running",
  [STATUS_FINISHED]: "Finished",
  [STATUS_CANCELLED]: "Cancelled",
};

// ── Phase constants ─────────────────────────────────────────────────
export const PHASE_COMMIT = 0;
export const PHASE_REVEAL = 1;
export const PHASE_RESOLVE = 2;

export const PHASE_NAMES: Record<number, string> = {
  [PHASE_COMMIT]: "Commit",
  [PHASE_REVEAL]: "Reveal",
  [PHASE_RESOLVE]: "Resolve",
};

// ── Program IDs ─────────────────────────────────────────────────────
export const PROGRAM_IDS = {
  matchConfig: new PublicKey("35GEdGYpCaZfafmtQoea5pgz4Y2G2ciYQXjwDm7dCGYv"),
  matchState: new PublicKey("AKnxJJqzHKy99bD2gqM5YdjSHMEbwDYrk69mzd2pb52Y"),
  players: new PublicKey("2mwqV9NyisXsRgKFQC62Ne1JhNLSYKxD2GuD75W7Rgcz"),
  turnData: new PublicKey("DCwYD9hZjpL3RhnhYo3fLWby6YxahjeQ5Gd9ggsp9Mhi"),
  createMatch: new PublicKey("EaXW3WKMewu7hzeDCJX4phpQj75uWtNse8aaqyAsguPy"),
  commitAction: new PublicKey("EtF5LQ9tAfbBD7ez4GxP3S4AbTRFZupdw6PFLB4qtfL4"),
  revealAction: new PublicKey("3QSqmCakjVv3qGY4oD7hNzTHHE2LQQByU6Yj5iybkmxh"),
  resolveTurn: new PublicKey("DjN7EguTF3dhZ3S1ueFZDFNB4VeEXruPRdVJQ9LbMqZ"),
  endMatch: new PublicKey("63aHmRtezLwdybGnSLDYU679CTFUB9JMhQfbst1zA5sb"),
};

// ── On-chain data shapes (deserialized) ─────────────────────────────
export interface MatchConfigData {
  minPlayers: number;
  maxPlayers: number;
  commitDurationSecs: number;
  revealDurationSecs: number;
  protectLockTurns: number;
  bulletsCap: number;
  mirrorsCap: number;
  lootMode: number;
  winMode: number;
}

export interface MatchStateData {
  matchId: bigint;
  status: number;
  phase: number;
  turn: number;
  aliveMask: number;
  aliveCount: number;
  seed: Uint8Array;
  commitDeadline: bigint;
  revealDeadline: bigint;
  committedCount: number;
  revealedCount: number;
  winners: PublicKey[];
  winnerCount: number;
  finalStateHash: Uint8Array;
  transcriptHash: Uint8Array;
}

export interface PlayersData {
  players: PublicKey[];
  playerCount: number;
  bullets: number[];
  mirrors: number[];
  hitsReceived: number[];
  protectLock: number[];
}

export interface TurnDataData {
  commitHashes: Uint8Array[];
  committed: number;
  revealed: number;
  actions: number[];
  targets: number[];
  salts: Uint8Array[];
}

export interface FullMatchState {
  config: MatchConfigData;
  state: MatchStateData;
  players: PlayersData;
  turnData: TurnDataData;
}

// ── Create match args ───────────────────────────────────────────────
export interface CreateMatchArgs {
  matchId: number;
  playerCount: number;
  playerKeys: string[]; // base58 pubkeys
  minPlayers?: number;
  maxPlayers?: number;
  commitDurationSecs?: number;
  revealDurationSecs?: number;
  protectLockTurns?: number;
  bulletsCap?: number;
  mirrorsCap?: number;
}

// ── Commit/reveal args ──────────────────────────────────────────────
export interface CommitActionArgs {
  commitHash: number[]; // 32-byte array
}

export interface RevealActionArgs {
  actionType: number;
  target: number;
  salt: number[]; // 32-byte array
}

// ── Player seat info ────────────────────────────────────────────────
export interface SeatInfo {
  seat: number;
  pubkey: PublicKey;
  alive: boolean;
  bullets: number;
  mirrors: number;
  hitsReceived: number;
  protectLock: number;
}
