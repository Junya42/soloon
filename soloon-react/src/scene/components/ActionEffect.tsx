import { useRef, useState, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, DoubleSide, Mesh, Group, MeshBasicMaterial } from "three";
import { useGameState } from "../../hooks/useGameState";
import { getCharacterPosition } from "./Arena";

export function TurnEffects() {
  const lastResult = useGameState((s) => s.lastTurnResult);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (lastResult) {
      setVisible(true);
      const timer = setTimeout(() => setVisible(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [lastResult]);

  if (!lastResult || !visible) return null;

  return (
    <>
      {lastResult.actions.map((a, seat) => {
        if (!a) return null;
        const posArr = getCharacterPosition(seat);
        const pos = new Vector3(posArr[0], 0, posArr[2]);

        const targetPos =
          a.target !== 255 ? getCharacterPosition(a.target) : null;

        switch (a.action) {
          case 1:
            return <ShieldEffect key={`p-${seat}`} position={pos} />;
          case 2:
            return <ReloadEffect key={`r-${seat}`} position={pos} />;
          case 3:
            return <MirrorEffect key={`m-${seat}`} position={pos} />;
          case 4:
            return targetPos ? (
              <Projectile
                key={`s-${seat}`}
                from={pos}
                to={new Vector3(targetPos[0], 0, targetPos[2])}
              />
            ) : null;
          default:
            return null;
        }
      })}
    </>
  );
}

function ShieldEffect({ position }: { position: Vector3 }) {
  const ref = useRef<Mesh>(null);
  const opacityRef = useRef(0.4);

  useFrame((_, delta) => {
    if (!ref.current) return;

    ref.current.rotation.y += delta;
    opacityRef.current = Math.max(0, opacityRef.current - delta * 0.3);
    (ref.current.material as MeshBasicMaterial).opacity = opacityRef.current;
  });

  return (
    <mesh ref={ref} position={[position.x, 1.2, position.z]}>
      <sphereGeometry args={[1.2, 16, 16]} />
      <meshBasicMaterial
        color="#44ff44"
        transparent
        opacity={0.4}
        side={DoubleSide}
      />
    </mesh>
  );
}

function ReloadEffect({ position }: { position: Vector3 }) {
  const grpRef = useRef<Group>(null);

  useFrame((_, delta) => {
    if (!grpRef.current) return;

    grpRef.current.position.y += delta * 2;

    grpRef.current.children.forEach((child) => {
      const mat = (child as Mesh).material as MeshBasicMaterial;
      if (mat) mat.opacity = Math.max(0, mat.opacity - delta * 0.5);
    });
  });

  return (
    <group ref={grpRef} position={[position.x, 1.5, position.z]}>
      {[-0.2, 0, 0.2].map((x, i) => (
        <mesh key={i} position={[x, 0, 0]}>
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshBasicMaterial color="#ffff00" transparent opacity={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function MirrorEffect({ position }: { position: Vector3 }) {
  const ref = useRef<Mesh>(null);
  const scaleRef = useRef(0.5);

  useFrame((_, delta) => {
    if (!ref.current) return;

    scaleRef.current = Math.min(2, scaleRef.current + delta * 4);
    ref.current.scale.setScalar(scaleRef.current);

    const mat = ref.current.material as MeshBasicMaterial;
    mat.opacity = Math.max(0, 1 - scaleRef.current / 2);
  });

  return (
    <mesh ref={ref} position={[position.x, 1.5, position.z]}>
      <ringGeometry args={[0.5, 0.7, 32]} />
      <meshBasicMaterial
        color="#00ffff"
        transparent
        opacity={0.8}
        side={DoubleSide}
      />
    </mesh>
  );
}

function Projectile({ from, to }: { from: Vector3; to: Vector3 }) {
  const ref = useRef<Mesh>(null);
  const progress = useRef(0);

  const startVec = useMemo(() => new Vector3(from.x, 1.5, from.z), [from]);
  const endVec = useMemo(() => new Vector3(to.x, 1.5, to.z), [to]);

  useFrame((_, delta) => {
    if (!ref.current) return;

    progress.current = Math.min(1, progress.current + delta * 3);

    ref.current.position.copy(startVec).lerp(endVec, progress.current);
  });

  return (
    <mesh ref={ref} position={startVec}>
      <sphereGeometry args={[0.12, 8, 8]} />
      <meshBasicMaterial color="#ff4444" />
    </mesh>
  );
}
