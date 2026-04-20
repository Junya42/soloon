import { Connection, PublicKey, Keypair, Transaction } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import {
  InitializeNewWorld,
  AddEntity,
  InitializeComponent,
  ApplySystem,
  FindComponentPda,
  FindEntityPda,
  DestroyComponent,
  createDelegateInstruction,
  createUndelegateInstruction,
  DELEGATION_PROGRAM_ID,
} from "@magicblock-labs/bolt-sdk";
import {
  PROGRAM_IDS,
  CreateMatchArgs,
  ActionType,
  MatchConfigData,
  MatchStateData,
  PlayersData,
  TurnDataData,
  FullMatchState,
  SeatInfo,
  ACTION_NAMES,
  STATUS_NAMES,
  PHASE_NAMES,
} from "./types";
import {
  computeCommitHash,
  generateSalt,
  toNumberArray,
  isAlive,
} from "./helpers";

export const ER_ENDPOINT = "https://devnet-us.magicblock.app";
export const ER_WS_ENDPOINT = "wss://devnet-us.magicblock.app";
export const ER_VALIDATOR = new PublicKey(
  "MUS3hc9TCw4cGC12vHNoYcCGzJG1txjgQLZWVoeNHNd",
);

export class GameClient {
  readonly provider: anchor.AnchorProvider;
  readonly connection: Connection;
  erProvider: anchor.AnchorProvider | null = null;
  delegated = false;
  worldPda: PublicKey | null = null;
  entityPda: PublicKey | null = null;

  // Component PDAs (derived after entity creation)
  matchConfigPda: PublicKey | null = null;
  matchStatePda: PublicKey | null = null;
  playersPda: PublicKey | null = null;
  turnDataPda: PublicKey | null = null;

  constructor(provider: anchor.AnchorProvider) {
    this.provider = provider;
    this.connection = provider.connection;
  }

  /** Get the active provider (ER if delegated, L1 otherwise) */
  private get activeProvider(): anchor.AnchorProvider {
    return this.delegated && this.erProvider ? this.erProvider : this.provider;
  }

  /** Get the active connection for reads */
  private get activeConnection(): Connection {
    return this.activeProvider.connection;
  }

  /**
   * Initialize a new BOLT world.
   */
  async initializeWorld(): Promise<PublicKey> {
    const result = await InitializeNewWorld({
      payer: this.provider.wallet.publicKey,
      connection: this.connection,
    });
    const sig = await this.provider.sendAndConfirm(result.transaction);
    this.worldPda = result.worldPda;
    console.log(`World initialized: ${this.worldPda.toBase58()} (tx: ${sig})`);
    return this.worldPda;
  }

  /**
   * Add a new entity to the world.
   */
  async addEntity(): Promise<PublicKey> {
    if (!this.worldPda) throw new Error("World not initialized");
    const result = await AddEntity({
      payer: this.provider.wallet.publicKey,
      world: this.worldPda,
      connection: this.connection,
    });
    const sig = await this.provider.sendAndConfirm(result.transaction);
    this.entityPda = result.entityPda;
    console.log(`Entity added: ${this.entityPda.toBase58()} (tx: ${sig})`);
    return this.entityPda;
  }

  /**
   * Initialize all 4 components on the entity.
   */
  async initializeComponents(): Promise<void> {
    if (!this.entityPda) throw new Error("Entity not created");

    const componentIds = [
      { name: "matchConfig", id: PROGRAM_IDS.matchConfig },
      { name: "matchState", id: PROGRAM_IDS.matchState },
      { name: "players", id: PROGRAM_IDS.players },
      { name: "turnData", id: PROGRAM_IDS.turnData },
    ];

    for (const comp of componentIds) {
      const result = await InitializeComponent({
        payer: this.provider.wallet.publicKey,
        entity: this.entityPda,
        componentId: comp.id,
      });
      const sig = await this.provider.sendAndConfirm(result.transaction);
      console.log(`Component ${comp.name} initialized (tx: ${sig})`);
    }

    // Derive component PDAs
    this.matchConfigPda = FindComponentPda({
      componentId: PROGRAM_IDS.matchConfig,
      entity: this.entityPda,
    });
    this.matchStatePda = FindComponentPda({
      componentId: PROGRAM_IDS.matchState,
      entity: this.entityPda,
    });
    this.playersPda = FindComponentPda({
      componentId: PROGRAM_IDS.players,
      entity: this.entityPda,
    });
    this.turnDataPda = FindComponentPda({
      componentId: PROGRAM_IDS.turnData,
      entity: this.entityPda,
    });
  }

