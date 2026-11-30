// The Jurassic plant layers (used only when WORLD.flora is set): a ground layer of ferns, a mid layer of
// cycads, tree ferns and horsetails, and a canopy of conifers. The fern, conifers and boulders are
// Quaternius Stylized Nature MegaKit models (CC0); cycads and tree ferns are that fern's crown on a
// six-sided trunk built here; horsetails are the bamboo from Kenney's Nature Kit (CC0).
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Box3, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Material, type Object3D } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { trs, type Swap } from "./Kit";
import { Parts, type Spot } from "./Flora";
import { grassMaterial, wind } from "./Grass";
import { LodInstances, type LodLevel, type LodPart } from "./lod";
import { POND, POND_ROCKS, TREES, pondRadius, seeded } from "./town";
import { WORLD } from "./worldConfig";
import { STYLE, flatten, type StyleRole } from "./jurassicStyle";
import { mixPair, night, palette } from "./theme";
import { TREE_FOOT, settle } from "./terrain";

/** Multiplies every flora material, recoloured each frame so the plants dim with the lawn at night. */
const LAWN_DAY = new Color(palette.lawn[0]);
const ratio = new Color();
const registry: { mat: MeshStandardMaterial; base: Color }[] = [];

function tinted(mat: MeshStandardMaterial, base = "#ffffff") {
  registry.push({ mat, base: new Color(base) });
  return mat;
}

function useFloraTint() {
  useFrame(() => {
    mixPair(palette.lawn, night.value, ratio);
    ratio.set(ratio.r / LAWN_DAY.r, ratio.g / LAWN_DAY.g, ratio.b / LAWN_DAY.b);
    for (const { mat, base } of registry) mat.color.copy(base).multiply(ratio);
  });
}

/** Swap for a model batch: each original material becomes one flat palette-coloured material (see jurassicStyle.ts). */
function modelSwap(role: StyleRole): Swap {
  const cache = new Map<Material, Material>();
  return (orig) => {
    let m = cache.get(orig);
    if (!m) {
      const f = flatten(orig, role);
      m = tinted(f.mat, "#" + f.base.getHexString());
      cache.set(orig, m);
    }
    return m;
  };
}

const FERN_URL = "/models/jurassic/flora/fern.glb";
const FERN_REACH = 4.5; // the fern's half width in the model's own units
const REED_URL = "/models/nature/crops_bambooStageA.glb";
const REED_SCALE = 2.5; // the model is 0.55 tall

export const FLORA_URLS = {
  conifers: ["conifer-narrow", "conifer-tall", "conifer-a"].map((n) => `/models/jurassic/flora/${n}.glb`),
  // The same conifers with the trunk and branches (the bulk of the triangles) simplified; the leaf cards are kept.
  coniferLod: ["conifer-narrow", "conifer-tall", "conifer-a"].map((n) => `/models/jurassic/flora-lod/${n}-lod1.glb`),
  boulders: ["boulder-a", "boulder-b"].map((n) => `/models/jurassic/flora/${n}.glb`),
};

// Nothing is drawn past where the fog is opaque.
const CULL = WORLD.atmosphere.fog.far + 2;
const FAR = 26; // m beyond which (and always from overhead) plants are drawn simpler
const TREE_BANDS = [15, 30];
const UP = new Vector3(0, 1, 0);

type Plant = "fern" | "cycad" | "treeFern" | "reed";

/** Readies a geometry for the grass material: normals lean upward, so leaf undersides don't light black,
 *  and vertex colours run darker toward the plant's middle. */
function leafy(g: BufferGeometry, shade: (x: number, y: number, z: number) => number) {
  const pos = g.attributes.position, nrm = g.attributes.normal;
  const n = new Vector3();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(nrm, i);
    if (n.y < 0) n.negate();
    n.lerp(UP, 0.6).normalize();
    nrm.setXYZ(i, n.x, n.y, n.z);
    colors.fill(Math.min(1, shade(pos.getX(i), pos.getY(i), pos.getZ(i))), i * 3, i * 3 + 3);
  }
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return g;
}

/** A flat-coloured leaf material that sways like the grass; `map` cuts the leaf shape out. */
function leafMaterial(plant: Plant, sway: number, hex: string, map: MeshStandardMaterial["map"] = null) {
  const m = grassMaterial(sway, undefined, `-${plant}`);
  m.map = map;
  m.alphaTest = map ? 0.5 : 0;
  return tinted(m, hex);
}

