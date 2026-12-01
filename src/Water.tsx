// Still, see-through water with soft shorelines and drifting ripples: the park's watering hole and the town's lake.
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferGeometry, Color, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from "three";
import { mixPair, night, palette } from "./theme";

const WATER_Y = 0.06;
const MURKY = [0.5, 0.62, 0.6] as const; // the park's pond
const RINGS = 12;
const SEGS = 96;

/** The disc, a little wider than the shoreline so the transparent edge laps onto the bank. aF: 0 centre .. 1 rim. */
function waterGeometry(at: readonly [number, number], radius: (a: number) => number, limit: number) {
  const pos: number[] = [];
  const f: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= RINGS; i++) {
    const k = i / RINGS;
    for (let j = 0; j < SEGS; j++) {
      const a = (j / SEGS) * Math.PI * 2;
      const r = k * radius(a) * 1.12;
      const x = at[0] + Math.cos(a) * r;
      const z = at[1] + Math.sin(a) * r;
      const cut = Math.min(1, limit / Math.hypot(x, z));
      pos.push(x * cut, WATER_Y, z * cut);
      f.push(cut < 1 ? Math.min(k, 0.5) : k);
    }
  }
  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < SEGS; j++) {
      const a = i * SEGS + j;
      const b = i * SEGS + ((j + 1) % SEGS);
      const c = (i + 1) * SEGS + j;
      const d = (i + 1) * SEGS + ((j + 1) % SEGS);
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("aF", new Float32BufferAttribute(f, 1));
  g.setIndex(idx);
  g.computeVertexNormals(); // flat disc: every normal points up
  return g;
}

const time = { value: 0 };

/** `deep` multiplies the colour in the middle: lower is murkier. */
function waterSurface(deep: readonly [number, number, number]) {
  const m = new MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.22, metalness: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uNight = night;
    shader.uniforms.uDeep = { value: new Vector3(...deep) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aF;\nvarying float vF;\nvarying vec2 vWp;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vF = aF;
        vWp = (modelMatrix * vec4(transformed, 1.0)).xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uNight;\nuniform vec3 uDeep;\nvarying float vF;\nvarying vec2 vWp;")
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
        {
          vec2 p = vWp;
          // Two slow, crossing swells and a finer shimmer: cheap, no normals needed.
          float w1 = sin(p.x * 2.3 + uTime * 0.55 + 1.4 * sin(p.y * 1.7 - uTime * 0.3));
          float w2 = sin(p.y * 2.9 - uTime * 0.7 + 1.2 * sin(p.x * 2.1 + uTime * 0.35));
          float w3 = sin((p.x + p.y) * 6.5 + uTime * 1.3) * sin((p.x - p.y) * 5.7 - uTime * 1.0);
          float ripple = smoothstep(0.55, 1.0, w1 * w2 * 0.5 + 0.5 * w3 * 0.6 + 0.35);
          vec2 cell = floor(p * 11.0);
          float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          float sparkle = step(0.965, h) * (0.5 + 0.5 * sin(uTime * 2.2 + h * 80.0)) * (1.0 - 0.7 * uNight);
          float shallow = smoothstep(0.15, 0.95, vF);
          vec3 deep = diffuseColor.rgb * uDeep;
          vec3 lit = diffuseColor.rgb * 1.12 + vec3(0.06, 0.05, 0.0);
          diffuseColor.rgb = mix(deep, lit, shallow);
          diffuseColor.rgb += ripple * 0.07 * (1.0 - 0.5 * uNight) + sparkle * 0.2;
          // See-through: clearer toward the rim, fading to nothing right at the shoreline.
          diffuseColor.a = (0.9 - 0.3 * shallow) * (1.0 - smoothstep(0.62, 1.0, vF));
        }`);
  };
  m.customProgramCacheKey = () => "still-water";
  m.userData.noHalftone = true;
  return m;
}

/** A sheet of water over a warped disc round `at`, whose shoreline is `radius(angle)` out. Past `limit` from the
 *  island's centre it is cut off, and stays opaque there so it can pour over the edge. */
export default function Water({ at, radius, limit = Infinity, deep = MURKY }: {
  at: readonly [number, number]; radius: (a: number) => number; limit?: number; deep?: readonly [number, number, number];
}) {
  const geo = useMemo(() => waterGeometry(at, radius, limit), [at, radius, limit]);
  const mat = useMemo(() => waterSurface(deep), [deep]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  const c = useMemo(() => new Color(), []);
  useFrame((state) => {
    time.value = state.clock.elapsedTime;
    mixPair(palette.water, night.value, c);
    mat.color.copy(c);
    // No lamps on the water itself, so at night it holds a faint moon sheen of its own.
    mat.emissive.copy(c);
    mat.emissiveIntensity = 0.5 * night.value;
  });
  return <mesh geometry={geo} material={mat} renderOrder={2} userData={{ noHalftone: true }} />;
}