  /**
   * Set up a match entity: create world, add entity, init components.
   */
  async setupMatchEntity(): Promise<{
    worldPda: PublicKey;
    entityPda: PublicKey;
  }> {
    await this.initializeWorld();
    await this.addEntity();
    await this.initializeComponents();
    return {
      worldPda: this.worldPda!,
      entityPda: this.entityPda!,
    };
  }

  /**
   * Delegate all 4 components to the Ephemeral Rollup.
   * Called on L1 after create_match, before game loop.
   */
  async delegateComponents(): Promise<void> {
    if (!this.entityPda) throw new Error("Entity not created");

    const componentIds = [
      PROGRAM_IDS.matchConfig,
      PROGRAM_IDS.matchState,
      PROGRAM_IDS.players,
      PROGRAM_IDS.turnData,
    ];

    for (const compId of componentIds) {
      const componentPda = FindComponentPda({
        componentId: compId,
        entity: this.entityPda,
      });
      const ix = createDelegateInstruction(
        {
          entity: this.entityPda,
          account: componentPda,
          ownerProgram: compId,
          payer: this.provider.wallet.publicKey,
        },
        0,
        ER_VALIDATOR,
      );
      const tx = new Transaction().add(ix);
      const sig = await this.provider.sendAndConfirm(tx, [], {
        commitment: "confirmed",
        skipPreflight: true,
      });
      console.log(`Delegated ${compId.toBase58().slice(0, 8)}... (tx: ${sig})`);
    }

    // Create ER provider
    this.erProvider = new anchor.AnchorProvider(
      new Connection(ER_ENDPOINT, { wsEndpoint: ER_WS_ENDPOINT }),
      this.provider.wallet,
    );
    this.delegated = true;
    console.log("All components delegated to Ephemeral Rollup");
  }

  /**
   * Undelegate all 4 components back to L1.
   * Called via ER at end of match.
   */
  async undelegateComponents(): Promise<void> {
    if (!this.entityPda || !this.erProvider) throw new Error("Not delegated");

    const componentIds = [
      PROGRAM_IDS.matchConfig,
      PROGRAM_IDS.matchState,
      PROGRAM_IDS.players,
      PROGRAM_IDS.turnData,
    ];

    for (const compId of componentIds) {
      const componentPda = FindComponentPda({
        componentId: compId,
        entity: this.entityPda,
      });
      const ix = createUndelegateInstruction({
        payer: this.provider.wallet.publicKey,
        delegatedAccount: componentPda,
        componentPda: compId,
      });
      const tx = new Transaction().add(ix);
      tx.feePayer = this.provider.wallet.publicKey;
      tx.recentBlockhash = (
        await this.erProvider.connection.getLatestBlockhash()
      ).blockhash;
      const sig = await this.erProvider.sendAndConfirm(tx, [], {
        skipPreflight: true,
      });
      console.log(
        `Undelegated ${compId.toBase58().slice(0, 8)}... (tx: ${sig})`,
      );
    }

    this.delegated = false;
    console.log("All components undelegated back to L1");
  }

  /**
   * Destroy all 4 component accounts to reclaim rent.
   * Called on L1 after undelegation.
   */
  async destroyComponents(): Promise<void> {
    if (!this.entityPda) throw new Error("Entity not created");

    const componentIds = [
      PROGRAM_IDS.matchConfig,
      PROGRAM_IDS.matchState,
      PROGRAM_IDS.players,
      PROGRAM_IDS.turnData,
    ];

    for (const compId of componentIds) {
      const { transaction: tx } = await DestroyComponent({
        authority: this.provider.wallet.publicKey,
        entity: this.entityPda,
        componentId: compId,
        receiver: this.provider.wallet.publicKey,
      });
      const sig = await this.provider.sendAndConfirm(tx);
      console.log(`Destroyed ${compId.toBase58().slice(0, 8)}... (tx: ${sig})`);
    }
    console.log("All component accounts closed, rent reclaimed");
  }