/** A stack of six-sided drums, each narrowing upward, so the trunk reads as scaly leaf bases. */
function trunkGeometry(height: number, r0: number, r1: number, rings: number) {
  const h = height / rings;
  return mergeGeometries(Array.from({ length: rings }, (_, k) => {
    const r = r0 + (r1 - r0) * (k / rings);
    return new CylinderGeometry(r * 0.85, r * 1.2, h * 1.1, 6, 1, true).rotateY(k * 0.5).translate(0, h * (k + 0.5), 0);
  }))!;
}

const plantCache = new Map<string, LodPart[]>();

/** The meshes of one plant at instance scale 1, built once and shared by every layer that uses it.
 *  `far` cycads and tree ferns keep only their wide crown. */
function plantParts(plant: Plant, far: boolean, fern: Object3D, reed: Object3D): LodPart[] {
  const key = `${plant}${far ? "-far" : ""}`;
  let parts = plantCache.get(key);
  if (parts) return parts;
  if (plant === "reed") {
    const [stalks] = modelParts(reed, (m) => m);
    const g = stalks.geometry.scale(REED_SCALE, REED_SCALE, REED_SCALE);
    parts = [{ geometry: leafy(g, (_x, y) => 0.65 + 0.3 * y), material: leafMaterial(plant, 0.03, STYLE.horsetail) }];
  } else {
    const [leaf] = modelParts(fern, (m) => m);
    const map = flatten(leaf.material, "fern").mat.map;
    /** The fern as a crown `radius` wide, stretched upward by `rise`. */
    const crown = (radius: number, rise: number, turn: number, y: number) => {
      const k = radius / FERN_REACH;
      const g = leaf.geometry.clone().scale(k, k * rise, k).rotateY(turn);
      return leafy(g, (x, _y, z) => 0.7 + 0.3 * Math.hypot(x, z) / radius).translate(0, y, 0);
    };
    const trunked = (trunk: BufferGeometry, hex: string, crowns: BufferGeometry[], sway: number, green: string) => [
      { geometry: trunk, material: tinted(new MeshStandardMaterial({ flatShading: true, roughness: 1, metalness: 0 }), hex) },
      { geometry: far ? crowns[0] : mergeGeometries(crowns)!, material: leafMaterial(plant, sway, green, map) },
    ];
    if (plant === "fern") parts = [{ geometry: crown(0.34, 1.1, 0, 0), material: leafMaterial(plant, 0.5, STYLE.fern, map) }];
    else if (plant === "cycad") parts = trunked(trunkGeometry(0.7, 0.3, 0.22, 4), STYLE.bark, [crown(1.5, 1.2, 0, 0.5), crown(0.95, 2, 0.7, 0.7)], 0.02, STYLE.cycad);
    else parts = trunked(trunkGeometry(2.8, 0.17, 0.1, 12), STYLE.trunk, [crown(1.9, 0.7, 0, 2.6), crown(1.2, 2, 0.7, 2.8)], 0.004, STYLE.treeFern);
  }
  plantCache.set(key, parts);
  return parts;
}

/** Instanced plants, not drawn when out of view or lost in the fog. */
function LodPlants({ spots, plant, tint }: { spots: Spot[]; plant: Plant; tint: number }) {
  const [fern, reed] = useGLTF([FERN_URL, REED_URL]);
  const levels = useMemo((): LodLevel[] => {
    const groups = (far: boolean) => [plantParts(plant, far, fern.scene, reed.scene)];
    if (plant === "reed") return [{ groups: groups(false), until: Infinity }];
    // Ground ferns also thin out: far off, only every third one is drawn.
    return [{ groups: groups(false), until: FAR }, { groups: groups(plant !== "fern"), until: Infinity, every: plant === "fern" ? 3 : undefined }];
  }, [plant, fern, reed]);
  const { matrices, colors } = useMemo(() => {
    const matrices = new Float32Array(spots.length * 16);
    const colors = new Float32Array(spots.length * 3);
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), sc = new Vector3();
    spots.forEach(([x, z, rot, s], i) => {
      m.compose(p.set(x, settle(x, z, 0.1 * s), z), q.setFromAxisAngle(UP, rot), sc.setScalar(s)).toArray(matrices, i * 16);
      colors.fill(1 - tint + tint * (0.5 + 0.5 * Math.sin(x * 1.3 + z * 0.9)), i * 3, i * 3 + 3);
    });
    return { matrices, colors };
  }, [spots, tint]);
  useFrame((state) => { wind.value = state.clock.elapsedTime; });
  return <LodInstances levels={levels} matrices={matrices} colors={colors} cull={CULL} pad={3} />;
}

type ModelPart = LodPart & { bark: boolean };

