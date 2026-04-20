import { useGameGLTF, SCENE_URL } from "../utils/Loader";

export function Scene({
  position,
  rotation,
  scale,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}) {
  const { scene } = useGameGLTF(SCENE_URL);

  return (
    <group>
      <primitive
        object={scene}
        position={position}
        rotation={rotation}
        scale={scale}
      />

      {/* Lantern lights */}
      <pointLight
        position={[-25.5, 14.5, -8]}
        intensity={100}
        color="#cf9a36"
      />
      <pointLight position={[1.4, 14.5, -35]} intensity={100} color="#cf9a36" />
      <pointLight position={[-26.8, 10, -36]} intensity={20} color="#cf9a36" />
    </group>
  );
}
