import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState } from "react";
import { Character } from "./Character";
import { useGameState } from "../../hooks/useGameState";
import { Scene } from "./scene";
import { POSITIONS, ROTATIONS, PLAYER_SCALE } from "../utils/constants";

const PLAYER_COLORS = ["#ffffff", "#f89090", "#3aa6ff", "#840bbd"];

import { Preloader } from "../utils/Loader";
import GameCamera from "./camera";
import Lights from "./lights";

export function getCharacterPosition(seat: number): [number, number, number] {
  return POSITIONS[seat] || [0, 0, 0];
}

export function Arena() {
  const players = useGameState((s) => s.players);
  const selectedTarget = useGameState((s) => s.selectedTarget);
  const phase = useGameState((s) => s.phase);
  const gameResetCount = useGameState((s) => s.gameResetCount);

  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      dpr={1}
      camera={{ fov: 50 }}
    >
      <Preloader />
      <GameCamera phase={phase} />
      <Lights />
      <Scene position={[0, -4.15, 0]} rotation={[0, 0, 0]} scale={[5, 5, 5]} />

      <Suspense fallback={null}>
        {phase !== "landing" &&
          players.map((player, i) => (
            <Character
              key={`${i}-${gameResetCount}`}
              seat={i}
              position={POSITIONS[i]}
              name={player.name}
              alive={player.alive}
              bullets={player.bullets}
              hitsReceived={player.hitsReceived}
              protectLock={player.protectLock}
              scale={PLAYER_SCALE}
              rotation={ROTATIONS[i]}
              color={PLAYER_COLORS[i]}
              isHuman={i === 0}
              phase={phase}
              isTarget={i === selectedTarget}
            />
          ))}
      </Suspense>
    </Canvas>
  );
}
