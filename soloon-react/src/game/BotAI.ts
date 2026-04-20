import {
  ACTION_NOOP,
  ACTION_PROTECT,
  ACTION_RELOAD,
  ACTION_SHOOT,
  type ActionType,
} from "@client/types";

import type { PlayerStats } from "../hooks/useGameState";

export interface BotDecision {
  action: ActionType;
  target: number;
}

export interface BotMemory {
  // seat -> count of shots received
  receivedShots: Record<number, number>;
  // seat -> 0-100 score
  aggressivity: Record<number, number>;
}

interface BotCurrentState {
  bullets: number;
  hits: number;
  hp: number;
  lock: number;
  canProtect: boolean;
}

export function botDecide(
  seat: number,
  bullets: number[],
  hitsReceived: number[],
  protectLock: number[],
  aliveMask: number,
  playerCount: number,
  stats: PlayerStats[],
  turn: number,
  memory: BotMemory,
): BotDecision {
  const currentState = {
    bullets: bullets[seat],
    hp: Math.max(0, 3 - hitsReceived[seat]),
    hits: hitsReceived[seat],
    lock: protectLock[seat],
    canProtect: protectLock[seat] !== 0,
  };

  // Retrieve alive players
  const enemies: number[] = [];
  for (let i = 0; i < playerCount; i++) {
    if (i !== seat && (aliveMask & (1 << i)) !== 0) {
      enemies.push(i);
    }
  }

  if (enemies.length === 0) {
    return { action: ACTION_NOOP as ActionType, target: 255 };
  }

  // Calculate Adaptation Factor (0.0 to 1.0)
  // Increases by 0.25 each turn (25%). Reaches 1.0 at turn 5 (2nd turn = 0.25, 3rd = 0.5, etc.)
  const adaptation = Math.min(1.0, (turn - 1) * 0.25);

  // Normalize Aggressivity
  // Ensure sum is 100 across alive enemies
  let totalAgg = 0;
  for (const e of enemies) totalAgg += memory.aggressivity[e] || 0;

  if (totalAgg === 0) {
    // Distribute evenly if 0
    const val = 100 / enemies.length;
    for (const e of enemies) memory.aggressivity[e] = val;
  } else {
    // Renormalize
    for (const e of enemies) {
      memory.aggressivity[e] = ((memory.aggressivity[e] || 0) / totalAgg) * 100;
    }
  }

  // --- Decision Making ---

  // Determine if we use behavioral logic
  // At 100% adaptation, 50% chance to use behavioral.
  const useBehavioral = Math.random() < 0.5 * adaptation;

  if (useBehavioral) {
    return behavioralDecision(
      seat,
      bullets,
      stats,
      memory,
      enemies,
      currentState,
    );
  }

  return staticDecision(bullets, hitsReceived, currentState, enemies);
}

