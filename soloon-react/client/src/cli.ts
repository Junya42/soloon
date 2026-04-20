#!/usr/bin/env node
import { Command } from "commander";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { GameClient } from "./client";
import {
  ACTION_NOOP,
  ACTION_PROTECT,
  ACTION_RELOAD,
  ACTION_MIRROR,
  ACTION_SHOOT,
  ActionType,
} from "./types";
import { computeCommitHash, generateSalt, toNumberArray } from "./helpers";

const program = new Command();

function loadKeypair(keypairPath?: string): Keypair {
  const resolvedPath =
    keypairPath || path.join(os.homedir(), ".config", "solana", "id.json");
  const raw = JSON.parse(fs.readFileSync(resolvedPath, "utf-8"));
  return Keypair.fromSecretKey(new Uint8Array(raw));
}

function getProvider(rpcUrl: string, keypairPath?: string): anchor.AnchorProvider {
  const connection = new Connection(rpcUrl, "confirmed");
  const keypair = loadKeypair(keypairPath);
  const wallet = new anchor.Wallet(keypair);
  return new anchor.AnchorProvider(connection, wallet, {
    commitment: "confirmed",
  });
}

function parseAction(actionStr: string): ActionType {
  switch (actionStr.toLowerCase()) {
    case "noop":
    case "0":
      return ACTION_NOOP;
    case "protect":
    case "1":
      return ACTION_PROTECT;
    case "reload":
    case "2":
      return ACTION_RELOAD;
    case "mirror":
    case "3":
      return ACTION_MIRROR;
    case "shoot":
    case "4":
      return ACTION_SHOOT;
    default:
      throw new Error(`Unknown action: ${actionStr}`);
  }
}

program
  .name("007")
  .description("CLI for the 007 Turn-Based Shooter on Solana")
  .version("0.1.0");

program
  .command("create")
  .description("Create a new match")
  .requiredOption("--match-id <id>", "Match ID (u64)", parseInt)
  .requiredOption("--players <keys...>", "Player public keys (base58)")
  .option("--rpc <url>", "RPC URL", "http://localhost:8899")
  .option("--keypair <path>", "Path to keypair JSON")
  .option("--commit-duration <secs>", "Commit phase duration", parseInt)
  .option("--reveal-duration <secs>", "Reveal phase duration", parseInt)
  .action(async (opts) => {
    const provider = getProvider(opts.rpc, opts.keypair);
    const client = new GameClient(provider);

    await client.setupMatchEntity();
    await client.createMatch({
      matchId: opts.matchId,
      playerCount: opts.players.length,
      playerKeys: opts.players,
      commitDurationSecs: opts.commitDuration,
      revealDurationSecs: opts.revealDuration,
    });

    console.log(`\nMatch created successfully!`);
    console.log(`World: ${client.worldPda!.toBase58()}`);
    console.log(`Entity: ${client.entityPda!.toBase58()}`);
    await client.printStatus();
  });

program
  .command("commit")
  .description("Commit an action for the current turn")
  .requiredOption("--action <type>", "Action: noop/protect/reload/mirror/shoot")
  .option("--target <seat>", "Target seat (for shoot)", parseInt, 255)
  .requiredOption("--world <pubkey>", "World PDA")
  .requiredOption("--entity <pubkey>", "Entity PDA")
  .requiredOption("--match-id <id>", "Match ID", parseInt)
  .requiredOption("--turn <num>", "Current turn number", parseInt)
  .option("--rpc <url>", "RPC URL", "http://localhost:8899")
  .option("--keypair <path>", "Path to keypair JSON")
  .action(async (opts) => {
    const provider = getProvider(opts.rpc, opts.keypair);
    const client = new GameClient(provider);
    client.worldPda = new PublicKey(opts.world);
    client.entityPda = new PublicKey(opts.entity);

    const actionType = parseAction(opts.action);
    const { salt, commitHash, sig } = await client.commitAction(
      actionType,
      opts.target,
      BigInt(opts.matchId),
      opts.turn
    );

    // Save salt to file so player can reveal later
    const saltFile = `salt-${opts.matchId}-${opts.turn}-${provider.wallet.publicKey.toBase58().slice(0, 8)}.json`;
    fs.writeFileSync(
      saltFile,
      JSON.stringify({
        matchId: opts.matchId,
        turn: opts.turn,
        actionType,
        target: opts.target,
        salt: toNumberArray(salt),
        commitHash: toNumberArray(commitHash),
      })
    );
    console.log(`Salt saved to ${saltFile} — you'll need this to reveal!`);
  });

