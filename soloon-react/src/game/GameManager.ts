import * as anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, Transaction } from "@solana/web3.js";
import {
  InitializeNewWorld,
  AddEntity,
  InitializeComponent,
  ApplySystem,
  FindComponentPda,
  DestroyComponent,
  createDelegateInstruction,
  createUndelegateInstruction,
} from "@magicblock-labs/bolt-sdk";
import {
  PROGRAM_IDS,
  type ActionType,
} from "@client/types";
import { generateSalt, isAlive } from "@client/helpers";
import { KpWallet, ensureFunded } from "./BurnerWallet";
import { botDecide, type BotMemory } from "./BotAI";
import type { PlayerStats } from "../hooks/useGameState";

const ER_ENDPOINT = "https://devnet-us.magicblock.app";
const ER_WS = "wss://devnet-us.magicblock.app";
const ER_VALIDATOR = new PublicKey(
  "MUS3hc9TCw4cGC12vHNoYcCGzJG1txjgQLZWVoeNHNd",
);

const ALL_COMPONENTS = [
  { componentId: PROGRAM_IDS.matchConfig },
  { componentId: PROGRAM_IDS.matchState },
  { componentId: PROGRAM_IDS.players },
  { componentId: PROGRAM_IDS.turnData },
];
const COMPONENT_IDS = [
  PROGRAM_IDS.matchConfig,
  PROGRAM_IDS.matchState,
  PROGRAM_IDS.players,
  PROGRAM_IDS.turnData,
];

export interface PlayerAction {
  action: ActionType;
  target: number;
  salt: Uint8Array;
}

export interface GameState {
  matchId: number;
  status: number;
  turn: number;
  aliveMask: number;
  aliveCount: number;
  bullets: number[];
  mirrors: number[];
  hitsReceived: number[];
  protectLock: number[];
  winners: PublicKey[];
  winnerCount: number;
}

export interface TurnResult {
  prevState: GameState;
  newState: GameState;
  actions: (PlayerAction | null)[];
  deaths: number[];
}

type ProgressCallback = (msg: string) => void;

export class GameManager {
  private humanKeypair: Keypair;
  private botKeypairs: Keypair[];
  private allKeys: PublicKey[];
  private botMemories: BotMemory[];

  private l1Connection: Connection;
  private l1Provider: anchor.AnchorProvider;

  private erConnection: Connection | null = null;
  private erProviders: anchor.AnchorProvider[] = [];

  private worldPda: PublicKey | null = null;
  private entityPda: PublicKey | null = null;
  private matchStatePda: PublicKey | null = null;
  private playersPda: PublicKey | null = null;
  matchId = 0;

  private cachedBlockhash: string | null = null;

  constructor(humanKeypair: Keypair, l1Provider: anchor.AnchorProvider) {
    this.humanKeypair = humanKeypair;
    this.l1Connection = l1Provider.connection;
    this.l1Provider = l1Provider;

    this.botKeypairs = [
      Keypair.generate(),
      Keypair.generate(),
      Keypair.generate(),
    ];
    this.allKeys = [
      humanKeypair.publicKey,
      ...this.botKeypairs.map((kp) => kp.publicKey),
    ];

    // Initialize Bot Memories (Index 0 is human, unused by logic but kept for alignment if needed.
    // Actually botDecide deals with specific seats.
    // Let's create 4 memories, though only 1..3 are bots.
    this.botMemories = [0, 1, 2, 3].map(() => ({
      receivedShots: {},
      aggressivity: {},
    }));
  }

  get humanPubkey(): PublicKey {
    return this.humanKeypair.publicKey;
  }