function staticDecision(
  bullets: number[],
  hitsReceived: number[],
  currentState: BotCurrentState,
  enemies: number[],
): BotDecision {
  // Threats = players with bullets
  // Dying = 1 HP
  const threats: number[] = [];
  const dying: number[] = [];

  for (const e of enemies) {
    if (bullets[e] > 0) threats.push(e);
    if (3 - hitsReceived[e] === 1) dying.push(e);
  }

  let maxDyingBullets = -1;
  for (const e of dying) {
    if (bullets[e] > maxDyingBullets) maxDyingBullets = bullets[e];
  }

  // 1- Defensive state with possibility to strike back
  if (currentState.hp === 1 && currentState.canProtect && threats.length > 0) {
    const isFinalBattle = enemies.length === dying.length;
    if (isFinalBattle && currentState.bullets > 0 && Math.random() < 0.5) {
      // Try to gamble the victory
      const candidates = dying.filter((e) => bullets[e] === maxDyingBullets);
      const target = candidates[Math.floor(Math.random() * candidates.length)];
      return { action: ACTION_SHOOT as ActionType, target };
    } else {
      // Safe protection
      return { action: ACTION_PROTECT as ActionType, target: 255 };
    }
  }

  // 2- Preemptive defense
  if (
    currentState.hp > 1 &&
    threats.length >= currentState.hp &&
    currentState.canProtect &&
    Math.random() < 0.2
  ) {
    return { action: ACTION_PROTECT as ActionType, target: 255 };
  }

  // 3- Finish off dying targets (75% chance)
  // If the random roll fails, we skip this block and fall through to step 4
  if (dying.length > 0 && currentState.bullets > 0 && Math.random() < 0.75) {
    // Find the best target to kill
    const candidates = dying.filter((e) => bullets[e] === maxDyingBullets);
    const target = candidates[Math.floor(Math.random() * candidates.length)];

    return { action: ACTION_SHOOT as ActionType, target };
  }

  // 4- Shoot the best player
  // This runs if there are no dying enemies OR if the 25% chance occurred above
  if (currentState.bullets > 0) {
    // Calculate best score (highest bullets, highest hp)
    let bestScore = -1;
    for (const e of enemies) {
      const score = bullets[e] * 10 + Math.max(0, 3 - hitsReceived[e]);
      if (score > bestScore) bestScore = score;
    }

    // Get the best targets
    const candidates = enemies.filter(
      (e) => bullets[e] * 10 + Math.max(0, 3 - hitsReceived[e]) === bestScore,
    );

    // Choose randomly among them
    const target = candidates[Math.floor(Math.random() * candidates.length)];

    return { action: ACTION_SHOOT as ActionType, target };
  }

  // 5- Reload
  return { action: ACTION_RELOAD as ActionType, target: 255 };
}

function behavioralDecision(
  seat: number,
  bullets: number[],
  stats: PlayerStats[],
  memory: BotMemory,
  enemies: number[],
  currentState: BotCurrentState,
): BotDecision {
  const myStats = stats[seat];
  const anyThreats = enemies.some((e) => bullets[e] > 0);

  // If I have no bullets, can protect, and I have a predictable pattern, rand protect.
  if (
    anyThreats &&
    currentState.bullets === 0 &&
    currentState.canProtect &&
    myStats.reloadPercent > 30 &&
    myStats.shootPercent > 30 &&
    myStats.protectPercent < 20
  ) {
    // 50% chance to Protect instead of Reload
    if (Math.random() < 0.5) {
      return { action: ACTION_PROTECT as ActionType, target: 255 };
    }
  }

  // Identify Threats & Targets
  // Weight candidates by aggressivity
  let candidates = enemies.map((e) => ({
    seat: e,
    score: memory.aggressivity[e] || 0,
  }));

  // Modifiers based on behavioral patterns

  // A. Crouch Avoidance
  // Reduce score if target hides a lot
  candidates = candidates.map((c) => {
    const s = stats[c.seat];
    if (s.consecutiveHides > 1) return { ...c, score: c.score * 0.5 }; // Penalty on aggressivity
    return c;
  });

  // B. Counter-Focus
  // Check lastTargets
  candidates = candidates.map((c) => {
    const s = stats[c.seat];
    const targetedMeCount = s.lastTargets.filter((t) => t === seat).length;
    if (targetedMeCount >= 2) return { ...c, score: c.score * 1.5 }; // Boost aggressivity
    return c;
  });

  // C. Pattern Exploitation (Reload punishment)
  // If enemy shoots, they might reload.
  candidates = candidates.map((c) => {
    const s = stats[c.seat];
    const lastAction = s.actionHistory[0];
    if (
      lastAction === ACTION_SHOOT &&
      s.reloadPercent > 30 &&
      s.protectPercent < 20
    ) {
      return { ...c, score: c.score * 1.3 }; // Boost aggressivity
    }
    return c;
  });

  // Select Target based on weighted score
  candidates.sort((a, b) => b.score - a.score);

  const bestTarget = candidates[0].seat;

  // If we have bullets, Shoot best target
  if (currentState.bullets > 0) {
    return { action: ACTION_SHOOT as ActionType, target: bestTarget };
  } else {
    // Reload
    return { action: ACTION_RELOAD as ActionType, target: 255 };
  }
}
