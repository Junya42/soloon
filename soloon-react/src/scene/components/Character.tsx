import { useState, useEffect, useRef, useMemo } from "react";
import { useFrame, createPortal } from "@react-three/fiber";
import { Group, Color, Object3D } from "three";
import { Player } from "../entities/Player";
import { Html } from "@react-three/drei";
import { useGameState } from "../../hooks/useGameState";
import { POSITIONS } from "../utils/constants";
import { MuzzleFlash } from "./MuzzleFlash";
import { clone as cloneModel } from "three/addons/utils/SkeletonUtils.js";
import { useGameGLTF, PLAYER_URL } from "../utils/Loader";

interface Props {
  seat: number;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  name: string;
  alive: boolean;
  bullets: number;
  hitsReceived: number;
  protectLock: number;
  color: string;
  isHuman: boolean;
  phase: string;
  isTarget?: boolean;
}

const BULLET_SLOTS = Array.from({ length: 6 });
const HEART_SLOTS = Array.from({ length: 3 });

export function Character({
  position,
  rotation,
  scale,
  name,
  alive,
  bullets,
  hitsReceived,
  protectLock,
  color,
  isHuman,
  phase,
  isTarget,
  seat,
}: Props) {
  const trigger = useGameState((s) => s.triggerMap[seat]);
  const selectedTarget = useGameState((s) => s.selectedTarget);
  const talk = useGameState((s) => s.talkMap[seat]);
  const showFlash = useGameState((s) => s.shootFlash[seat]);
  const lastTriggerId = useRef<number>(0);
  const groupRef = useRef<Group>(null);
  const [gunBone, setGunBone] = useState<Object3D | null>(null);

  const { scene, animations } = useGameGLTF(PLAYER_URL);

  const clone = useMemo(() => cloneModel(scene) as Group, [scene]);

  const [player, setPlayer] = useState<Player | null>(null);

  console.log("selectedTarget", selectedTarget);

  // Initialize player and find gun bone for muzzle flash
  useEffect(() => {
    const p = new Player(clone, animations);
    setPlayer(p);

    // Initial setup
    p.setTransform(undefined, rotation, scale);
    if (!isHuman) {
      const c = new Color(alive ? color : "#333");
      p.setPixelColor(c);
    }

    let foundBone: Object3D | null = null;
    clone.traverse((child) => {
      if (child.name === "f_index02R001") {
        foundBone = child;
      }
    });

    if (!foundBone) {
      clone.traverse((child) => {
        if (child.name === "MuzzleBone") {
          foundBone = child;
        }
        if (
          child.type === "Bone" &&
          (child.name.includes("RightHand") || child.name.includes("Hand_R"))
        ) {
          foundBone = child;
        }
        if (child.name === "Gun" || child.name === "Weapon_R") {
          foundBone = child;
        }
      });
    }

    setGunBone(foundBone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clone, animations]);

  useEffect(() => {
    if (player && trigger && trigger.id !== lastTriggerId.current) {
      lastTriggerId.current = trigger.id;
      const loop = trigger.animation === "Idle";
      player.playAnimation(trigger.animation, loop);

      if (trigger.targetSeat !== undefined) {
        const targetPos = POSITIONS[trigger.targetSeat];
        if (targetPos && player.mesh) {
          player.lookAt(targetPos[0], targetPos[2]);
        }
      }

      if (trigger.animation === "Idle" && rotation && !isHuman) {
        player.setTransform(undefined, rotation, undefined);
      }
    }
  }, [trigger, player, rotation, isHuman]);

  useEffect(() => {
    if (isHuman && player && selectedTarget !== undefined) {
      if (selectedTarget === seat) return;
      const targetPos = POSITIONS[selectedTarget];
      if (targetPos && player.mesh) {
        const xPos = selectedTarget === 3 ? targetPos[0] / 3 : targetPos[0];
        player.lookAt(xPos, targetPos[2]);
      }
    }
  }, [isHuman, player, selectedTarget, seat]);

  useFrame((_, delta) => {
    if (player) {
      player.update(delta);
    }
  });

  const currentHP = Math.max(0, 3 - hitsReceived);

  return (
    <group position={position}>
      <group ref={groupRef}>
        {player && player.mesh && <primitive object={player.mesh} />}
        {gunBone &&
          createPortal(
            <group
              position={
                gunBone.name === "MuzzleBone"
                  ? [0, 0, 0]
                  : gunBone.name === "f_index02R001"
                    ? [0, 0.5, 0]
                    : [0.1, 0.4, 0.2]
              }
              rotation={[0, 0, Math.PI / 2]}
            >
              <MuzzleFlash active={!!showFlash} />
            </group>,
            gunBone,
          )}
      </group>

      {/* Name tag + State infos + talk bubble */}
      {(phase === "playing" ||
        phase === "processing" ||
        phase === "turn-result") && (
          <Html position={[0, isHuman? 5.5 : 5.8, 0]} center={true} zIndexRange={[40, 0]}>
            <div className={`${isHuman ? "!ml-[4rem] sm:!ml-0" : ""}`}>
              <div
                className={`flex flex-col items-center gap-1 pointer-events-none select-none font-bronco ${currentHP < 1 && "opacity-40 grayscale"}`}
              >
                {/* Talk Bubble */}
                {talk && (
                  <div className="mb-2 bg-white text-black !px-2 rounded-2xl border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] relative animate-bounce-in">
                    <div className="text-sm uppercase tracking-wider whitespace-nowrap">
                      {talk}
                    </div>
                  </div>
                )}

                <div
                  className={`text-lg tracking-widest border rounded bg-[#1a120b]/90 whitespace-nowrap !px-3 mb-1 shadow-lg transition-colors duration-200 ${isTarget ? "border-red-500 text-red-500" : "border-[#5d4632]"
                    } ${isHuman && !isTarget ? "text-[#e8dcc0]" : ""} ${!isHuman && !isTarget ? "text-white" : ""
                    }`}
                >
                  {name}
                </div>

                {alive && (
                  <div className="flex gap-2 items-center bg-[#1a120b]/90 !px-3 h-6 rounded border border-[#5d4632] shadow-md">
                    <div className="flex gap-1">
                      {BULLET_SLOTS.map((_, i) => (
                        <div
                          key={i}
                          className={`w-1.5 h-3.5 rounded-sm ${i < bullets
                              ? "bg-[#ffb042] shadow-[0_0_4px_#ffb042]"
                              : "bg-[#3e2b1f]"
                            }`}
                        />
                      ))}
                    </div>

                    <div className="flex gap-1 border-l border-[#5d4632] !pl-2 !ml-1">
                      {HEART_SLOTS.map((_, i) => {
                        const isActive = i < currentHP;
                        return (
                          <svg
                            key={i}
                            viewBox="0 0 24 24"
                            className={`w-3.5 h-3.5 drop-shadow-sm transition-colors ${isActive ? "fill-red-500" : "fill-[#3e2b1f]"
                              }`}
                          >
                            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                          </svg>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Html>
        )}
    </group>
  );
}