  async setup(onProgress?: ProgressCallback): Promise<void> {
    const log = onProgress || console.log;

    // Set global provider so bolt-sdk's ApplySystem can create Program instances
    anchor.setProvider(this.l1Provider);

    log("Checking wallet balance...");
    await ensureFunded(this.l1Connection, this.humanKeypair.publicKey);

    log("Creating world...");
    const worldResult = await InitializeNewWorld({
      payer: this.humanKeypair.publicKey,
      connection: this.l1Connection,
    });
    await this.l1Provider.sendAndConfirm(worldResult.transaction);
    this.worldPda = worldResult.worldPda;

    log("Adding entity...");
    const entityResult = await AddEntity({
      payer: this.humanKeypair.publicKey,
      world: this.worldPda,
      connection: this.l1Connection,
    });
    await this.l1Provider.sendAndConfirm(entityResult.transaction);
    this.entityPda = entityResult.entityPda;

    log("Initializing components...");
    for (const compId of COMPONENT_IDS) {
      const r = await InitializeComponent({
        payer: this.humanKeypair.publicKey,
        entity: this.entityPda,
        componentId: compId,
      });
      await this.l1Provider.sendAndConfirm(r.transaction);
    }

    this.matchStatePda = FindComponentPda({
      componentId: PROGRAM_IDS.matchState,
      entity: this.entityPda,
    });
    this.playersPda = FindComponentPda({
      componentId: PROGRAM_IDS.players,
      entity: this.entityPda,
    });

    log("Creating match...");
    this.matchId = Date.now();
    const createResult = await ApplySystem({
      authority: this.humanKeypair.publicKey,
      systemId: PROGRAM_IDS.createMatch,
      entities: [{ entity: this.entityPda, components: ALL_COMPONENTS }],
      world: this.worldPda,
      args: {
        match_id: this.matchId,
        player_count: 4,
        player_keys: this.allKeys.map((k) => Array.from(k.toBytes())),
        commit_duration_secs: 120,
        reveal_duration_secs: 120,
      },
    });
    await this.l1Provider.sendAndConfirm(createResult.transaction);

    log("Delegating to Ephemeral Rollup...");
    for (const compId of COMPONENT_IDS) {
      const compPda = FindComponentPda({
        componentId: compId,
        entity: this.entityPda,
      });
      const ix = createDelegateInstruction(
        {
          entity: this.entityPda,
          account: compPda,
          ownerProgram: compId,
          payer: this.humanKeypair.publicKey,
        },
        0,
        ER_VALIDATOR,
      );
      const dtx = new Transaction().add(ix);
      await this.l1Provider.sendAndConfirm(dtx, [], {
        commitment: "confirmed",
        skipPreflight: true,
      });
    }

    // Create ER providers for all 4 players
    this.erConnection = new Connection(ER_ENDPOINT, { wsEndpoint: ER_WS });
    const humanErProvider = new anchor.AnchorProvider(
      this.erConnection,
      new KpWallet(this.humanKeypair),
      { commitment: "confirmed" },
    );
    const botErProviders = this.botKeypairs.map(
      (kp) =>
        new anchor.AnchorProvider(this.erConnection!, new KpWallet(kp), {
          commitment: "confirmed",
        }),
    );
    this.erProviders = [humanErProvider, ...botErProviders];

    log("Ready!");
  }

  private async refreshBlockhash(): Promise<void> {
    this.cachedBlockhash = (
      await this.erConnection!.getLatestBlockhash()
    ).blockhash;
  }

  private async applyAsER(
    provider: anchor.AnchorProvider,
    systemId: PublicKey,
    args?: Record<string, unknown>,
  ): Promise<string> {
    const result = await ApplySystem({
      authority: provider.wallet.publicKey,
      systemId,
      entities: [{ entity: this.entityPda!, components: ALL_COMPONENTS }],
      world: this.worldPda!,
      args,
    });
    const tx = result.transaction;
    tx.feePayer = provider.wallet.publicKey;
    tx.recentBlockhash = this.cachedBlockhash!;
    return provider.sendAndConfirm(tx, [], { skipPreflight: true });
  }