  /**
   * Helper to build the entities array for ApplySystem.
   */
  private getSystemEntities() {
    if (!this.entityPda) throw new Error("Entity not created");
    return [
      {
        entity: this.entityPda,
        components: [
          { componentId: PROGRAM_IDS.matchConfig },
          { componentId: PROGRAM_IDS.matchState },
          { componentId: PROGRAM_IDS.players },
          { componentId: PROGRAM_IDS.turnData },
        ],
      },
    ];
  }

  /**
   * Call the create_match system.
   */
  async createMatch(args: CreateMatchArgs): Promise<string> {
    if (!this.worldPda) throw new Error("World not initialized");

    const result = await ApplySystem({
      authority: this.provider.wallet.publicKey,
      systemId: PROGRAM_IDS.createMatch,
      entities: this.getSystemEntities(),
      world: this.worldPda,
      args: {
        match_id: args.matchId,
        player_count: args.playerCount,
        player_keys: args.playerKeys.map((k) =>
          Array.from(new PublicKey(k).toBytes()),
        ),
        min_players: args.minPlayers,
        max_players: args.maxPlayers,
        commit_duration_secs: args.commitDurationSecs,
        reveal_duration_secs: args.revealDurationSecs,
        protect_lock_turns: args.protectLockTurns,
        bullets_cap: args.bulletsCap,
        mirrors_cap: args.mirrorsCap,
      },
    });

    const sig = await this.provider.sendAndConfirm(result.transaction);
    console.log(`Match created (tx: ${sig})`);
    return sig;
  }

  /**
   * Commit an action for the current turn.
   * Returns the salt so the player can reveal later.
   */
  async commitAction(
    actionType: ActionType,
    target: number,
    matchId: bigint | number,
    turn: number,
    playerPubkey?: PublicKey,
  ): Promise<{ salt: Uint8Array; commitHash: Uint8Array; sig: string }> {
    if (!this.worldPda) throw new Error("World not initialized");

    const pubkey = playerPubkey || this.provider.wallet.publicKey;
    const salt = generateSalt();
    const commitHash = await computeCommitHash(
      actionType,
      target,
      salt,
      matchId,
      turn,
      pubkey,
    );

    const ap = this.activeProvider;
    const result = await ApplySystem({
      authority: ap.wallet.publicKey,
      systemId: PROGRAM_IDS.commitAction,
      entities: this.getSystemEntities(),
      world: this.worldPda,
      args: {
        commit_hash: toNumberArray(commitHash),
      },
    });

    const tx = result.transaction;
    tx.feePayer = ap.wallet.publicKey;
    tx.recentBlockhash = (await ap.connection.getLatestBlockhash()).blockhash;
    const sig = await ap.sendAndConfirm(tx, [], { skipPreflight: true });
    console.log(`Action committed (tx: ${sig})`);
    return { salt, commitHash, sig };
  }

  /**
   * Reveal a previously committed action.
   */
  async revealAction(
    actionType: ActionType,
    target: number,
    salt: Uint8Array,
  ): Promise<string> {
    if (!this.worldPda) throw new Error("World not initialized");

    const ap = this.activeProvider;
    const result = await ApplySystem({
      authority: ap.wallet.publicKey,
      systemId: PROGRAM_IDS.revealAction,
      entities: this.getSystemEntities(),
      world: this.worldPda,
      args: {
        action_type: actionType,
        target: target,
        salt: toNumberArray(salt),
      },
    });

    const tx = result.transaction;
    tx.feePayer = ap.wallet.publicKey;
    tx.recentBlockhash = (await ap.connection.getLatestBlockhash()).blockhash;
    const sig = await ap.sendAndConfirm(tx, [], { skipPreflight: true });
    console.log(`Action revealed (tx: ${sig})`);
    return sig;
  }

