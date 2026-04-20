import { Keypair, Connection, PublicKey, Transaction } from "@solana/web3.js";
import type * as anchor from "@coral-xyz/anchor";

export class KpWallet implements anchor.Wallet {
  constructor(readonly payer: Keypair) {}

  get publicKey() {
    return this.payer.publicKey;
  }

  async signTransaction<
    T extends Transaction | anchor.web3.VersionedTransaction,
  >(tx: T): Promise<T> {
    if (tx instanceof Transaction) tx.partialSign(this.payer);
    return tx;
  }

  async signAllTransactions<
    T extends Transaction | anchor.web3.VersionedTransaction,
  >(txs: T[]): Promise<T[]> {
    for (const tx of txs) {
      if (tx instanceof Transaction) tx.partialSign(this.payer);
    }
    return txs;
  }
}

/**
 * Load keypair from public/id.json (your Solana CLI wallet).
 * Place your ~/.config/solana/id.json in app/public/id.json
 */
export async function loadKeypairFromIdJson(): Promise<Keypair> {
  const res = await fetch("/id.json");
  if (!res.ok) throw new Error("Could not load /id.json — copy your wallet to app/public/id.json");
  const secretKey = new Uint8Array(await res.json());
  return Keypair.fromSecretKey(secretKey);
}

export async function ensureFunded(
  connection: Connection,
  pubkey: PublicKey,
  minLamports = 0.1 * 1e9,
): Promise<number> {
  const balance = await connection.getBalance(pubkey);
  if (balance < minLamports) {
    const sig = await connection.requestAirdrop(pubkey, 2 * 1e9);
    await connection.confirmTransaction(sig, "confirmed");
    return connection.getBalance(pubkey);
  }
  return balance;
}
