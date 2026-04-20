import { useThree, useFrame } from "@react-three/fiber";
import {
  Vector3,
  Euler,
  Quaternion,
  PerspectiveCamera,
  MathUtils,
} from "three";
import { useRef, useEffect, useState, useMemo } from "react";

const RAW_KEYFRAMES = [
  {
    position: new Vector3(-49.48, 6.4, -56.27),
    rotation: new Euler(-3.09, -0.84, -3.1),
  },
  {
    position: new Vector3(-50.71, 4.39, -58.31),
    rotation: new Euler(3.11, -0.81, 3.12),
  },
  {
    position: new Vector3(-11.68, 6.88, -22.98),
    rotation: new Euler(2.89, -0.93, 2.94),
  },
  {
    position: new Vector3(-1.32, 7.79, -20.95),
    rotation: new Euler(-2.89, -0.19, -3.1),
  },
];

import { useGameState } from "../../hooks/useGameState";
import { POSITIONS } from "../utils/constants";

function SmartCamera({isMobile}: {isMobile: boolean}) {
  const { camera } = useThree();
  const selectedTarget = useGameState((s) => s.selectedTarget);
  const fovTime = useRef(0);
  const basePos = useMemo(() => {
    fovTime.current = 0;
    const pos = RAW_KEYFRAMES[3].position.clone();
    if (isMobile) {
      pos.x += 1.5;
      pos.z = -20;
    }
    return pos;
  }, [isMobile]);
  const baseRot = useMemo(
    () => new Quaternion().setFromEuler(RAW_KEYFRAMES[3].rotation),
    [],
  );

  const playerPos = useMemo(() => new Vector3(...POSITIONS[0]), []);

  // Calculate the "zero" angle - the angle for Seat 2 (Center) which fits the base camera
  const baseAngle = useMemo(() => {
    const seat2Pos = new Vector3(...POSITIONS[2]);
    const dir = seat2Pos.sub(playerPos).normalize();
    return Math.atan2(dir.x, dir.z);
  }, [playerPos]);

  // Current smoothed angle
  const currentAngle = useRef(baseAngle);

  // FOV Animation state
  const startFov = useRef(50);
  const targetFov = isMobile ? 90 : 70;

  useFrame((_, delta) => {
    // FOV Animation
    if (fovTime.current < 2) {
      fovTime.current += delta;
      const progress = Math.min(fovTime.current / 2, 1);
      const alpha = 1 - Math.pow(1 - progress, 3);

      if (camera instanceof PerspectiveCamera) {
        camera.fov = MathUtils.lerp(startFov.current, targetFov, alpha);
        camera.updateProjectionMatrix();
      }
    }

    const targetIdx = selectedTarget ?? 2;
    const targetPos = new Vector3(...POSITIONS[targetIdx]);

    // Calculate desired angle
    const dir = targetPos.clone().sub(playerPos).normalize();
    const targetAngle = Math.atan2(dir.x, dir.z);

    // Smooth rotation (shortest path)
    let diff = targetAngle - currentAngle.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // Lerp smoothing
    const speed = 4.0;
    currentAngle.current += diff * Math.min(1, delta * speed);

    // Calculate rotation delta relative to base
    const rotationDelta = currentAngle.current - baseAngle;

    // 1. Rotate Position around Player
    // Vector from Player to Base Camera
    const offset = basePos.clone().sub(playerPos);
    // Rotate this offset
    offset.applyAxisAngle(new Vector3(0, 1, 0), rotationDelta);
    // Apply to camera
    camera.position.copy(playerPos.clone().add(offset));

    // 2. Rotate Orientation (Yaw)
    const qRot = new Quaternion().setFromAxisAngle(
      new Vector3(0, 1, 0),
      rotationDelta,
    );
    camera.quaternion.copy(baseRot.clone().premultiply(qRot));
  });

  return null;
}