  /**
   * Resolve the current turn. Can be called by anyone.
   */
  async resolveTurn(): Promise<string> {
    if (!this.worldPda) throw new Error("World not initialized");

    const ap = this.activeProvider;
    const result = await ApplySystem({
      authority: ap.wallet.publicKey,
      systemId: PROGRAM_IDS.resolveTurn,
      entities: this.getSystemEntities(),
      world: this.worldPda,
    });

    const tx = result.transaction;
    tx.feePayer = ap.wallet.publicKey;
    tx.recentBlockhash = (await ap.connection.getLatestBlockhash()).blockhash;
    const sig = await ap.sendAndConfirm(tx, [], { skipPreflight: true });
    console.log(`Turn resolved (tx: ${sig})`);
    return sig;
  }

  /**
   * End a finished match (trigger for client-side undelegation).
   */
  async endMatch(): Promise<string> {
    if (!this.worldPda) throw new Error("World not initialized");

    const ap = this.activeProvider;
    // end_match only needs matchState + players (2 components)
    const result = await ApplySystem({
      authority: ap.wallet.publicKey,
      systemId: PROGRAM_IDS.endMatch,
      entities: [
        {
          entity: this.entityPda!,
          components: [
            { componentId: PROGRAM_IDS.matchState },
            { componentId: PROGRAM_IDS.players },
          ],
        },
      ],
      world: this.worldPda,
    });

    const tx = result.transaction;
    tx.feePayer = ap.wallet.publicKey;
    tx.recentBlockhash = (await ap.connection.getLatestBlockhash()).blockhash;
    const sig = await ap.sendAndConfirm(tx, [], { skipPreflight: true });
    console.log(`Match ended (tx: ${sig})`);
    return sig;
  }

  /**
   * Fetch the current state of all 4 match components.
   */
  async getMatchState(): Promise<FullMatchState> {
    if (!this.matchConfigPda) throw new Error("Components not initialized");

    // Fetch all 4 component accounts (use ER connection if delegated)
    const conn = this.activeConnection;
    const [configAcc, stateAcc, playersAcc, turnAcc] = await Promise.all([
      conn.getAccountInfo(this.matchConfigPda!),
      conn.getAccountInfo(this.matchStatePda!),
      conn.getAccountInfo(this.playersPda!),
      conn.getAccountInfo(this.turnDataPda!),
    ]);

    if (!configAcc || !stateAcc || !playersAcc || !turnAcc) {
      throw new Error("Could not fetch one or more component accounts");
    }

    return {
      config: this.decodeMatchConfig(configAcc.data),
      state: this.decodeMatchState(stateAcc.data),
      players: this.decodePlayers(playersAcc.data),
      turnData: this.decodeTurnData(turnAcc.data),
    };
  }

  /**
   * Get human-readable seat info for all players.
   */
  async getSeats(): Promise<SeatInfo[]> {
    const state = await this.getMatchState();
    const seats: SeatInfo[] = [];
    for (let i = 0; i < state.players.playerCount; i++) {
      seats.push({
        seat: i,
        pubkey: state.players.players[i],
        alive: isAlive(state.state.aliveMask, i),
        bullets: state.players.bullets[i],
        mirrors: state.players.mirrors[i],
        hitsReceived: state.players.hitsReceived[i],
        protectLock: state.players.protectLock[i],
      });
    }
    return seats;
  }

  /**
   * Print a human-readable match status.
   */
  async printStatus(): Promise<void> {
    const state = await this.getMatchState();
    const s = state.state;

    console.log("=== Match Status ===");
    console.log(`Match ID: ${s.matchId}`);
    console.log(`Status: ${STATUS_NAMES[s.status] || s.status}`);
    console.log(`Phase: ${PHASE_NAMES[s.phase] || s.phase}`);
    console.log(`Turn: ${s.turn}`);
    console.log(
      `Alive: ${s.aliveCount} (mask: 0b${s.aliveMask.toString(2).padStart(state.players.playerCount, "0")})`,
    );
    console.log(`Committed: ${s.committedCount}, Revealed: ${s.revealedCount}`);
    console.log("");

    const seats = [];
    for (let i = 0; i < state.players.playerCount; i++) {
      seats.push({
        seat: i,
        pubkey: state.players.players[i].toBase58().slice(0, 8) + "...",
        alive: isAlive(s.aliveMask, i) ? "ALIVE" : "DEAD",
        bullets: state.players.bullets[i],
        mirrors: state.players.mirrors[i],
        hits: state.players.hitsReceived[i],
        protectLock: state.players.protectLock[i],
      });
    }
    console.table(seats);

    if (s.status === 2 && s.winnerCount > 0) {
      console.log("\nWinners:");
      for (let i = 0; i < s.winnerCount; i++) {
        console.log(`  ${s.winners[i].toBase58()}`);
      }
    }
  }

