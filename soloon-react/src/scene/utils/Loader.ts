import { useGLTF } from "@react-three/drei";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { useThree } from "@react-three/fiber";
import { useMemo } from "react";

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("/threejs/jsm/libs/draco/");

const ktx2Loader = new KTX2Loader();
ktx2Loader.setTranscoderPath("/threejs/jsm/libs/basis/");

let ktx2LoaderWithSupport: KTX2Loader | null = null;

export const PLAYER_URL = "/assets/player.glb";
export const SCENE_URL = "/assets/scene.glb";

export function useGameGLTF(url: string) {
  const { gl } = useThree();

  const effectiveKTX2Loader = useMemo(() => {
    if (!ktx2LoaderWithSupport) {
      ktx2LoaderWithSupport = ktx2Loader.detectSupport(gl);
    }
    return ktx2LoaderWithSupport;
  }, [gl]);

  return useGLTF(url, true, true, (loader) => {
    loader.setDRACOLoader(dracoLoader as any);
    if (effectiveKTX2Loader) {
      loader.setKTX2Loader(effectiveKTX2Loader as any);
    }
  });
}

export function Preloader() {
  //useGameGLTF(PLAYER_URL);
  useGameGLTF(SCENE_URL);
  return null;
}