function StaticCamera({isMobile}: {isMobile: boolean}) {
  const { camera } = useThree();
  const fovTime = useRef(0);
  const startFov = useRef(50);
  const targetFov = isMobile ? 90 : 70;

  // Base configuration (Seat 2 / Center perspective)
  const basePos = useMemo(() => {
    fovTime.current = 0;
    const pos = RAW_KEYFRAMES[3].position.clone();
    if (isMobile) {
      pos.z = -23;
    }
    return pos;
  }, [isMobile]);
  const baseRot = useMemo(
    () => new Quaternion().setFromEuler(RAW_KEYFRAMES[3].rotation),
    [],
  );

  useEffect(() => {
    camera.position.copy(basePos);
    camera.quaternion.copy(baseRot);
  }, [camera, basePos, baseRot]);

  useFrame((_, delta) => {
    // FOV Animation
    if (fovTime.current < 2) {
      fovTime.current += delta;
      const progress = Math.min(fovTime.current / 2, 1);
      const alpha = 1 - Math.pow(1 - progress, 3);

      if (camera instanceof PerspectiveCamera) {
        camera.fov = MathUtils.lerp(startFov.current, targetFov, alpha);
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}

function IntroCamera({
  animate,
  onFinish,
}: {
  animate: boolean;
  onFinish: () => void;
}) {
  const { camera } = useThree();
  const timeRef = useRef(0);

  const keyframes = useMemo(() => {
    return RAW_KEYFRAMES.map((k) => ({
      pos: k.position,
      rot: new Quaternion().setFromEuler(k.rotation),
    }));
  }, []);

  useEffect(() => {
    if (!animate) {
      const start = keyframes[0];
      camera.position.copy(start.pos);
      camera.quaternion.copy(start.rot);
      if (camera instanceof PerspectiveCamera) {
        camera.fov = 50;
        camera.updateProjectionMatrix();
      }
      timeRef.current = 0;
    }
  }, [animate, camera, keyframes]);

  useFrame((_, delta) => {
    if (!animate) return;

    timeRef.current += delta;
    const duration = 1.5;

    const segmentCount = keyframes.length - 1;
    const segmentDuration = duration / segmentCount;

    const currentSegment = Math.min(
      Math.floor(timeRef.current / segmentDuration),
      segmentCount - 1,
    );

    const segmentProgress =
      (timeRef.current - currentSegment * segmentDuration) / segmentDuration;
    const alpha = Math.max(0, Math.min(1, segmentProgress));

    const k1 = keyframes[currentSegment];
    const k2 = keyframes[currentSegment + 1];

    camera.position.lerpVectors(k1.pos, k2.pos, alpha);
    camera.quaternion.slerpQuaternions(k1.rot, k2.rot, alpha);

    if (timeRef.current >= duration) {
      onFinish();
    }
  });

  return null;
}

export default function GameCamera({ phase }: { phase: string }) {
  const [introFinished, setIntroFinished] = useState(false);
  const cameraMode = useGameState((s) => s.cameraMode);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (phase === "landing") {
      setIntroFinished(false);
    }
  }, [phase]);


  useEffect(() => {
    window.addEventListener("resize", () => {
      if (window.innerWidth < 768) {
        setIsMobile(true);
      } else {
        setIsMobile(false);
      }
    });

    return () => {
      window.removeEventListener("resize", () => {
        if (window.innerWidth < 768) {
          setIsMobile(true);
        } else {
          setIsMobile(false);
        }
      });
    };
  }, []);

  return (
    <>
      {phase !== "landing" && introFinished ? (
        cameraMode === "smart" ? (
          <SmartCamera isMobile={isMobile} />
        ) : (
          <StaticCamera isMobile={isMobile} />
        )
      ) : (
        <IntroCamera
          animate={
            !["landing", "setup", "funding"].includes(phase) && !introFinished
          }
          onFinish={() => setIntroFinished(true)}
        />
      )}
    </>
  );
}