  // ── Decoders ────────────────────────────────────────────────────────
  // BOLT component accounts have an 8-byte discriminator + optional bolt metadata.
  // The actual data layout matches the struct fields in order.

  private decodeMatchConfig(data: Buffer): MatchConfigData {
    // 8-byte discriminator, then fields
    let offset = 8;
    return {
      minPlayers: data.readUInt8(offset++),
      maxPlayers: data.readUInt8(offset++),
      commitDurationSecs: data.readUInt16LE(offset),
      revealDurationSecs: ((offset += 2), data.readUInt16LE(offset)),
      protectLockTurns: ((offset += 2), data.readUInt8(offset++)),
      bulletsCap: data.readUInt8(offset++),
      mirrorsCap: data.readUInt8(offset++),
      lootMode: data.readUInt8(offset++),
      winMode: data.readUInt8(offset++),
    };
  }

  private decodeMatchState(data: Buffer): MatchStateData {
    let offset = 8; // skip discriminator
    const matchId = data.readBigUInt64LE(offset);
    offset += 8;
    const status = data.readUInt8(offset++);
    const phase = data.readUInt8(offset++);
    const turn = data.readUInt16LE(offset);
    offset += 2;
    const aliveMask = data.readUInt16LE(offset);
    offset += 2;
    const aliveCount = data.readUInt8(offset++);
    const seed = new Uint8Array(data.subarray(offset, offset + 32));
    offset += 32;
    const commitDeadline = data.readBigInt64LE(offset);
    offset += 8;
    const revealDeadline = data.readBigInt64LE(offset);
    offset += 8;
    const committedCount = data.readUInt8(offset++);
    const revealedCount = data.readUInt8(offset++);
    const winners: PublicKey[] = [];
    for (let i = 0; i < 4; i++) {
      winners.push(new PublicKey(data.subarray(offset, offset + 32)));
      offset += 32;
    }
    const winnerCount = data.readUInt8(offset++);
    const finalStateHash = new Uint8Array(data.subarray(offset, offset + 32));
    offset += 32;
    const transcriptHash = new Uint8Array(data.subarray(offset, offset + 32));

    return {
      matchId,
      status,
      phase,
      turn,
      aliveMask,
      aliveCount,
      seed,
      commitDeadline,
      revealDeadline,
      committedCount,
      revealedCount,
      winners,
      winnerCount,
      finalStateHash,
      transcriptHash,
    };
  }

  private decodePlayers(data: Buffer): PlayersData {
    let offset = 8; // skip discriminator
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

  private decodeTurnData(data: Buffer): TurnDataData {
    let offset = 8; // skip discriminator
    const commitHashes: Uint8Array[] = [];
    for (let i = 0; i < 4; i++) {
      commitHashes.push(new Uint8Array(data.subarray(offset, offset + 32)));
      offset += 32;
    }
    const committed = data.readUInt16LE(offset);
    offset += 2;
    const revealed = data.readUInt16LE(offset);
    offset += 2;
    const actions = Array.from(data.subarray(offset, offset + 4));
    offset += 4;
    const targets = Array.from(data.subarray(offset, offset + 4));
    offset += 4;
    const salts: Uint8Array[] = [];
    for (let i = 0; i < 4; i++) {
      salts.push(new Uint8Array(data.subarray(offset, offset + 32)));
      offset += 32;
    }

    return { commitHashes, committed, revealed, actions, targets, salts };
  }
}

export {
  generateSalt,
  computeCommitHash,
  toNumberArray,
  isAlive,
} from "./helpers";
export * from "./types";