  async fetchState(): Promise<GameState> {
    const conn = this.erConnection || this.l1Connection;
    const [sa, pa] = await Promise.all([
      conn.getAccountInfo(this.matchStatePda!),
      conn.getAccountInfo(this.playersPda!),
    ]);
    const state = this.decodeMatchState(sa!.data as Buffer);
    const players = this.decodePlayers(pa!.data as Buffer);
    return {
      matchId: state.matchId,
      status: state.status,
      turn: state.turn,
      aliveMask: state.aliveMask,
      aliveCount: state.aliveCount,
      bullets: players.bullets,
      mirrors: players.mirrors,
      hitsReceived: players.hitsReceived,
      protectLock: players.protectLock,
      winners: state.winners,
      winnerCount: state.winnerCount,
    };
  }

  async executeTurn(
    humanAction: ActionType,
    humanTarget: number,
    playerStats: PlayerStats[],
  ): Promise<TurnResult> {
    // Switch global provider to ER for ApplySystem calls
    anchor.setProvider(this.erProviders[0]);
    const prevState = await this.fetchState();

    // Collect actions
    const actions: (PlayerAction | null)[] = [null, null, null, null];
    if (isAlive(prevState.aliveMask, 0)) {
      actions[0] = {
        action: humanAction,
        target: humanTarget,
        salt: generateSalt(),
      };
    }
    for (let i = 1; i < 4; i++) {
      if (!isAlive(prevState.aliveMask, i)) continue;
      const decision = botDecide(
        i,
        prevState.bullets,
        prevState.hitsReceived,
        prevState.protectLock,
        prevState.aliveMask,
        4,
        playerStats,
        prevState.turn,
        this.botMemories[i],
      );
      actions[i] = { ...decision, salt: generateSalt() };
    }

    // Commit all in parallel
    await this.refreshBlockhash();
    const commitPromises: Promise<string>[] = [];
    for (let i = 0; i < 4; i++) {
      const a = actions[i];
      if (!a) continue;
      const hash = await this.computeCommitHash(
        a.action,
        a.target,
        a.salt,
        this.matchId,
        prevState.turn,
        this.allKeys[i],
      );
      commitPromises.push(
        this.applyAsER(this.erProviders[i], PROGRAM_IDS.commitAction, {
          commit_hash: Array.from(hash),
        }),
      );
    }
    await Promise.all(commitPromises);

    // Reveal all in parallel
    await this.refreshBlockhash();
    const revealPromises: Promise<string>[] = [];
    for (let i = 0; i < 4; i++) {
      const a = actions[i];
      if (!a) continue;
      revealPromises.push(
        this.applyAsER(this.erProviders[i], PROGRAM_IDS.revealAction, {
          action_type: a.action,
          target: a.target,
          salt: Array.from(a.salt),
        }),
      );
    }
    await Promise.all(revealPromises);

    // Resolve
    await this.refreshBlockhash();
    await this.applyAsER(this.erProviders[0], PROGRAM_IDS.resolveTurn);

    // Fetch new state and compute deaths
    const newState = await this.fetchState();
    const deaths: number[] = [];
    for (let i = 0; i < 4; i++) {
      if (isAlive(prevState.aliveMask, i) && !isAlive(newState.aliveMask, i)) {
        deaths.push(i);
      }
    }

    // Update Bot Memory
    for (let i = 1; i < 4; i++) {
      const mem = this.botMemories[i];

      actions.forEach((a, actorSeat) => {
        if (!a || actorSeat === i) return;

        // Shot attempt targeting me (Hit or Miss)
        if (a.action === 4 && a.target === i) {
          mem.receivedShots[actorSeat] =
            (mem.receivedShots[actorSeat] || 0) + 1;
          // Increase aggressivity towards them
          mem.aggressivity[actorSeat] = (mem.aggressivity[actorSeat] || 0) + 20;
        }

        // Decay aggressivity if opponent crouched
        if (a.action === 1) {
          if (mem.aggressivity[actorSeat]) {
            mem.aggressivity[actorSeat] *= 0.8;
          }
        }
      });
    }

    return { prevState, newState, actions, deaths };
  }