program
  .command("reveal")
  .description("Reveal a previously committed action")
  .requiredOption("--salt-file <path>", "Path to salt file from commit")
  .requiredOption("--world <pubkey>", "World PDA")
  .requiredOption("--entity <pubkey>", "Entity PDA")
  .option("--rpc <url>", "RPC URL", "http://localhost:8899")
  .option("--keypair <path>", "Path to keypair JSON")
  .action(async (opts) => {
    const provider = getProvider(opts.rpc, opts.keypair);
    const client = new GameClient(provider);
    client.worldPda = new PublicKey(opts.world);
    client.entityPda = new PublicKey(opts.entity);

    const saltData = JSON.parse(fs.readFileSync(opts.saltFile, "utf-8"));
    await client.revealAction(
      saltData.actionType,
      saltData.target,
      new Uint8Array(saltData.salt)
    );
    console.log("Action revealed successfully!");
  });

program
  .command("resolve")
  .description("Resolve the current turn")
  .requiredOption("--world <pubkey>", "World PDA")
  .requiredOption("--entity <pubkey>", "Entity PDA")
  .option("--rpc <url>", "RPC URL", "http://localhost:8899")
  .option("--keypair <path>", "Path to keypair JSON")
  .action(async (opts) => {
    const provider = getProvider(opts.rpc, opts.keypair);
    const client = new GameClient(provider);
    client.worldPda = new PublicKey(opts.world);
    client.entityPda = new PublicKey(opts.entity);

    await client.resolveTurn();
    console.log("Turn resolved!");
    await client.printStatus();
  });

program
  .command("status")
  .description("Show current match status")
  .requiredOption("--world <pubkey>", "World PDA")
  .requiredOption("--entity <pubkey>", "Entity PDA")
  .option("--rpc <url>", "RPC URL", "http://localhost:8899")
  .option("--keypair <path>", "Path to keypair JSON")
  .action(async (opts) => {
    const provider = getProvider(opts.rpc, opts.keypair);
    const client = new GameClient(provider);
    client.worldPda = new PublicKey(opts.world);
    client.entityPda = new PublicKey(opts.entity);

    // Need to derive component PDAs for fetching
    const { FindComponentPda } = await import("@magicblock-labs/bolt-sdk");
    const ids = (await import("./types")).PROGRAM_IDS;
    client.matchConfigPda = FindComponentPda({ componentId: ids.matchConfig, entity: client.entityPda });
    client.matchStatePda = FindComponentPda({ componentId: ids.matchState, entity: client.entityPda });
    client.playersPda = FindComponentPda({ componentId: ids.players, entity: client.entityPda });
    client.turnDataPda = FindComponentPda({ componentId: ids.turnData, entity: client.entityPda });

    await client.printStatus();
  });

program
  .command("end")
  .description("End a finished match")
  .requiredOption("--world <pubkey>", "World PDA")
  .requiredOption("--entity <pubkey>", "Entity PDA")
  .option("--rpc <url>", "RPC URL", "http://localhost:8899")
  .option("--keypair <path>", "Path to keypair JSON")
  .action(async (opts) => {
    const provider = getProvider(opts.rpc, opts.keypair);
    const client = new GameClient(provider);
    client.worldPda = new PublicKey(opts.world);
    client.entityPda = new PublicKey(opts.entity);

    await client.endMatch();
    console.log("Match ended!");
  });

program.parse(process.argv);