/** One part per mesh of a loaded model, with its node transform baked in and its material mapped by `swap`. */
function modelParts(scene: Object3D, swap: Swap): ModelPart[] {
  scene.updateMatrixWorld(true);
  const out: ModelPart[] = [];
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const material = o.material as Material;
    out.push({ geometry: o.geometry.clone().applyMatrix4(o.matrixWorld), material: swap(material, o), bark: /bark/i.test(material.name) });
  });
  return out;
}

const impostorMaterial = tinted(new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0, side: DoubleSide }));

/** The far version of a conifer: a thin trunk and three stacked cones fitted to the model's leaf volume (about 40 triangles). */
function conifer3Geometry(parts: ModelPart[]): BufferGeometry {
  const box = new Box3();
  for (const p of parts) { p.geometry.computeBoundingBox(); if (!p.bark) box.union(p.geometry.boundingBox!); }
  const y0 = box.min.y, y1 = box.max.y;
  const R = (box.max.x - box.min.x + box.max.z - box.min.z) / 4;
  const cx = (box.max.x + box.min.x) / 2, cz = (box.max.z + box.min.z) / 2;
  const g = new Parts();
  const leaf = new Color(STYLE.conifer), wood = new Color(STYLE.bark);
  const col = (c: Color): [number, number, number] => [c.r, c.g, c.b];
  const ring = (y: number, r: number, c: Color, sides: number) => Array.from({ length: sides }, (_, k) => {
    const a = (k / sides) * Math.PI * 2;
    return g.vertex(new Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r), new Vector3(Math.cos(a), 0.4, Math.sin(a)).normalize(), col(c));
  });
  const trunkBase = ring(-0.2, 0.3, wood, 5), trunkTop = ring(y1 * 0.9, 0.08, wood, 5);
  for (let k = 0; k < 5; k++) g.idx.push(trunkBase[k], trunkTop[k], trunkBase[(k + 1) % 5], trunkBase[(k + 1) % 5], trunkTop[k], trunkTop[(k + 1) % 5]);
  const H = y1 - y0;
  [[0, 1, 0.55], [0.3, 0.72, 0.5], [0.58, 0.45, 0.42]].forEach(([at, rk, hk]) => {
    const base = ring(y0 + at * H, R * rk, leaf, 7);
    const apex = g.vertex(new Vector3(cx, y0 + Math.min(1, at + hk) * H, cz), UP, col(leaf));
    for (let k = 0; k < 7; k++) g.idx.push(base[k], apex, base[(k + 1) % 7]);
  });
  return g.geometry();
}

/** The conifer canopy: the town's tree positions, with tall narrow conifers and a few broad ones. Three levels: the model
 *  (< 15 m), the model with a simplified trunk (< 30 m), and trunk + cones. Trees cast shadows at every level. */
export function JurassicTrees() {
  const cfg = WORLD.flora!;
  const swap = useMemo(() => modelSwap("conifer"), []);
  const full = useGLTF(FLORA_URLS.conifers);
  const simple = useGLTF(FLORA_URLS.coniferLod);
  const { levels, matrices, kinds } = useMemo(() => {
    const parts = full.map((g) => modelParts(g.scene, swap));
    const lod1 = simple.map((g, k) => {
      const bark = parts[k].find((p) => p.bark)!;
      return [...modelParts(g.scene, swap).filter((p) => p.bark).map((p) => ({ geometry: p.geometry, material: bark.material })), ...parts[k].filter((p) => !p.bark)];
    });
    const far = parts.map((p) => [{ geometry: conifer3Geometry(p), material: impostorMaterial }]);
    const levels: LodLevel[] = [
      { groups: parts, until: TREE_BANDS[0] },
      { groups: lod1, until: TREE_BANDS[1] },
      { groups: far, until: Infinity },
    ];
    const rnd = seeded(5);
    const matrices = new Float32Array(TREES.length * 16);
    const kinds = new Uint8Array(TREES.length);
    TREES.forEach(({ at, scale, turn }, i) => {
      const broad = rnd() < cfg.broadShare;
      kinds[i] = broad ? 2 : rnd() < 0.5 ? 0 : 1;
      trs(at[0], settle(...at, TREE_FOOT), at[1], turn, scale * cfg.treeScale * (broad ? 0.8 : 1)).toArray(matrices, i * 16);
    });
    return { levels, matrices, kinds };
  }, [full, simple, swap, cfg]);
  useFloraTint();
  return <LodInstances levels={levels} matrices={matrices} kinds={kinds} cull={CULL} pad={7} always={14} castShadow halftone overviewScale={WORLD.overview.treeScale} />;
}

