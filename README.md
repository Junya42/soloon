


# Soloon

**A turn-based multiplayer shooter on Solana, split between a React 3D client and MagicBlock-powered on-chain programs.**

<p>
  <img alt="Solana" src="https://img.shields.io/badge/Solana-Devnet-9945FF?logo=solana&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" />
  <img alt="Rust" src="https://img.shields.io/badge/Rust-Programs-000000?logo=rust&logoColor=white" />
  <img alt="Anchor" src="https://img.shields.io/badge/Anchor-Solana%20Framework-4A5568" />
  <img alt="MagicBlock" src="https://img.shields.io/badge/MagicBlock-Ephemeral%20Rollups-0EA5E9" />
</p>

---
https://github.com/user-attachments/assets/034eb0c5-e93c-4479-a1f6-8a3bba387d2e

## About

Soloon is a turn-based commit-reveal game where all players pick actions simultaneously, then resolve outcomes on-chain.

This repository is a **demo aggregator** that groups frontend and backend into one place for easier access.

The original source repositories are:
- Frontend: [https://github.com/TNTXdotai/soloon](https://github.com/TNTXdotai/soloon)
- On-chain programs (backend): [https://github.com/TNTXdotai/soloon-programs-magicblock](https://github.com/TNTXdotai/soloon-programs-magicblock)

Both source repositories contain their full history and commits. This repo exists to bundle both parts into a single workspace and make the demo easier to run and review.

---

## Repository Structure

```
.
├── soloon-react/                 # React + Three.js game client
│   └── README.md                 # Frontend setup and gameplay docs
└── soloon-programs-magicblock/   # Anchor/BOLT on-chain game programs
    └── README.md                 # Programs architecture, build, deploy
```

---

## Subprojects

| Project | Purpose | Main Stack |
|---------|---------|------------|
| `soloon-react` | 3D UI, match flow, wallet/client orchestration | React, TypeScript, Three.js, Vite |
| `soloon-programs-magicblock` | Commit-reveal protocol and deterministic turn resolution | Rust, Anchor, BOLT ECS, MagicBlock |

---

## Quick Start

### 1) Frontend

```bash
cd soloon-react
npm install
npm run dev
```

### 2) On-chain programs

```bash
cd soloon-programs-magicblock
anchor build
```

For deployment and program-level details, see:
- `soloon-react/README.md`
- `soloon-programs-magicblock/README.md`

---

## Prerequisites

- Node.js v18+
- npm (or yarn)
- Rust toolchain
- Solana CLI
- Anchor CLI
- Solana devnet wallet funded with test SOL

---

## Notes

- The frontend and programs can evolve independently, but game rules should stay aligned across both repositories.
- If you change on-chain component layouts or system logic, rebuild and redeploy affected programs before frontend integration testing.
