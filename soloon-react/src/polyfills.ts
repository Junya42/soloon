import { Buffer } from "buffer";
import process from "process";

// Make Buffer and process available globally for Solana/Anchor SDK
(window as unknown as Record<string, unknown>).Buffer = Buffer;
(window as unknown as Record<string, unknown>).process = process;
