import * as THREE from "three";
import { drawPixelText, pixelTextWidth } from "./pixelFont";

// Хотын барилга бүр нэг feature нээнэ
export type BuildingId = "tower" | "hall" | "tree" | "cafe" | "neighbour" | "blocks";

type Options = {
  onSelect: (id: BuildingId | null) => void;
  newYear: number;
  /** Spot-the-difference build script (§8.5): one still frame, the lower one with 7 changes */
  still?: { changed: boolean };
};

/** A difference's centre and radius, as fractions of the image width (y: of the height) */
export type SpotDiff = { id: string; x: number; y: number; r: number };

type FacadeStyle = "panel" | "tan" | "brick" | "civic" | "podium" | "glass" | "green" | "spine";
type Facade = { map: THREE.Texture; lit: THREE.Texture; allLit: THREE.Texture };
type WindowMat = { mat: THREE.MeshLambertMaterial | THREE.MeshPhongMaterial; lit: THREE.Texture; allLit: THREE.Texture };
type Burst = { start: number; origin: THREE.Vector3 };

const PAL = {
  snow: 0xf4f7fb, ink: 0x1c2533, road: 0x5a6372, base: 0xc3cbd6,
  panel: "#d9d2c4", tan: "#c9a874", brick: "#8e4636", civic: "#ece8dc",
  pine: 0x1f4a35, trunk: 0x4a3626, red: 0xc8323c, gold: 0xffd34d,
};
const LIT = ["#ffc46b", "#ffe2a8"];
const FILL: Record<FacadeStyle, string> = {
  panel: PAL.panel, tan: PAL.tan, brick: PAL.brick, civic: PAL.civic, podium: "#f3f2ee", spine: "#f3f2ee", glass: "#1c5866", green: "#1f5e47",
};
const BULBS = ["#ffd34d", "#c8323c", "#ffe2a8", "#8fd0ff", "#a6e39a"].map((c) => new THREE.Color(c));

// Тухайн барилга руу ойртох zoom (1.1–1.8)
const ZOOM: Record<BuildingId, number> = { tower: 1.12, neighbour: 1.3, hall: 1.6, tree: 1.65, cafe: 1.8, blocks: 1.4 };
const CAM_UP = 50;
const CAM_OUT = 60;
const BURSTS = 10;
const PER_BURST = 80;
const FIRE_LIFE = 1.8;

const TREES: [number, number, number][] = [
  [-21, -19, 1], [-18, -20, 0.8], [-21.5, -10, 1.1], [-21, 1, 0.9], [-20.5, 6, 1], [-21, 15, 1.2],
  [-19, 21, 0.9], [-12, 21, 1], [-7, 19, 0.8], [-1, 21, 1.1], [9.5, 20.5, 0.9], [13, 20, 1],
  [20.5, 20.5, 1.2], [21.5, 10, 0.9], [21, 2, 1], [21, -8, 1.1], [20.5, -16, 0.9], [16, -20, 1],
  [4, -19, 0.8], [-9, -19.5, 1], [-1.5, 13.6, 0.7], [7.2, 13, 0.75], [-11.6, 14.5, 0.8], [11.8, 1.5, 0.7],
  [-7.8, 1.6, 0.7], [6.8, -5.2, 0.6],
];
const CARS: [number, number, boolean][] = [
  [-19, 2.8, false], [-12.5, 4, false], [-5, 2.8, false], [6.5, 4, false], [14.5, 2.8, false], [20, 4, false],
  [9, -15, true], [10.2, -3.5, true], [9, 13, true], [10.2, 19, true], [-11, -14, true], [-9.8, 15, true],
];
// Spot the difference: camera framing around the office, and which tree / car change
const STILL_VIEW = { target: new THREE.Vector3(2.5, 6.5, 2.5), zoom: 1.45 };
const GONE_TREE = 21;
const RED_CAR = 3;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d") as CanvasRenderingContext2D };
}

