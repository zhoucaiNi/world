import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Group, MeshStandardMaterial, SpriteMaterial } from "three";
import { CLOUD_ASPECT, cloudLayout } from "./cloudMath";
import { smoothstep } from "./overviewMath";
import { groundRim } from "./terrain";
import { mixPair, night, palette } from "./theme";
import { undersideMesh, type Band } from "./undersideMath";
import { viewState } from "./viewMode";
import { WORLD } from "./worldConfig";

const DRIFT = 0.012; // rad/s round the island, one turn in about nine minutes
const GLOW = 0.22; // how much of its own colour the rock shows without any light

function bandGeometry({ positions, shades }: Band) {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new Float32BufferAttribute(shades.flatMap((s) => [s, s, s]), 3));
  g.computeVertexNormals(); // no shared vertices, so every face stays flat
  return g;
}

/** A soft cloud: overlapping puffs, all inside the ellipse that fills the picture. */
export function puff(shape: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256 * CLOUD_ASPECT;
  const c = canvas.getContext("2d")!;
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(canvas.width / 2, canvas.height / 2); // the unit circle is now that ellipse
  const noise = (n: number) => { const s = Math.sin((shape * 57 + n) * 127.1) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < 10; i++) {
    const r = 0.3 + 0.28 * noise(i * 3);
    const x = (2 * noise(i * 3 + 1) - 1) * (1 - r);
    const y = (2 * noise(i * 3 + 2) - 1) * (1 - r) * 0.4;
    const soft = c.createRadialGradient(x, y, 0, x, y, r);
    soft.addColorStop(0, "rgba(255,255,255,0.8)");
    soft.addColorStop(0.55, "rgba(255,255,255,0.45)");
    soft.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = soft;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  return new CanvasTexture(canvas);
}

/** What only the overhead view shows round the island: the rock hanging under it, and clouds drifting below. */
export default function Backdrop({ ground }: { ground: BufferGeometry }) {
  const group = useRef<Group>(null);
  const ring = useRef<Group>(null);
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)"), []);
  const rock = useMemo(() => {
    const mesh = undersideMesh(groundRim(ground));
    return (["soil", "rock"] as const).map((tone) => ({
      tone, geometry: bandGeometry(mesh[tone]), material: new MeshStandardMaterial({ vertexColors: true, roughness: 1, emissiveIntensity: GLOW }),
    }));
  }, [ground]);
  const clouds = useMemo(() => {
    const shapes = [0, 1, 2].map(puff);
    return cloudLayout(WORLD.overview.clouds).map((c) => ({
      ...c, material: new SpriteMaterial({ map: shapes[c.shape], depthWrite: false, fog: false, toneMapped: false }),
    }));
  }, []);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g || !ring.current) return;
    g.visible = viewState.blend > 0; // on foot, nothing below the ground exists
    if (!g.visible) return;
    const t = night.value;
    for (const { tone, material } of rock) {
      mixPair(palette[tone], t, material.color);
      material.emissive.copy(material.color); // lit mostly from above, the underside would otherwise read as a black shape
    }
    const above = smoothstep(viewState.blend);
    for (const c of clouds) {
      mixPair(palette.cloud, t, c.material.color);
      c.material.opacity = c.opacity * above * (1 - 0.4 * t);
    }
    if (!reduced.matches) ring.current.rotation.y += Math.min(delta, 0.05) * DRIFT;
  });

  return (
    <group ref={group}>
      {rock.map((r) => <mesh key={r.tone} geometry={r.geometry} material={r.material} userData={{ noHalftone: true }} />)}
      <group ref={ring}>
        {clouds.map((c, i) => (
          <sprite
            key={i} material={c.material} scale={[c.width, c.width * CLOUD_ASPECT, 1]}
            position={[Math.cos(c.angle) * c.radius, c.y, Math.sin(c.angle) * c.radius]}
          />
        ))}
      </group>
    </group>
  );
}
