import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Object3D, Vector3, type SpotLight } from "three";
import { isPov } from "./viewMode";
import { heightAt } from "./terrain";

// On the entrance path, ahead of the default spawn and clear of obstacles.
const INTENSITY = 100;

export const PICKUP: [number, number, number] = [0, heightAt(0, 15.2) + 0.55, 15.2];

export default function Flashlight({ owned, on, onNearby }: { owned: boolean; on: boolean; onNearby: (near: boolean) => void }) {
  const camera = useThree((s) => s.camera);
  const light = useRef<SpotLight>(null);
  const target = useMemo(() => new Object3D(), []);
  const direction = useMemo(() => new Vector3(), []);
  const near = useRef(false);
  useEffect(() => { if (light.current) light.current.target = target; }, [target, on]);
  useFrame(() => {
    const next = isPov() && !owned && Math.hypot(camera.position.x - PICKUP[0], camera.position.z - PICKUP[2]) < 2;
    if (next !== near.current) { near.current = next; onNearby(next); }
    if (light.current) {
      light.current.intensity = isPov() ? INTENSITY : 0; // dimmed, not unmounted, so shaders don't recompile
      camera.getWorldDirection(direction);
      light.current.position.copy(camera.position);
      target.position.copy(camera.position).addScaledVector(direction, 10);
      target.updateMatrixWorld();
    }
  });
  return <>
    {!owned && <group position={PICKUP} rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow><cylinderGeometry args={[0.11, 0.09, 0.55, 12]} /><meshStandardMaterial color="#c7a65b" metalness={0.5} roughness={0.4} /></mesh>
      <mesh position={[0, 0.31, 0]}><cylinderGeometry args={[0.16, 0.11, 0.12, 12]} /><meshStandardMaterial color="#303a35" /></mesh>
      <mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.13, 0.13, 0.02, 12]} /><meshStandardMaterial color="#fff2bf" emissive="#e8ca80" emissiveIntensity={0.5} /></mesh>
    </group>}
    {owned && on && <><primitive object={target} /><spotLight ref={light} color="#fff0cb" intensity={INTENSITY} distance={24} angle={0.4} penumbra={0.55} decay={2} /></>}
  </>;
}
