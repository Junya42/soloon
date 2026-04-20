import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh, Color, DoubleSide } from "three";

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = `
varying vec2 vUv;
uniform float uOpacity;
uniform vec3 uColor;

// Simple radial burst
float burst(vec2 uv, float spikes) {
    vec2 centered = uv - 0.5;
    float dist = length(centered);
    float angle = atan(centered.y, centered.x);
    float f = cos(angle * spikes);
    return smoothstep(0.5, 0.1, dist) * (0.8 + 0.2 * f);
}

void main() {
  float alpha = burst(vUv, 8.0) * uOpacity;
  
  // Center glow
  float glow = 1.0 - length(vUv - 0.5) * 2.0;
  glow = pow(glow, 2.0);
  
  vec3 finalColor = uColor + vec3(1.0, 0.8, 0.4) * glow; // Add heat

  if (alpha < 0.01) discard;
  gl_FragColor = vec4(finalColor, alpha);
}
`;

interface MuzzleFlashProps {
  active: boolean;
}

export function MuzzleFlash({ active }: MuzzleFlashProps) {
  const meshRef = useRef<Mesh>(null);

  const uniforms = useMemo(
    () => ({
      uOpacity: { value: 0 },
      uColor: { value: new Color("#ffaa00") },
    }),
    [],
  );

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    if (active) {
      uniforms.uOpacity.value = 0.8 + Math.random() * 0.2;
      const scale = 2.5 + Math.random() * 1.5;
      meshRef.current.scale.set(scale, scale, scale);
      meshRef.current.rotation.z = Math.random() * Math.PI;
    } else {
      uniforms.uOpacity.value = 0;
    }
  });

  return (
    <mesh ref={meshRef} rotation={[0, 0, 0]}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        side={DoubleSide}
      />
    </mesh>
  );
}
