# Soloon — On-Chain Programs

**Solana programs that power Soloon's commit-reveal, turn-based game loop on MagicBlock Ephemeral Rollups.**

<p>
  <img alt="Solana" src="https://img.shields.io/badge/Solana-Devnet-9945FF?logo=solana&logoColor=white" />
  <img alt="Rust" src="https://img.shields.io/badge/Rust-1.7x-000000?logo=rust&logoColor=white" />
  <img alt="Anchor" src="https://img.shields.io/badge/Anchor-0.31.x-4A5568" />
  <img alt="BOLT ECS" src="https://img.shields.io/badge/BOLT-ECS-22C55E" />
  <img alt="MagicBlock" src="https://img.shields.io/badge/MagicBlock-Ephemeral%20Rollups-0EA5E9" />
</p>

---

## About

This repository contains Soloon's on-chain logic: lobby/match setup, per-turn commit and reveal, and deterministic turn resolution.

Players choose an action simultaneously every turn, submit a commitment hash, then reveal their plaintext action. The protocol resolves all outcomes atomically on-chain, with state delegated to MagicBlock Ephemeral Rollups for low-latency gameplay before settling to Solana devnet.

### Core Mechanics

| Phase | What Happens |
|-------|---------------|
| **Commit** | Each alive player submits `SHA256(action || target || salt || match_id || turn || pubkey)` |
| **Reveal** | Each player reveals `(action, target, salt)` and the program verifies it against the stored hash |
| **Resolve** | `resolve_turn` applies actions in deterministic order, computes deaths, and advances the match |

---

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Programs** | Rust, Anchor |
| **ECS** | [BOLT ECS](https://github.com/magicblock-labs/bolt) v0.2.4 |
| **Rollup Runtime** | [MagicBlock Ephemeral Rollups](https://docs.magicblock.gg) |
| **Chain** | Solana Devnet |

---

## Prerequisites

- Rust toolchain
- Solana CLI
- Anchor CLI
- `bolt-lang` v0.2.4
- A funded Solana Devnet keypair

---

## Build & Deploy

```bash
# 1. Build all programs
anchor build

# 2. Deploy a specific program
anchor deploy --provider.cluster devnet --program-name <name>

# 3. If deploy fails due to buffer size
solana program extend <PROGRAM_ID> 10000 --url devnet

# 4. Optionally clean stale buffers
solana program close --buffers --url devnet
```

> After changing a component struct, redeploy all programs that reference that component.

---

## Game Rules Implemented On-Chain

### Actions (per turn)

| Code | Name | Effect |
|------|------|--------|
| 0 | Noop | Do nothing |
| 1 | Protect | Block incoming shots this turn (locked for N turns after being hit) |
| 2 | Reload | Gain 1 bullet (up to `bullets_cap`) |
| 3 | Mirror | Reflect a shot back at the shooter (consumes 1 mirror) |
| 4 | Shoot | Fire at a target seat (consumes 1 bullet) |

### Resolution details

- Missed commits or reveals default to `Noop`
- Protect/Mirror flags are derived before shot handling
- Reloads apply in ascending seat order
- Death threshold per player: `2 + SHA256(seed || pubkey)[0] % 5`
- Winners are written to `match_state.winners` (`win_mode = 0`, LastAlive)

---

## Project Structure

```
.
├── Anchor.toml
├── Cargo.toml
├── programs/
│   └── lobby/               # Entry-fee escrow and match queue
└── programs-ecs/
    ├── components/
    │   ├── match-config/    # Match parameters (durations, caps, modes)
    │   ├── match-state/     # Match lifecycle, phase, alive mask, transcript
    │   ├── players/         # Per-seat inventories (bullets, mirrors, locks)
    │   └── turn-data/       # Per-turn commit hashes, reveals, actions, salts
    └── systems/
        ├── create-match/    # Initialize match components and first deadline
        ├── commit-action/   # Store commit hash for each seat
        ├── reveal-action/   # Verify pre-image and store action plaintext
        ├── resolve-turn/    # Apply all actions and advance the game
        └── end-match/       # Finalization/cleanup assertion hook
```

---

## Components

All components use `#[component(delegate)]` so they can run in Ephemeral Rollups.

| Component | Key Fields |
|-----------|------------|
| `MatchConfig` | `min_players`, `max_players`, `commit_duration_secs`, `reveal_duration_secs`, `protect_lock_turns`, `bullets_cap`, `mirrors_cap`, `loot_mode`, `win_mode` |
| `MatchState` | `match_id`, `status`, `phase`, `turn`, `alive_mask`, `alive_count`, `seed`, `commit_deadline`, `reveal_deadline`, `committed_count`, `revealed_count`, `winners`, `winner_count`, `transcript_hash`, `final_state_hash` |
| `Players` | `players`, `player_count`, `bullets`, `mirrors`, `hits_received`, `protect_lock` |
| `TurnData` | `commit_hashes`, `committed`, `revealed`, `actions`, `targets`, `salts` |

---

## Deployed Addresses (Devnet)

| Program | Address |
|---------|---------|
| `match_config` | `35GEdGYpCaZfafmtQoea5pgz4Y2G2ciYQXjwDm7dCGYv` |
| `match_state` | `AKnxJJqzHKy99bD2gqM5YdjSHMEbwDYrk69mzd2pb52Y` |
| `players` | `2mwqV9NyisXsRgKFQC62Ne1JhNLSYKxD2GuD75W7Rgcz` |
| `turn_data` | `DCwYD9hZjpL3RhnhYo3fLWby6YxahjeQ5Gd9ggsp9Mhi` |
| `create_match` | `EaXW3WKMewu7hzeDCJX4phpQj75uWtNse8aaqyAsguPy` |
| `commit_action` | `EtF5LQ9tAfbBD7ez4GxP3S4AbTRFZupdw6PFLB4qtfL4` |
| `reveal_action` | `3QSqmCakjVv3qGY4oD7hNzTHHE2LQQByU6Yj5iybkmxh` |
| `resolve_turn` | `DjN7EguTF3dhZ3S1ueFZDFNB4VeEXruPRdVJQ9LbMqZ` |
| `end_match` | `63aHmRtezLwdybGnSLDYU679CTFUB9JMhQfbst1zA5sb` |
| `lobby` | `4Uu75QspEnoCzdDp8QWQkMCfbL5aY6xkk14mccziPtdB` |