type Rock = { x: number; y: number; z: number; turn: number; scale: number };

/** Moss-tinted boulders: both models in one set, culled by view and fog distance. */
function LodRocks({ rocks, swap }: { rocks: Rock[]; swap: Swap }) {
  const gltfs = useGLTF(FLORA_URLS.boulders);
  const levels = useMemo((): LodLevel[] => [{ groups: gltfs.map((g) => modelParts(g.scene, swap)), until: Infinity }], [gltfs, swap]);
  const { matrices, kinds } = useMemo(() => {
    const matrices = new Float32Array(rocks.length * 16);
    const kinds = new Uint8Array(rocks.length);
    rocks.forEach((r, i) => { trs(r.x, r.y + settle(r.x, r.z, r.scale * 0.8), r.z, r.turn, r.scale).toArray(matrices, i * 16); kinds[i] = i % gltfs.length; });
    return { matrices, kinds };
  }, [rocks, gltfs]);
  return <LodInstances levels={levels} matrices={matrices} kinds={kinds} cull={CULL} pad={5} always={10} castShadow halftone />;
}

export type Layout = Record<"ferns" | "fernModels" | "cycads" | "treeFerns" | "horsetails" | "boulders", Spot[]>;

/** Ground ferns, then the cycad / tree fern / horsetail mid layer, then moss-tinted boulders. */
export function JurassicLawn({ layout }: { layout: Layout }) {
  const rockSwap = useMemo(() => modelSwap("mossRock"), []);
  const rocks = useMemo(() => layout.boulders.map(([x, z, turn, scale]): Rock => ({ x, y: -0.1, z, turn, scale })), [layout]);
  const groundFerns = useMemo(() => [...layout.ferns, ...layout.fernModels], [layout]);
  useFloraTint();
  return (
    <>
      <LodPlants spots={groundFerns} plant="fern" tint={0.2} />
      <LodPlants spots={layout.cycads} plant="cycad" tint={0.15} />
      <LodPlants spots={layout.treeFerns} plant="treeFern" tint={0.15} />
      <LodPlants spots={layout.horsetails} plant="reed" tint={0.15} />
      <LodRocks rocks={rocks} swap={rockSwap} />
    </>
  );
}


/** The watering hole's rim: reeds (bamboo stalks) at the water's edge, ferns on the bank and big mossy rocks. */
export function PondRim() {
  const { reeds, ferns, models } = useMemo(() => {
    const rnd = seeded(83);
    const at = (a: number, d: number): [number, number] => [POND.at[0] + Math.cos(a) * (pondRadius(a) + d), POND.at[1] + Math.sin(a) * (pondRadius(a) + d)];
    const clear = (x: number, z: number, pad: number) => POND_ROCKS.every((k) => Math.hypot(k.at[0] - x, k.at[1] - z) > k.r + pad);
    const reeds: Spot[] = [];
    for (let i = 0; i < 70 && reeds.length < 15; i++) {
      const a = rnd() * Math.PI * 2;
      const [x, z] = at(a, -0.25 + rnd() * 0.9);
      if (Math.abs(x) < 1.7 && z > 0) continue; // keep the way from the lane to the water open
      if (clear(x, z, 0.3)) reeds.push([x, z, rnd() * 6.28, 0.7 + rnd() * 0.6]);
    }
    const ferns: Spot[] = [];
    const models: Spot[] = [];
    for (let i = 0; i < 400 && (ferns.length < 40 || models.length < 14); i++) {
      const a = rnd() * Math.PI * 2;
      const [x, z] = at(a, 0.7 + rnd() * 2.8);
      if (Math.abs(x) < 1.7 && z > 0) continue;
      if (!clear(x, z, 0.5)) continue;
      if (i % 3 && ferns.length < 40) ferns.push([x, z, rnd() * 6.28, 1.6 + rnd() * 1.2]);
      else if (models.length < 14) models.push([x, z, rnd() * 6.28, 0.7 + rnd() * 0.8]);
    }
    return { reeds, ferns, models };
  }, []);
  const rockSwap = useMemo(() => modelSwap("mossRock"), []);
  const rocks = useMemo(() => POND_ROCKS.map((k): Rock => ({ x: k.at[0], y: -0.15, z: k.at[1], turn: k.turn, scale: k.scale })), []);
  const bankFerns = useMemo(() => [...ferns, ...models], [ferns, models]);
  return (
    <>
      <LodPlants spots={reeds} plant="reed" tint={0.15} />
      <LodPlants spots={bankFerns} plant="fern" tint={0.2} />
      <LodRocks rocks={rocks} swap={rockSwap} />
    </>
  );
}