  async cleanup(): Promise<void> {
    if (!this.erConnection || !this.entityPda) return;

    // Undelegate via ER
    for (const compId of COMPONENT_IDS) {
      const compPda = FindComponentPda({
        componentId: compId,
        entity: this.entityPda,
      });
      const ix = createUndelegateInstruction({
        payer: this.humanKeypair.publicKey,
        delegatedAccount: compPda,
        componentPda: compId,
      });
      const utx = new Transaction().add(ix);
      utx.feePayer = this.humanKeypair.publicKey;
      utx.recentBlockhash = (
        await this.erConnection.getLatestBlockhash()
      ).blockhash;
      await this.erProviders[0].sendAndConfirm(utx, [], {
        skipPreflight: true,
      });
    }

    // Switch back to L1 provider for destroy calls
    anchor.setProvider(this.l1Provider);

    // Destroy components on L1 to reclaim rent
    for (const compId of COMPONENT_IDS) {
      const { transaction: dtx } = await DestroyComponent({
        authority: this.humanKeypair.publicKey,
        entity: this.entityPda,
        componentId: compId,
        receiver: this.humanKeypair.publicKey,
      });
      await this.l1Provider.sendAndConfirm(dtx);
    }
  }

  // Local commit hash (same as helpers.ts but inlined to avoid import issues)
  private async computeCommitHash(
    actionType: number,
    target: number,
    salt: Uint8Array,
    matchId: number,
    turn: number,
    playerPubkey: PublicKey,
  ): Promise<Uint8Array> {
    const buf = new Uint8Array(1 + 1 + 32 + 8 + 2 + 32);
    let off = 0;
    buf[off++] = actionType;
    buf[off++] = target;
    buf.set(salt, off);
    off += 32;
    const midView = new DataView(new ArrayBuffer(8));
    midView.setBigUint64(0, BigInt(matchId), true);
    buf.set(new Uint8Array(midView.buffer), off);
    off += 8;
    buf[off++] = turn & 0xff;
    buf[off++] = (turn >> 8) & 0xff;
    buf.set(playerPubkey.toBytes(), off);
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return new Uint8Array(digest);
  }

  private decodeMatchState(data: Buffer) {
    let offset = 8; // skip discriminator
    const matchId = Number(data.readBigUInt64LE(offset));
    offset += 8;
    const status = data.readUInt8(offset++);
    const phase = data.readUInt8(offset++);
    const turn = data.readUInt16LE(offset);
    offset += 2;
    const aliveMask = data.readUInt16LE(offset);
    offset += 2;
    const aliveCount = data.readUInt8(offset++);
    offset += 32 + 8 + 8; // seed, deadlines
    const committedCount = data.readUInt8(offset++);
    const revealedCount = data.readUInt8(offset++);
    const winners: PublicKey[] = [];
    for (let i = 0; i < 4; i++) {
      winners.push(new PublicKey(data.subarray(offset, offset + 32)));
      offset += 32;
    }
    const winnerCount = data.readUInt8(offset++);
    return {
      matchId,
      status,
      phase,
      turn,
      aliveMask,
      aliveCount,
      committedCount,
      revealedCount,
      winners,
      winnerCount,
    };
  }

  private decodePlayers(data: Buffer) {
    let offset = 8;
    const players: PublicKey[] = [];
    for (let i = 0; i < 4; i++) {
      players.push(new PublicKey(data.subarray(offset, offset + 32)));
      offset += 32;
    }
    const playerCount = data.readUInt8(offset++);
    const bullets = Array.from(data.subarray(offset, offset + 4));
    offset += 4;
    const mirrors = Array.from(data.subarray(offset, offset + 4));
    offset += 4;
    const hitsReceived = Array.from(data.subarray(offset, offset + 4));
    offset += 4;
    const protectLock = Array.from(data.subarray(offset, offset + 4));
    return {
      players,
      playerCount,
      bullets,
      mirrors,
      hitsReceived,
      protectLock,
    };
  }
}