function pixelTexture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class CityEngine {
  private host: HTMLElement;
  private opts: Options;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  private clock = new THREE.Clock();
  private rand = rng(2027);
  private reduced: boolean;
  private resizeObserver: ResizeObserver;
  private disposed = false;
  private interactive = true;
  private dirty = true;

  private hemi = new THREE.HemisphereLight(0xffffff, 0xaab6c8, 2.1);
  private sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  private snowMat = new THREE.MeshLambertMaterial({ color: PAL.snow });
  private windows: WindowMat[] = [];
  private roofBoxes: { x: number; y: number; z: number; w: number; h: number; d: number }[] = [];
  private pickables: THREE.Object3D[] = [];
  private lampBulbs!: THREE.MeshBasicMaterial;
  private star!: THREE.Mesh;
  private bulbs!: THREE.InstancedMesh;
  private bulbStep = -1;
  private snow!: THREE.Points;
  private snowSpeed!: Float32Array;
  private fire!: THREE.Points;
  private fireVel = new Float32Array(BURSTS * PER_BURST * 3);
  private fireBase = new Float32Array(BURSTS * PER_BURST * 3);
  private bursts: Burst[] = [];
  private fireStart = -1;
  private led!: { ctx: CanvasRenderingContext2D; tex: THREE.Texture };
  private ledSecond = -1;
  private tipLight!: THREE.MeshBasicMaterial;
  private spot!: THREE.MeshBasicMaterial;
  private pool!: THREE.MeshBasicMaterial;
  private treeParts: THREE.InstancedMesh[] = [];
  private carBody!: THREE.InstancedMesh;
  private awning!: THREE.Mesh;
  private spots: { id: string; at: THREE.Vector3; r: number }[] = [];

  private nightGoal = 0;
  private nightT = 0;
  private allLit = false;
  private az = Math.PI / 4;
  private azGoal = Math.PI / 4;
  private target = new THREE.Vector3(2, 5, 1);
  private targetGoal = new THREE.Vector3(2, 5, 1);
  private zoomGoal = 1;
  private halfHeight = 26;
  private pointer: { x: number; y: number; t: number; lastX: number; moved: boolean } | null = null;

  static supported() {
    try {
      const c = document.createElement("canvas");
      if (!(c.getContext("webgl2") || c.getContext("webgl"))) return false;
    } catch {
      return false;
    }
    const nav = navigator as Navigator & { deviceMemory?: number };
    // Сул төхөөрөмжид зурган хувилбар харуулна
    return !((nav.hardwareConcurrency ?? 4) <= 2 || (nav.deviceMemory ?? 4) <= 1);
  }

  constructor(host: HTMLElement, opts: Options) {
    this.host = host;
    this.opts = opts;
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const still = opts.still;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: !still, preserveDrawingBuffer: !!still, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(still ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;";
    host.appendChild(this.renderer.domElement);

    // Тэнгэр нь CSS градиент (шөнийн одтой) — canvas тунгалаг
    this.renderer.setClearColor(0x000000, 0);
    this.buildLights();
    this.buildGround();
    this.buildTower();
    this.buildCivic();
    this.buildBlocks();
    this.buildTrees();
    this.buildCars();
    this.buildRoofBoxes();
    this.buildSnow();
    this.buildFireworks();
    if (still) this.prepareStill(still.changed);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", this.onDown);
    el.addEventListener("pointermove", this.onMove);
    el.addEventListener("pointerup", this.onUp);
    el.addEventListener("pointercancel", this.onCancel);
    document.addEventListener("visibilitychange", this.onVisibility);
    if (!still) this.renderer.setAnimationLoop(this.loop);
  }

  /** Spot the difference: renders the still frame and where each difference sits on it */
  stillFrame(): { image: string; spots: SpotDiff[] } {
    this.resize();
    this.applyNight();
    this.placeCamera();
    this.renderer.render(this.scene, this.camera);
    const { width, height } = this.renderer.domElement;
    const perUnit = height / ((2 * this.halfHeight) / this.camera.zoom);
    const round = (v: number) => Math.round(v * 1000) / 1000;
    const spots = this.spots.map(({ id, at, r }) => {
      const p = at.clone().project(this.camera);
      return { id, x: round((p.x + 1) / 2), y: round((1 - p.y) / 2), r: round((r * perUnit) / width) };
    });
    return { image: this.renderer.domElement.toDataURL("image/webp", 0.9), spots };
  }

  // ---------- нийтийн API ----------

  setNight(on: boolean) {
    this.nightGoal = on ? 1 : 0;
    if (!on) this.setAllLit(false);
    if (this.reduced) this.nightT = this.nightGoal;
    this.dirty = true;
  }

  focus(id: BuildingId | null, group?: THREE.Object3D) {
    if (!id) {
      this.targetGoal.set(2, 5, 1);
      this.zoomGoal = 1;
    } else {
      const g = group ?? this.pickables.find((p) => p.userData.id === id);
      const f = g?.userData.focus as THREE.Vector3 | undefined;
      if (f) this.targetGoal.copy(f);
      this.zoomGoal = ZOOM[id];
    }
    if (this.reduced) this.snapCamera();
    this.dirty = true;
  }

  // 00:00 — шөнө, оффис руу ойртож, бүх цонх асаж, салют буудна
  midnight() {
    this.setNight(true);
    this.setAllLit(true);
    this.focus("tower");
    if (this.reduced) return; // Хөдөлгөөнгүй горимд зөвхөн гэрэлтсэн төлөв
    const r = this.rand;
    this.bursts = Array.from({ length: BURSTS }, (_, i) => ({
      start: i * 0.32 + r() * 0.2,
      origin: new THREE.Vector3(3 + (r() - 0.5) * 12, 27 + r() * 7, -2 + (r() - 0.5) * 8),
    }));
    const col = new THREE.Color();
    for (let i = 0; i < BURSTS * PER_BURST; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(4 + r() * 2.5);
      this.fireVel.set([v.x, v.y, v.z], i * 3);
      if (i % PER_BURST === 0) col.copy(BULBS[Math.floor(r() * BULBS.length)]);
      this.fireBase.set([col.r, col.g, col.b], i * 3);
    }
    this.fireStart = this.clock.getElapsedTime();
    this.fire.visible = true;
  }

  setInteractive(on: boolean) {
    this.interactive = on;
    this.renderer.domElement.style.pointerEvents = on ? "auto" : "none";
  }

  dispose() {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown);
    el.removeEventListener("pointermove", this.onMove);
    el.removeEventListener("pointerup", this.onUp);
    el.removeEventListener("pointercancel", this.onCancel);
    document.removeEventListener("visibilitychange", this.onVisibility);
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const m of mats) {
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) textures.add(value);
        m.dispose();
      }
    });
    for (const w of this.windows) { textures.add(w.lit); textures.add(w.allLit); }
    textures.forEach((t) => t.dispose());
    this.renderer.dispose();
    el.remove();
  }

  // ---------- барих ----------

  private buildLights() {
    this.scene.add(this.hemi);
    this.sun.position.set(30, 46, 16); // +x, +z талыг гэрэлтүүлнэ — цагаан нуруу цагаан харагдана
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const s = this.sun.shadow.camera;
    s.left = -32; s.right = 32; s.top = 32; s.bottom = -32; s.near = 1; s.far = 140;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
  }

  private buildGround() {
    const sides = new THREE.MeshLambertMaterial({ color: PAL.base });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(50, 2, 50), [sides, sides, this.snowMat, sides, sides, sides]);
    ground.position.y = -1;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const road = new THREE.MeshLambertMaterial({ color: PAL.road });
    const roads: [number, number, number, number][] = [
      [0, 3.4, 50, 2.6], [0, -7.6, 50, 2.4], [9.6, 0, 2.6, 50], [-10.4, 0, 2.6, 50],
    ];
    for (const [x, z, w, d] of roads) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), road);
      m.position.set(x, 0.03, z);
      m.receiveShadow = true;
      this.scene.add(m);
    }
    // Замын тасархай зураас
    const dashes: THREE.Matrix4[] = [];
    for (let x = -24; x <= 24; x += 2.2) {
      if (Math.abs(x - 9.6) > 1.6 && Math.abs(x + 10.4) > 1.6) {
        dashes.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.07, 3.4), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)));
      }
    }
    const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.02, 0.14), new THREE.MeshLambertMaterial({ color: 0xe7ebf0 }), dashes.length);
    dashes.forEach((m, i) => dash.setMatrixAt(i, m));
    this.scene.add(dash);

    // Гудамжны гэрэл — шөнө асна
    this.lampBulbs = new THREE.MeshBasicMaterial({ color: 0x9aa3ae });
    const lampXs = [-17, -13.5, -6, -1.5, 6, 12.5, 17];
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), new THREE.MeshLambertMaterial({ color: 0x3a4352 }), lampXs.length);
    const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.26, 0.34), this.lampBulbs, lampXs.length);
    lampXs.forEach((x, i) => {
      posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 1.1, 4.95));
      heads.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 2.3, 4.95));
    });
    posts.castShadow = true;
    this.scene.add(posts, heads);
  }

  private facade(style: FacadeStyle, cols: number, rows: number): Facade {
    const S = 8;
    const W = cols * S;
    const H = rows * S;
    const base = makeCanvas(W, H);
    const lit = makeCanvas(W, H);
    const all = makeCanvas(W, H);
    const b = base.ctx;
    lit.ctx.fillStyle = "#000"; lit.ctx.fillRect(0, 0, W, H);
    all.ctx.fillStyle = "#000"; all.ctx.fillRect(0, 0, W, H);
    const glassy = style === "glass" || style === "green";
    if (glassy) {
      const g = b.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, style === "glass" ? "#3f909d" : "#3a9a76");
      g.addColorStop(1, style === "glass" ? "#1c5866" : "#1f5e47");
      b.fillStyle = g;
    } else {
      b.fillStyle = FILL[style];
    }
    b.fillRect(0, 0, W, H);
    const win = (x: number, y: number, w: number, h: number, dark: string, litChance: number) => {
      b.fillStyle = dark;
      b.fillRect(x, y, w, h);
      const color = LIT[Math.floor(this.rand() * LIT.length)];
      all.ctx.fillStyle = color;
      all.ctx.fillRect(x, y, w, h);
      if (this.rand() < litChance) { lit.ctx.fillStyle = color; lit.ctx.fillRect(x, y, w, h); }
    };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * S;
        const y = r * S;
        switch (style) {
          case "panel":
            b.fillStyle = "#c6bdac"; b.fillRect(x, y + S - 1, S, 1); b.fillRect(x + S - 1, y, 1, S);
            win(x + 2, y + 2, 4, 4, "#3b4656", 0.32);
            b.fillStyle = "#f1ede4"; b.fillRect(x + 2, y + 6, 4, 1);
            break;
          case "tan":
            win(x + 1, y + 2, 6, 4, "#3e4452", 0.5);
            break;
          case "brick":
            b.fillStyle = "#e8dcc8"; b.fillRect(x + 1, y + 1, 6, 6);
            win(x + 2, y + 2, 4, 4, "#2f3542", 0.35);
            break;
          case "civic":
            win(x + 3, y + 1, 2, 6, "#4a5568", 0.4);
            break;
          case "podium":
            b.fillStyle = "#e1e0da"; b.fillRect(x, y + S - 1, S, 1);
            break;
          case "spine":
            win(x + 3, y + 2, 2, 3, "#2b3442", 0.3);
            break;
          case "glass":
          case "green": {
            win(x + 1, y + 1, 6, 5, "rgba(10,40,48,.35)", 0.36);
            b.fillStyle = "rgba(255,255,255,.35)"; b.fillRect(x, y + S - 1, S, 1);
            b.fillStyle = "rgba(8,30,36,.55)"; b.fillRect(x, y, 1, S);
            if (style === "glass" && r % 3 === 2) { b.fillStyle = "#f1f1ec"; b.fillRect(x, y + S - 2, S, 2); }
            break;
          }
        }
      }
    }
    return { map: pixelTexture(base.c), lit: pixelTexture(lit.c), allLit: pixelTexture(all.c) };
  }

  private block(o: {
    x: number; z: number; w: number; d: number; h: number; y?: number;
    style: FacadeStyle; parent: THREE.Object3D; roofBoxes?: number; shiny?: boolean; floor?: number;
  }) {
    const y0 = o.y ?? 0;
    const rows = Math.max(1, Math.round(o.h / (o.floor ?? 0.95)));
    const front = this.facade(o.style, Math.max(1, Math.round(o.w)), rows);
    const side = this.facade(o.style, Math.max(1, Math.round(o.d)), rows);
    const mk = (f: Facade) => {
      const mat = o.shiny
        ? new THREE.MeshPhongMaterial({ map: f.map, emissive: 0xffffff, emissiveMap: f.lit, emissiveIntensity: 0, shininess: 90, specular: 0x9cc7cf })
        : new THREE.MeshLambertMaterial({ map: f.map, emissive: 0xffffff, emissiveMap: f.lit, emissiveIntensity: 0 });
      this.windows.push({ mat, lit: f.lit, allLit: f.allLit });
      return mat;
    };
    const sideMat = mk(side);
    const frontMat = mk(front);
    const roof = new THREE.MeshLambertMaterial({ color: 0x9aa3ae });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), [sideMat, sideMat, roof, roof, frontMat, frontMat]);
    mesh.position.set(o.x, y0 + o.h / 2, o.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    o.parent.add(mesh);
    // Дээвэр бүрт арай өргөн цасан хавтан
    const cap = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.3, 0.35, o.d + 0.3), this.snowMat);
    cap.position.set(o.x, y0 + o.h + 0.175, o.z);
    cap.castShadow = true;
    cap.receiveShadow = true;
    o.parent.add(cap);
    const n = o.roofBoxes ?? 1 + Math.floor(this.rand() * 3);
    for (let i = 0; i < n; i++) {
      const w = Math.min(0.6 + this.rand() * 0.9, o.w * 0.4);
      const d = Math.min(0.6 + this.rand() * 0.9, o.d * 0.4);
      const h = 0.4 + this.rand() * 0.6;
      this.roofBoxes.push({
        x: o.x + (this.rand() - 0.5) * (o.w - w - 0.4), y: y0 + o.h + 0.35 + h / 2,
        z: o.z + (this.rand() - 0.5) * (o.d - d - 0.4), w, h, d,
      });
    }
    return mesh;
  }

  private group(id: BuildingId | null, focus: [number, number, number]) {
    const g = new THREE.Group();
    g.userData.focus = new THREE.Vector3(...focus);
    if (id) { g.userData.id = id; this.pickables.push(g); }
    this.scene.add(g);
    return g;
  }

  private buildTower() {
    const TX = 3, TZ = -2;
    const tower = this.group("tower", [TX, 10, TZ]);
    // Подиум: 7 x 6 x 3.2, гудамжны түвшинд бараан шилэн тууз
    this.block({ x: TX, z: TZ, w: 7, d: 6, h: 3.2, style: "podium", parent: tower, roofBoxes: 0, floor: 1.6 });
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(7.06, 0.78, 6.06), new THREE.MeshPhongMaterial({ color: 0x22303f, shininess: 80 }));
    lobby.position.set(TX, 0.39, TZ);
    tower.add(lobby);
    // Шилэн их бие: 4.2 x 5 x 19
    const SX = TX - 0.6, SZ = TZ - 0.3, top = 3.2 + 19;
    this.block({ x: SX, z: SZ, w: 4.2, d: 5, h: 19, y: 3.2, style: "glass", shiny: true, parent: tower, roofBoxes: 2, floor: 0.9 });
    // Баруун (+x) талын цагаан нуруу — шилнээс 1.6 өндөр
    this.block({ x: SX + 2.1 + 0.65, z: SZ + 2.5 - 1.9, w: 1.3, d: 3.8, h: 20.6, y: 3.2, style: "spine", parent: tower, roofBoxes: 1, floor: 0.9 });

    // CENTRAL / PARK пиксел үсэг
    const sign = makeCanvas(64, 32);
    drawPixelText(sign.ctx, "CENTRAL", (64 - pixelTextWidth("CENTRAL", 2)) / 2, 3, 2, "#ffffff");
    drawPixelText(sign.ctx, "PARK", (64 - pixelTextWidth("PARK", 2)) / 2, 18, 2, "#ffffff");
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicMaterial({ map: pixelTexture(sign.c), transparent: true, toneMapped: false }));
    signMesh.position.set(SX, top - 1.7, SZ + 2.5 + 0.02);
    tower.add(signMesh);

    // Нурууны оройн улаан гэрэл (шөнө гэрэлтэнэ)
    this.tipLight = new THREE.MeshBasicMaterial({ color: PAL.red, toneMapped: false });
    const tipMast = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.2, 0.16), new THREE.MeshLambertMaterial({ color: 0x3b4a6b }));
    tipMast.position.set(SX + 2.75, 3.2 + 20.6 + 0.6, SZ + 0.6);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), this.tipLight);
    tip.position.set(SX + 2.75, 3.2 + 20.6 + 1.3, SZ + 0.6);
    tower.add(tipMast, tip);

    // Подиумын урд LED дэлгэц 4.4 x 2.4, 96x54 canvas
    const led = makeCanvas(96, 54);
    this.led = { ctx: led.ctx, tex: pixelTexture(led.c) };
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.7, 2.7, 0.14), new THREE.MeshLambertMaterial({ color: 0x1c2533 }));
    frame.position.set(TX - 0.4, 1.98, TZ + 3 + 0.07);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.4), new THREE.MeshBasicMaterial({ map: this.led.tex, toneMapped: false }));
    screen.position.set(TX - 0.4, 1.98, TZ + 3 + 0.15);
    tower.add(frame, screen);
    this.drawLed();

    // Зүүн талын ногоон шилэн хөрш
    const neighbour = this.group("neighbour", [-3.8, 7.5, -2]);
    this.block({ x: -3.8, z: -2, w: 4.6, d: 5, h: 15, style: "green", shiny: true, parent: neighbour, roofBoxes: 2, floor: 0.9 });
  }

  private buildCivic() {
    const flat = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });
    // Бөмбөгөр оройтой хотын захиргаа — 5 жилийн тойм
    const HX = -5.4, HZ = 8.6;
    const hall = this.group("hall", [HX, 3.5, HZ]);
    this.block({ x: HX, z: HZ, w: 7, d: 5, h: 3.6, style: "civic", parent: hall, roofBoxes: 0, floor: 1.8 });
    const civic = flat(0xece8dc);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1, 12), civic);
    drum.position.set(HX, 3.95 + 0.5, HZ);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), flat(0x7d8a9c));
    dome.position.set(HX, 4.95, HZ);
    const domeSnow = new THREE.Mesh(new THREE.SphereGeometry(1.79, 12, 6, 0, Math.PI * 2, 0, Math.PI / 4.5), this.snowMat);
    domeSnow.position.copy(dome.position);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 6), flat(PAL.gold));
    spire.position.set(HX, 6.95, HZ);
    for (const m of [drum, dome, domeSnow, spire]) { m.castShadow = true; hall.add(m); }
    for (const dx of [-2.1, -0.7, 0.7, 2.1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.7, 8), civic);
      col.position.set(HX + dx, 0.3 + 1.35, HZ + 3.1);
      col.castShadow = true;
      hall.add(col);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 1.3), civic);
    beam.position.set(HX, 3.25, HZ + 3.05);
    const beamSnow = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.2, 1.5), this.snowMat);
    beamSnow.position.set(HX, 3.6, HZ + 3.05);
    const steps = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.3, 1.8), flat(0xd5d2c8));
    steps.position.set(HX, 0.15, HZ + 3.2);
    for (const m of [beam, beamSnow, steps]) { m.castShadow = true; m.receiveShadow = true; hall.add(m); }

    // Талбай дахь том гацуур — компанийн гацуур
    const TX = 2.2, TZ = 8.6;
    const tree = this.group("tree", [TX, 4, TZ]);
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(9, 0.12, 6.4), new THREE.MeshLambertMaterial({ color: 0xdfe4ea }));
    plaza.position.set(TX, 0.06, TZ);
    plaza.receiveShadow = true;
    tree.add(plaza);
    // Centre Stage: гацуурыг дээрээс тусах прожекторын туяа (сүүдэргүй, additive)
    const fade = makeCanvas(1, 64);
    const grad = fade.ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(1, "#3a3a3a");
    fade.ctx.fillStyle = grad;
    fade.ctx.fillRect(0, 0, 1, 64);
    const fadeTex = new THREE.CanvasTexture(fade.c);
    this.spot = new THREE.MeshBasicMaterial({
      color: 0xfff1d6, alphaMap: fadeTex, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.6, 14, 24, 1, true), this.spot);
    cone.position.set(TX, 7, TZ);
    this.pool = new THREE.MeshBasicMaterial({ color: 0xe8b54a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const poolMesh = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32), this.pool);
    poolMesh.rotation.x = -Math.PI / 2;
    poolMesh.position.set(TX, 0.14, TZ);
    cone.raycast = () => {};
    poolMesh.raycast = () => {};
    tree.add(cone, poolMesh);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.2, 6), flat(PAL.trunk));
    trunk.position.set(TX, 0.72, TZ);
    tree.add(trunk);
    const tiers: [number, number, number][] = [[2.9, 3.0, 1.1], [2.3, 2.7, 2.8], [1.7, 2.3, 4.3], [1.05, 1.9, 5.7]];
    const pine = flat(PAL.pine);
    const bulbSpots: THREE.Vector3[] = [];
    tiers.forEach(([r, h, base], i) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), pine);
      cone.position.set(TX, base + h / 2, TZ);
      cone.castShadow = true;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.42, 8), this.snowMat);
      tip.position.set(TX, base + h - h * 0.21 + 0.02, TZ);
      tree.add(cone, tip);
      const count = [12, 10, 8, 6][i];
      for (let k = 0; k < count; k++) {
        const frac = 0.12 + (k % 2) * 0.16;
        const a = (k / count) * Math.PI * 2 + i * 0.4;
        const rr = r * (1 - frac) * 1.04;
        bulbSpots.push(new THREE.Vector3(TX + Math.cos(a) * rr, base + h * frac, TZ + Math.sin(a) * rr));
      }
    });
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbSpots.length);
    bulbSpots.forEach((p, i) => { this.bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)); this.bulbs.setColorAt(i, BULBS[i % BULBS.length]); });
    tree.add(this.bulbs);
    this.star = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial({ color: PAL.gold }));
    this.star.position.set(TX, 8.0, TZ);
    tree.add(this.star);
    const gifts: [number, number, number, number][] = [[1.4, 1.3, PAL.red, 0.7], [-1.5, 1.1, PAL.gold, 0.6], [0.4, 1.9, 0xf4f1ea, 0.5]];
    for (const [dx, dz, color, s] of gifts) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), flat(color));
      box.position.set(TX + dx, 0.12 + s / 2, TZ + dz);
      box.castShadow = true;
      tree.add(box);
    }

    // Жижиг кафе — өдрийн асуулт
    const CX = 13.8, CZ = 7.6;
    const cafe = this.group("cafe", [CX, 2, CZ]);
    this.block({ x: CX, z: CZ, w: 5, d: 4, h: 3, style: "tan", parent: cafe, roofBoxes: 1, floor: 1.5 });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 1.1), flat(PAL.red));
    awning.rotation.x = 0.35;
    awning.position.set(CX, 2.15, CZ + 2.5);
    const awningSnow = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 0.9), this.snowMat);
    awningSnow.rotation.x = 0.35;
    awningSnow.position.set(CX, 2.27, CZ + 2.42);
    const sign = makeCanvas(32, 9);
    sign.ctx.fillStyle = "#1c2533"; sign.ctx.fillRect(0, 0, 32, 9);
    drawPixelText(sign.ctx, "CAFE", (32 - pixelTextWidth("CAFE", 1)) / 2, 2, 1, "#ffd34d");
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.53), new THREE.MeshBasicMaterial({ map: pixelTexture(sign.c), toneMapped: false }));
    signMesh.position.set(CX, 2.72, CZ + 2.02);
    this.awning = awning;
    for (const m of [awning, awningSnow]) { m.castShadow = true; cafe.add(m); }
    cafe.add(signMesh);
  }

  private buildBlocks() {
    // Панел орон сууцнууд — миний ширээ
    const blocks: [number, number, number, number, number][] = [
      [-15.2, -3, 3.6, 11, 7.2], [-15.2, 10, 3.6, 7.5, 5.4], [-3.5, -12.4, 12, 3.6, 8],
      [10.2, -12.4, 9, 3.6, 6.2], [15.6, -2.6, 3.6, 8, 6.6],
    ];
    for (const [x, z, w, d, h] of blocks) {
      const g = this.group("blocks", [x, h / 2, z]);
      this.block({ x, z, w, d, h, style: "panel", parent: g });
    }
    // Чимэглэлийн тоосгон байшингууд
    const deco = this.group(null, [0, 0, 0]);
    this.block({ x: 4.5, z: 16, w: 4, d: 3, h: 2.6, style: "brick", parent: deco, floor: 1.3 });
    this.block({ x: 16.5, z: 15.5, w: 3.6, d: 3.6, h: 2.4, style: "brick", parent: deco, floor: 1.2 });
    this.block({ x: -16, z: 18.5, w: 4, d: 3, h: 3, style: "brick", parent: deco, floor: 1.5 });
  }

  private buildTrees() {
    const spots = TREES;
    const n = spots.length;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 5), new THREE.MeshLambertMaterial({ color: PAL.trunk }), n);
    const low = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1.6, 7), new THREE.MeshLambertMaterial({ color: PAL.pine, flatShading: true }), n);
    const high = new THREE.InstancedMesh(new THREE.ConeGeometry(0.72, 1.3, 7), new THREE.MeshLambertMaterial({ color: PAL.pine, flatShading: true }), n);
    const tip = new THREE.InstancedMesh(new THREE.ConeGeometry(0.36, 0.62, 7), this.snowMat, n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    spots.forEach(([x, z, s], i) => {
      const at = (y: number) => m.compose(new THREE.Vector3(x, y * s, z), q, new THREE.Vector3(s, s, s));
      trunk.setMatrixAt(i, at(0.35));
      low.setMatrixAt(i, at(1.35));
      high.setMatrixAt(i, at(2.25));
      tip.setMatrixAt(i, at(2.62));
    });
    this.treeParts = [trunk, low, high, tip];
    for (const mesh of this.treeParts) { mesh.castShadow = true; this.scene.add(mesh); }
  }

  private buildCars() {
    const cars = CARS;
    const colors = ["#2f4a6b", "#e6e2d6", "#3c6e71", "#d9a441", "#5a6678", "#8e4636"].map((c) => new THREE.Color(c));
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.5, 0.75), new THREE.MeshLambertMaterial({ color: 0xffffff }), cars.length);
    const cabin = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.4, 0.7), new THREE.MeshLambertMaterial({ color: 0x2a3442 }), cars.length);
    const roof = new THREE.InstancedMesh(new THREE.BoxGeometry(0.84, 0.12, 0.74), this.snowMat, cars.length);
    const m = new THREE.Matrix4();
    cars.forEach(([x, z, vertical], i) => {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), vertical ? Math.PI / 2 : 0);
      const one = new THREE.Vector3(1, 1, 1);
      body.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0.33, z), q, one));
      body.setColorAt(i, colors[i % colors.length]);
      cabin.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0.78, z), q, one));
      roof.setMatrixAt(i, m.compose(new THREE.Vector3(x, 1.04, z), q, one));
    });
    this.carBody = body;
    for (const mesh of [body, cabin, roof]) { mesh.castShadow = true; this.scene.add(mesh); }
  }

  private buildRoofBoxes() {
    const n = this.roofBoxes.length;
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xb4aea2 }), n);
    const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.snowMat, n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    this.roofBoxes.forEach((b, i) => {
      body.setMatrixAt(i, m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.w, b.h, b.d)));
      cap.setMatrixAt(i, m.compose(new THREE.Vector3(b.x, b.y + b.h / 2 + 0.07, b.z), q, new THREE.Vector3(b.w + 0.12, 0.16, b.d + 0.12)));
    });
    body.castShadow = true;
    this.scene.add(body, cap);
  }

  private buildSnow() {
    const count = 700; // < 1000
    const pos = new Float32Array(count * 3);
    this.snowSpeed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos.set([(this.rand() - 0.5) * 56, this.rand() * 42, (this.rand() - 0.5) * 56], i * 3);
      this.snowSpeed[i] = 1.4 + this.rand() * 1.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const dot = makeCanvas(16, 16);
    dot.ctx.fillStyle = "#fff";
    dot.ctx.beginPath(); dot.ctx.arc(8, 8, 7, 0, Math.PI * 2); dot.ctx.fill();
    const pr = this.renderer.getPixelRatio();
    this.snow = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xffffff, size: 2.6 * pr, sizeAttenuation: false, map: new THREE.CanvasTexture(dot.c), transparent: true, depthWrite: false, opacity: 0.8,
    }));
    this.snow.frustumCulled = false;
    this.scene.add(this.snow);
  }

  private buildFireworks() {
    const n = BURSTS * PER_BURST;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.fire = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 4.5 * this.renderer.getPixelRatio(), sizeAttenuation: false, vertexColors: true,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    this.fire.visible = false;
    this.fire.frustumCulled = false;
    this.scene.add(this.fire);
  }

  private drawLed() {
    const ctx = this.led.ctx;
    const g = ctx.createLinearGradient(0, 0, 96, 0);
    g.addColorStop(0, "#1d3570");
    g.addColorStop(1, "#0d1a3d");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 54);
    ctx.fillStyle = "rgba(0,0,0,.16)";
    for (let y = 1; y < 54; y += 2) ctx.fillRect(0, y, 96, 1);
    const left = Math.max(0, Math.ceil((this.opts.newYear - Date.now()) / 1000));
    // 4 секунд тутам шоуны нэр ↔ тоолол
    if (this.opts.still || (left > 0 && Math.floor(Date.now() / 4000) % 2 === 0)) {
      drawPixelText(ctx, "MCSTECHNIGHT", (96 - pixelTextWidth("MCSTECHNIGHT", 2)) / 2, 10, 2, "#fff1d6");
      drawPixelText(ctx, "· S5 ·", (96 - pixelTextWidth("· S5 ·", 3)) / 2, 28, 3, "#e8b54a");
      this.led.tex.needsUpdate = true;
      return;
    }
    drawPixelText(ctx, "HAPPY 2027", (96 - pixelTextWidth("HAPPY 2027", 2)) / 2, 8, 2, "#fff1d6");
    const pad = (v: number) => String(v).padStart(2, "0");
    const text = left === 0 ? "2027!" : `${pad(Math.floor(left / 86400))}:${pad(Math.floor(left / 3600) % 24)}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`;
    drawPixelText(ctx, text, (96 - pixelTextWidth(text, 2)) / 2, 32, 2, "#e8b54a");
    this.led.tex.needsUpdate = true;
  }

  private setAllLit(on: boolean) {
    if (this.allLit === on) return;
    this.allLit = on;
    for (const w of this.windows) { w.mat.emissiveMap = on ? w.allLit : w.lit; w.mat.needsUpdate = true; }
  }

  // ---------- ялгааг ол (§8.5) ----------

  private prepareStill(changed: boolean) {
    this.reduced = true;
    this.snow.visible = false;
    const sky = makeCanvas(1, 64);
    const g = sky.ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, "#9fb2c9");
    g.addColorStop(1, "#dfe6ee");
    sky.ctx.fillStyle = g;
    sky.ctx.fillRect(0, 0, 1, 64);
    const bg = new THREE.CanvasTexture(sky.c);
    bg.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = bg;
    this.targetGoal.copy(STILL_VIEW.target);
    this.zoomGoal = STILL_VIEW.zoom;
    this.snapCamera();

    const spot = (id: string, at: [number, number, number], r: number) => this.spots.push({ id, at: new THREE.Vector3(...at), r });
    const flat = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, at: [number, number, number]) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...at);
      m.castShadow = true;
      this.scene.add(m);
      return m;
    };

    // 1. A street tree is gone
    const [tx, tz, ts] = TREES[GONE_TREE];
    spot("tree", [tx, 1.5 * ts, tz], 1.4);
    // 2. A car turns red
    const [cx, cz] = CARS[RED_CAR];
    spot("car", [cx, 0.6, cz], 1.1);
    // 3. An extra rooftop box on the town hall
    spot("roofbox", [-2.6, 4.3, 6.8], 1);
    // 4. Two lit windows on the green neighbour
    spot("window", [-4.25, 9.4, 0.55], 1);
    // 5. No star on the big tree
    spot("star", [2.2, 8, 8.6], 0.9);
    // 6. The cafe awning turns teal
    spot("awning", [13.8, 2.2, 10.1], 1.6);
    // 7. A snowman on the square
    spot("snowman", [5.8, 1.1, 6.4], 1.1);
    if (!changed) return;

    for (const m of this.treeParts) { m.setMatrixAt(GONE_TREE, new THREE.Matrix4().makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; }
    this.carBody.setColorAt(RED_CAR, new THREE.Color(PAL.red));
    if (this.carBody.instanceColor) this.carBody.instanceColor.needsUpdate = true;
    add(new THREE.BoxGeometry(0.9, 0.7, 0.9), new THREE.MeshLambertMaterial({ color: 0xb4aea2 }), [-2.6, 4.3, 6.8]);
    add(new THREE.BoxGeometry(1.02, 0.16, 1.02), this.snowMat, [-2.6, 4.73, 6.8]);
    const lit = new THREE.MeshBasicMaterial({ color: LIT[0], toneMapped: false });
    for (const x of [-4.72, -3.8]) add(new THREE.PlaneGeometry(0.62, 0.5), lit, [x, 9.4, 0.53]).castShadow = false;
    this.star.visible = false;
    this.awning.material = flat(0x3f909d);
    const white = this.snowMat;
    add(new THREE.SphereGeometry(0.5, 10, 8), white, [5.8, 0.6, 6.4]);
    add(new THREE.SphereGeometry(0.36, 10, 8), white, [5.8, 1.28, 6.4]);
    add(new THREE.SphereGeometry(0.26, 10, 8), white, [5.8, 1.8, 6.4]);
    add(new THREE.ConeGeometry(0.07, 0.3, 6), flat(0xe07b2c), [5.8, 1.8, 6.7]).rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), flat(PAL.ink), [5.8, 2.15, 6.4]);
  }

  // ---------- камер, оролт ----------

  private resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.halfHeight = Math.max(25, 20 / aspect);
    this.camera.top = this.halfHeight;
    this.camera.bottom = -this.halfHeight;
    this.camera.left = -this.halfHeight * aspect;
    this.camera.right = this.halfHeight * aspect;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private snapCamera() {
    this.az = this.azGoal;
    this.target.copy(this.targetGoal);
    this.camera.zoom = this.zoomGoal;
    this.camera.updateProjectionMatrix();
  }

  private placeCamera() {
    const dir = new THREE.Vector3(Math.sin(this.az) * CAM_OUT, CAM_UP, Math.cos(this.az) * CAM_OUT);
    const n = dir.clone().normalize();
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize();
    // Доод sheet-д дарагдахгүйн тулд барилгыг дэлгэцийн дээд хэсэгт байрлуулна
    const shift = this.opts.still ? 0 : this.zoomGoal > 1 ? 0.28 : 0.12;
    const look = this.target.clone().addScaledVector(up, -(this.halfHeight / this.camera.zoom) * shift);
    this.camera.position.copy(look).add(dir);
    this.camera.lookAt(look);
  }

  private pick(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = ray.intersectObjects(this.pickables, true)[0];
    let obj: THREE.Object3D | null = hit?.object ?? null;
    while (obj && !obj.userData.id) obj = obj.parent;
    const id = (obj?.userData.id as BuildingId | undefined) ?? null;
    this.focus(id, obj ?? undefined);
    this.opts.onSelect(id);
  }

  private onDown = (e: PointerEvent) => {
    if (!this.interactive) return;
    this.pointer = { x: e.clientX, y: e.clientY, t: performance.now(), lastX: e.clientX, moved: false };
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };

  private onMove = (e: PointerEvent) => {
    const p = this.pointer;
    if (!p) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) p.moved = true;
    if (p.moved) {
      // Зөвхөн босоо тэнхлэгийг тойрч эргэнэ
      this.azGoal -= (e.clientX - p.lastX) * 0.008;
      this.az = this.azGoal;
      this.dirty = true;
    }
    p.lastX = e.clientX;
  };

  private onUp = (e: PointerEvent) => {
    const p = this.pointer;
    this.pointer = null;
    if (p && !p.moved && performance.now() - p.t < 600) this.pick(e.clientX, e.clientY);
  };

  private onCancel = () => { this.pointer = null; };

  private onVisibility = () => {
    if (this.disposed) return;
    if (document.hidden) this.renderer.setAnimationLoop(null);
    else { this.clock.getDelta(); this.renderer.setAnimationLoop(this.loop); }
  };

  // ---------- render loop ----------

  private loop = () => {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.getElapsedTime();

    const second = Math.floor(Date.now() / 1000);
    if (second !== this.ledSecond) { this.ledSecond = second; this.drawLed(); this.dirty = true; }

    if (!this.reduced) {
      const k = 1 - Math.exp(-dt * 4.5);
      this.az += (this.azGoal - this.az) * k;
      this.target.lerp(this.targetGoal, k);
      const z = this.camera.zoom + (this.zoomGoal - this.camera.zoom) * k;
      if (Math.abs(z - this.camera.zoom) > 1e-4) { this.camera.zoom = z; this.camera.updateProjectionMatrix(); }
      this.nightT += Math.sign(this.nightGoal - this.nightT) * Math.min(Math.abs(this.nightGoal - this.nightT), dt * 1.2);

      const pos = this.snow.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < this.snowSpeed.length; i++) {
        arr[i * 3 + 1] -= this.snowSpeed[i] * dt;
        arr[i * 3] += Math.sin(t * 0.6 + i) * dt * 0.35;
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 42;
      }
      pos.needsUpdate = true;

      this.star.rotation.y += dt * 1.1;
      const step = Math.floor(t / 0.7);
      if (step !== this.bulbStep) {
        this.bulbStep = step;
        for (let i = 0; i < this.bulbs.count; i++) this.bulbs.setColorAt(i, BULBS[(i + step) % BULBS.length]);
        if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
      }
      this.updateFireworks(t);
      this.dirty = true;
    }

    this.applyNight();
    this.placeCamera();
    if (this.dirty) {
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    }
  };

  private applyNight() {
    const n = this.nightT;
    this.hemi.intensity = 2.1 - 1.55 * n;
    this.sun.intensity = 2.4 - 2.05 * n;
    this.sun.color.setRGB(1, 0.945 - 0.2 * n, 0.86 + 0.14 * n);
    const glow = this.allLit ? 1.15 : 0.95;
    for (const w of this.windows) w.mat.emissiveIntensity = glow * n;
    this.tipLight.color.setRGB(0.35 + 0.65 * n, 0.12 + 0.08 * n, 0.14 + 0.1 * n);
    this.spot.opacity = 0.16 * n;
    this.pool.opacity = 0.22 * n;
    this.lampBulbs.color.setRGB(0.6 + 0.4 * n, 0.64 + 0.25 * n, 0.68 - 0.1 * n);
  }

  private updateFireworks(t: number) {
    if (this.fireStart < 0) return;
    const elapsed = t - this.fireStart;
    const posAttr = this.fire.geometry.attributes.position as THREE.BufferAttribute;
    const colAttr = this.fire.geometry.attributes.color as THREE.BufferAttribute;
    const pos = posAttr.array as Float32Array;
    const col = colAttr.array as Float32Array;
    let alive = false;
    for (let b = 0; b < BURSTS; b++) {
      const { start, origin } = this.bursts[b];
      const age = elapsed - start;
      const fade = age < 0 || age > FIRE_LIFE ? 0 : 1 - age / FIRE_LIFE;
      if (age < FIRE_LIFE) alive = true;
      for (let p = 0; p < PER_BURST; p++) {
        const i = (b * PER_BURST + p) * 3;
        const a = Math.max(0, age);
        pos[i] = origin.x + this.fireVel[i] * a;
        pos[i + 1] = origin.y + this.fireVel[i + 1] * a - 2.6 * a * a;
        pos[i + 2] = origin.z + this.fireVel[i + 2] * a;
        col[i] = this.fireBase[i] * fade;
        col[i + 1] = this.fireBase[i + 1] * fade;
        col[i + 2] = this.fireBase[i + 2] * fade;
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    if (!alive) { this.fireStart = -1; this.fire.visible = false; }
  }
}
