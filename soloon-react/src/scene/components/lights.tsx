import { SPOTLIGHT_POS } from "../utils/constants";

function AreaLight({
  pos,
  intensity,
  color,
}: {
  pos: [number, number, number];
  intensity: number;
  color: string;
}) {
  return (
    <group position={pos} rotation={[-Math.PI / 2, 0, 0]}>
      <rectAreaLight
        width={10}
        height={10}
        intensity={intensity}
        color={color}
      />
    </group>
  );
}

export default function Lights() {
  return (
    <>
      <ambientLight intensity={0.05} />
      <AreaLight pos={SPOTLIGHT_POS} intensity={2} color="#ffffff" />
    </>
  );
}
