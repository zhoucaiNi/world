import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { RingGeometry, type Group, type MeshBasicMaterial } from "three";
import { useActivity } from "./activity";
import { live } from "./town";
import { token } from "./townMap";
import { useViewMode } from "./viewMode";
import { WORLD } from "./worldConfig";
import { heightAt } from "./terrain";

/** Overhead view only: a ring under the roaming animal and a tag saying what it is doing, in the world's UI colours.
 *  Mount after World, so the tag is placed with this frame's camera. */
export default function AnimalTag() {
  return useViewMode() === "overview" ? <Marker /> : null;
}

function Marker() {
  const activity = useActivity();
  const group = useRef<Group>(null);
  const ring = useRef<MeshBasicMaterial>(null);
  const painted = useRef<string>(); // the day/night theme the ring's colour was read in
  const { radius, height } = WORLD.marker;
  const geometry = useMemo(() => new RingGeometry(radius * 0.8, radius, 48).rotateX(-Math.PI / 2), [radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(() => {
    const { x, z } = live.dog;
    const base = heightAt(x, z);
    group.current?.position.set(x, base, z);
    // The ring lies on the ground, whatever its slope.
    const at = geometry.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, heightAt(x + at.getX(i), z + at.getZ(i)) - base);
    at.needsUpdate = true;
    const time = document.documentElement.dataset.time;
    if (ring.current && time !== painted.current) {
      painted.current = time;
      ring.current.color.set(token("--title"));
    }
  });

  return (
    <group ref={group} position={[live.dog.x, heightAt(live.dog.x, live.dog.z), live.dog.z]}>
      <mesh geometry={geometry} position={[0, 0.1, 0]} renderOrder={5} frustumCulled={false}>
        <meshBasicMaterial ref={ring} depthWrite={false} />
      </mesh>
      {/* The default z-range would put the tag above the pause menu and About. */}
      <Html position={[0, height, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
        <div className="interaction-prompt animal-tag" aria-hidden="true">
          {WORLD.text.animalName} · {WORLD.text.activity[activity]}
        </div>
      </Html>
    </group>
  );
}
