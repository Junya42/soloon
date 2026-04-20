# Soloon

**A turn-based 3D shooter on Solana — outsmart three other outlaws in a Wild West showdown.**

<p>
  <img alt="Solana" src="https://img.shields.io/badge/Solana-Devnet-9945FF?logo=solana&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" />
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-r169-000000?logo=threedotjs&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white" />
</p>

---

## About

Soloon is a Western-themed turn-based duel where you face off against three AI-controlled bots / players inside a 3D saloon. Every turn, all four players choose an action **simultaneously** — the results play out with full 3D animations, gunshot SFX, and character dialogue.

Under the hood each turn runs through a **commit-reveal scheme** on Solana, delegated to a **MagicBlock Ephemeral Rollup** for near-instant confirmation. The game state (HP, bullets, alive mask, etc.) lives entirely on-chain.

### Core Mechanics

| Action | Effect |
|--------|--------|
| **Hide** | Block all incoming shots for one turn |
| **Shoot** | Fire at your selected target (costs 1 bullet) |
| **Reload** | Gain 1 bullet |

All actions resolve at the same time — shoot someone who chose to hide and you waste a bullet; reload while nobody is shooting and you build your ammo safely. Reading your opponents is the key to victory.

---

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS |
| **3D Engine** | Three.js, React Three Fiber, Drei |
| **Blockchain** | Solana Web3.js, Anchor, MagicBlock BOLT SDK, Ephemeral Rollups |
| **State** | Zustand |

---

## Prerequisites

- **Node.js** v18 or higher
- **npm** (ships with Node) or **yarn**
- **Solana CLI** — [install guide](https://solana.com/docs/intro/installation)
- A **Solana Devnet** wallet with some SOL for transaction fees

---

## Installation

```bash
# 1. Clone the repository
git clone https://github.com/your-org/outlaw-soloon.git
cd outlaw-soloon

# 2. Install dependencies
npm install

# 3. Set up your Solana wallet
#    Option A — generate a new keypair:
solana-keygen new --outfile public/id.json

#    Option B — copy an existing one:
cp ~/.config/solana/id.json public/id.json

# 4. Switch to devnet and fund the wallet
solana config set -ud
solana airdrop 2

# 5. Build the server
npm run build

# 6. Run it locally
npm run preview
```

Open **http://localhost:4173** in your browser and click **START MATCH**.

---

## How to Play

### Rules

- **4 players** — you (seat 0) versus three opponents.
- Each player starts with **3 HP** and **1 bullet**.
- Every turn, all players pick an action at the same time.
- A player is eliminated when their HP reaches 0.
- **Last one standing wins.** If all remaining players die on the same turn, the match is a draw.

### Controls

| Input | Action |
|-------|--------|
| `1` or **HIDE** button | Hide (block shots this turn) |
| `2` or **SHOOT** button | Shoot the selected target |
| `3` or **RELOAD** button | Reload (+1 bullet) |
| Arrow Left / Arrow Right | Cycle through enemy targets |

You can also click the target-cycle arrows on the HUD.

### Strategy Tips

- **Reload** is risky — you are exposed to shots while loading.
- **Hide** keeps you safe but wastes a turn. Use it when you expect incoming fire.
- **Shoot** a reloading enemy for a free hit; shooting someone who is hiding wastes your bullet.
- Watch the "Last Round" panel — it shows every player's previous action, helping you predict their next move.

---

## Project Structure

```
.
├── client/src/          # Shared types, helpers, and on-chain program IDs
├── public/
│   ├── assets/          # 3D models (player.glb, scene.glb)
│   ├── sfx/             # Sound effects and music
│   ├── actions/         # HUD action icons (SVG)
│   └── id.json          # Solana wallet keypair (gitignored)
├── src/
│   ├── main.tsx         # App entry point
│   ├── App.tsx          # Root component and turn orchestration
│   ├── game/
│   │   ├── GameManager.ts   # On-chain setup, commit-reveal, state decode
│   │   ├── BotAI.ts         # Bot decision engine (static + behavioral)
│   │   ├── BurnerWallet.ts  # Keypair loading and funding helpers
│   │   ├── TalkLogic.ts     # Character dialogue generation
│   │   └── PlayAudio.ts     # SFX manager
│   ├── scene/
│   │   ├── components/      # Three.js canvas, camera, lights, characters
│   │   ├── entities/        # Player mesh + animation controller
│   │   └── utils/           # Constants, asset loader
│   ├── ui/                  # React UI screens (Start, HUD, GameOver, Settings)
│   └── hooks/               # Zustand store (useGameState) and keyboard hook
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the Vite development server with HMR |
| `npm run build` | Type-check with `tsc` then produce a production build |
| `npm run preview` | Serve the production build locally |

---

## Built By

**[TNTX](https://tntx.ai)**
