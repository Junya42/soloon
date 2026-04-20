import { PublicKey } from "@solana/web3.js";
import { ActionType, ACTION_SHOOT } from "./types";

/**
 * Generate a random 32-byte salt for commit-reveal.
 */
export function generateSalt(): Uint8Array {
  const salt = new Uint8Array(32);
  crypto.getRandomValues(salt);
  return salt;
}

/**
 * Compute the commit hash for a given action.
 *
 * commit_hash = SHA256(action_type || target || salt || match_id_le || turn_le || player_pubkey)
 *
 * Must match the on-chain hash computation in reveal_action.
 */
export async function computeCommitHash(
  actionType: ActionType,
  target: number,
  salt: Uint8Array,
  matchId: bigint | number,
  turn: number,
  playerPubkey: PublicKey
): Promise<Uint8Array> {
  const matchIdBuf = new Uint8Array(8);
  const view = new DataView(matchIdBuf.buffer);
  view.setBigUint64(0, BigInt(matchId), true);

  const totalLen = 1 + 1 + 32 + 8 + 2 + 32;
  const buf = new Uint8Array(totalLen);
  let offset = 0;

  buf[offset++] = actionType;
  buf[offset++] = target;
  buf.set(salt, offset);
  offset += 32;
  buf.set(matchIdBuf, offset);
  offset += 8;
  buf[offset++] = turn & 0xff;
  buf[offset++] = (turn >> 8) & 0xff;
  buf.set(playerPubkey.toBytes(), offset);

  const digest = await crypto.subtle.digest("SHA-256", buf);
  return new Uint8Array(digest);
}

/**
 * Encode an action as a human-readable string for display.
 */
export function encodeAction(
  actionType: ActionType,
  target: number
): string {
  switch (actionType) {
    case 0:
      return "NOOP";
    case 1:
      return "PROTECT";
    case 2:
      return "RELOAD";
    case 3:
      return "MIRROR";
    case 4:
      return `SHOOT(${target})`;
    default:
      return `UNKNOWN(${actionType})`;
  }
}

/**
 * Check if a seat is alive given the alive_mask bitset.
 */
export function isAlive(aliveMask: number, seat: number): boolean {
  return (aliveMask & (1 << seat)) !== 0;
}

/**
 * Count alive players from alive_mask.
 */
export function countAlive(aliveMask: number, playerCount: number): number {
  let count = 0;
  for (let i = 0; i < playerCount; i++) {
    if (aliveMask & (1 << i)) count++;
  }
  return count;
}

/**
 * Convert a Uint8Array to an array of numbers (for JSON serialization).
 */
export function toNumberArray(bytes: Uint8Array): number[] {
  return Array.from(bytes);
}
