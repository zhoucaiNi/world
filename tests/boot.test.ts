import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Color } from "three";

// The card in index.html shows before the app's code arrives, so it carries its own copy of a few values.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = read("index.html");
const theme = read("src/theme.ts");
const config = read("src/worldConfig.ts");
const jurassic = config.slice(config.indexOf("const jurassic"));

const pair = (source: string, key: string) => {
  const found = source.match(new RegExp(`\\b${key}: \\["(#\\w+)", "(#\\w+)"\\]`));
  assert.ok(found, `no ${key} colours`);
  return [found[1], found[2]];
};

test("the first card has each world's sky, day and night", () => {
  for (const source of [theme, jurassic]) {
    const [topDay, topNight] = pair(source, "skyTop");
    const [lowDay, lowNight] = pair(source, "sky");
    for (const sky of [[topDay, lowDay], [topNight, lowNight]]) {
      assert.ok(html.includes(`["${sky[0]}", "${sky[1]}"]`), `index.html lacks the sky ${sky}`);
    }
  }
});
test("the first card says what the loading screen says", () => {
  const titles = [...config.matchAll(/loading: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(titles, ["Loading the town", "Loading the Jurassic"]);
  for (const title of titles) assert.ok(html.includes(title), `index.html lacks "${title}"`);
  assert.ok(!html.includes("waking up"));
});

/** Runs the card's script as the browser would, and returns what it set. */
function boot(search: string, coarse = false) {
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1];
  const elements: Record<string, { style: { background: string }; textContent: string }> = {};
  const root = { dataset: {} as Record<string, string> };
  const document = { documentElement: root, getElementById: (id: string) => (elements[id] ??= { style: { background: "" }, textContent: "" }) };
  new Function("location", "document", "matchMedia", script)({ search }, document, () => ({ matches: coarse }));
  return { background: elements.boot.style.background, title: elements["boot-title"].textContent, tip: elements["boot-tip"].textContent, ...root.dataset };
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

test("the first card's sky blends through dusk and dawn exactly as the app's does", () => {
  for (const [source, query] of [[theme, ""], [jurassic, "world=jurassic&"]]) {
    const top = pair(source, "skyTop");
    const low = pair(source, "sky");
    for (const hour of [0, 5.5, 6, 6.5, 12, 17.5, 18, 18.5, 22]) {
      // `nightAt` in theme.ts, and the blend `mixPair` does.
      const night = hour >= 12 ? smooth(17, 19, hour) : 1 - smooth(5, 7, hour);
      const [a, b] = [top, low].map(([day, dark]) => `#${new Color(day).lerp(new Color(dark), night).getHexString()}`);
      const painted = boot(`?${query}time=${hour}`);
      assert.equal(painted.background, `linear-gradient(${a} 5%, ${b} 95%)`, `at ${hour} ${query}`);
      assert.equal(painted.time, night > 0.5 ? "night" : "day", `theme at ${hour}`);
    }
  }
});

test("the first card is the loading card: same markup, stylesheet and theme", () => {
  const island = read("src/LoadingIsland.tsx");
  for (const name of ["veil-card", "veil-title", "veil-bar", "veil-tip"]) {
    for (const source of [html, island]) assert.match(source, new RegExp(`class(Name)?="${name}"`), `no .${name}`);
  }
  // The overview, which the card opens onto, has no edge shading (styles.css hides it there).
  for (const source of [html, island]) assert.doesNotMatch(source, /vignette/);
  assert.match(html, /<link rel="stylesheet" href="\/src\/styles.css"/);
  assert.equal(boot("").world, "town");
  assert.equal(boot("?world=jurassic").world, "jurassic");
  assert.equal(boot("?world=jurassic").title, "Loading the Jurassic");
});
test("the first card gives the same controls tip as the app, by touch or keyboard", () => {
  const [, touch, keys] = read("src/App.tsx").match(/const TIP = TOUCH \? "([^"]+)" : "([^"]+)";/)!;
  assert.equal(boot("").tip, keys);
  assert.equal(boot("", true).tip, touch);
  assert.equal(boot("?debug&touch").tip, touch);
  assert.equal(boot("?touch").tip, keys);
});
