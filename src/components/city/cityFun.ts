// Зул сарын хотын амьдрал: тоглоомын талбай, цасан хүн бүтээж буй хүүхдүүд, цасан бөмбөгний
// тулаан, чарганы толгод, тэшүүрийн талбай, Санта, зул сарын зах, дуулагчид.
// Хөдөлгөөнгүй бүх хэсэг нэг vertex-color mesh (нэг draw call); хөдөлдөг хэсэг л тусдаа.
// Байршил: cityEngine-ийн хоосон цастай талбайнууд (зам, явган зам, барилгаас зайтай).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Geo = THREE.BufferGeometry;

const SNOW = "#f4f7fb";
const CLEARED = "#dfe4ea";
const ICE = "#cde8f4";
const WOOD = "#8a5a3b";
const DARK_WOOD = "#5e3c26";
const RED = "#c8323c";
const GOLD = "#ffd34d";
const INK = "#1c2533";
const TROUSERS = "#2b3442";
const CARROT = "#ee8a2c";
const PINE = "#1f4a35";
const COATS = ["#2f4a6b", "#3c6e71", "#d9a441", "#8e4636", "#c8323c", "#5a6678", "#7b5cff", "#2f8a58"];
const KNITS = ["#c8323c", "#ffd34d", "#f4f7fb", "#3f909d", "#ff8ad8"];
const SKINS = ["#f1c9a5", "#d9a77c", "#b9835a"];
const BULB_COLORS = ["#ffd34d", "#ff5a5f", "#5ad1ff", "#7cf29a", "#ffe2a8"];

const col = new THREE.Color();
const euler = new THREE.Euler();
const mat4 = new THREE.Matrix4();

/** Геометрийг нэг өнгөөр будаж (vertex color), эргүүлээд байрлуулна */
function paint(g: Geo, color: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): Geo {
  if (rx || ry || rz) g.applyMatrix4(mat4.makeRotationFromEuler(euler.set(rx, ry, rz)));
  g.translate(x, y, z);
  col.set(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([col.r, col.g, col.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}
const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
  paint(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
const ball = (r: number, c: string, x = 0, y = 0, z = 0) => paint(new THREE.SphereGeometry(r, 8, 6), c, x, y, z);
const cyl = (r: number, h: number, c: string, x = 0, y = 0, z = 0, seg = 10) => paint(new THREE.CylinderGeometry(r, r, h, seg), c, x, y, z);
const cone = (r: number, h: number, c: string, x = 0, y = 0, z = 0, seg = 6, ry = 0) => paint(new THREE.ConeGeometry(r, h, seg), c, x, y, z, 0, ry);

/** Хэсгүүдийг нийлүүлж, босоо тэнхлэгээр эргүүлж, байрлуулна */
function place(parts: Geo[], x = 0, y = 0, z = 0, ry = 0, s = 1): Geo {
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  if (s !== 1) g.scale(s, s, s);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

type Pose = "stand" | "sit" | "up" | "reach";
/** Хүн (нүүр нь +z). Том хүний өндөр ≈ 1 (явган хүнтэй ижил), хүүхэд нь scale ≈ 0.62.
 *  sit: суудал дээр — гарал үүсэл нь суудлын түвшин */
function person(coat: string, knit: string, skin: string, pose: Pose = "stand", s = 1, extra: Geo[] = []): Geo {
  const sit = pose === "sit";
  const lift = sit ? -0.2 : 0;
  const parts: Geo[] = sit
    ? [box(0.11, 0.11, 0.3, TROUSERS, -0.08, 0.06, 0.1), box(0.11, 0.11, 0.3, TROUSERS, 0.08, 0.06, 0.1)]
    : [box(0.11, 0.28, 0.11, TROUSERS, -0.08, 0.14, 0), box(0.11, 0.28, 0.11, TROUSERS, 0.08, 0.14, 0)];
  parts.push(
    box(0.32, 0.42, 0.24, coat, 0, 0.49 + lift, 0),
    box(0.3, 0.07, 0.27, knit, 0, 0.71 + lift, 0),
    box(0.2, 0.2, 0.2, skin, 0, 0.84 + lift, 0),
    box(0.22, 0.09, 0.22, knit, 0, 0.97 + lift, 0),
    ball(0.05, SNOW, 0, 1.04 + lift, 0),
  );
  if (pose === "up") parts.push(box(0.08, 0.32, 0.08, coat, -0.2, 0.86 + lift, 0.02), box(0.08, 0.32, 0.08, coat, 0.2, 0.86 + lift, 0.02));
  else if (pose === "reach" || sit) parts.push(box(0.08, 0.08, 0.3, coat, -0.2, 0.6 + lift, 0.14), box(0.08, 0.08, 0.3, coat, 0.2, 0.6 + lift, 0.14));
  else parts.push(box(0.08, 0.3, 0.08, coat, -0.2, 0.52, 0), box(0.08, 0.3, 0.08, coat, 0.2, 0.52, 0));
  parts.push(...extra);
  return place(parts, 0, 0, 0, 0, s);
}

/** Цасан хүн: малгай, ороолт, лууван хамар, товчнууд (нүүр нь +z) */
function snowman(s = 1, scarf = RED, hat = INK): Geo {
  return place([
    ball(0.36, SNOW, 0, 0.3, 0), ball(0.27, SNOW, 0, 0.72, 0), ball(0.19, SNOW, 0, 1.02, 0),
    box(0.3, 0.06, 0.3, scarf, 0, 0.88, 0), box(0.08, 0.22, 0.06, scarf, 0.1, 0.78, 0.15),
    paint(new THREE.ConeGeometry(0.045, 0.2, 4), CARROT, 0, 1.0, 0.25, Math.PI / 2),
    box(0.04, 0.04, 0.02, INK, -0.06, 1.07, 0.17), box(0.04, 0.04, 0.02, INK, 0.06, 1.07, 0.17),
    box(0.05, 0.05, 0.02, INK, 0, 0.78, 0.26), box(0.05, 0.05, 0.02, INK, 0, 0.66, 0.26),
    box(0.3, 0.03, 0.3, hat, 0, 1.18, 0), box(0.2, 0.2, 0.2, hat, 0, 1.29, 0),
    box(0.06, 0.32, 0.04, DARK_WOOD, -0.33, 0.78, 0, 0, 0, 0.9), box(0.06, 0.32, 0.04, DARK_WOOD, 0.33, 0.78, 0, 0, 0, -0.9),
  ], 0, 0, 0, 0, s);
}

/** Чимэглэлтэй жижиг гацуур */
function smallTree(h: number): Geo {
  return place([
    cyl(0.07, 0.2, DARK_WOOD, 0, 0.1, 0, 5),
    cone(h * 0.32, h * 0.55, PINE, 0, 0.2 + h * 0.27, 0, 7), cone(h * 0.24, h * 0.45, PINE, 0, 0.2 + h * 0.55, 0, 7),
    cone(h * 0.12, h * 0.2, SNOW, 0, 0.2 + h * 0.8, 0, 7),
  ]);
}

/** Хөдөлдөг хэсэг ба түүнийг кадр бүр байрлуулах функц */
type Mover = { obj: THREE.Object3D; step: (t: number) => void };

export type CityFun = { update: (t: number) => void };

/**
 * Зул сарын үзэгдлүүдийг scene-д нэмнэ. Хөдөлгөөнгүй горимд update(0)-ийг нэг удаа дуудахад
 * бүгд зогсонги байрлалаа авна.
 */
export function buildCityFun(scene: THREE.Scene): CityFun {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const stat: Geo[] = [];
  const bulbs: Geo[] = [];
  const movers: Mover[] = [];
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const kid = (pose: Pose = "stand", extra: Geo[] = []) => person(pick(COATS), pick(KNITS), pick(SKINS), pose, 0.62, extra);
  const adult = (pose: Pose = "stand", extra: Geo[] = []) => person(pick(COATS), pick(KNITS), pick(SKINS), pose, 1, extra);
  const mesh = (g: Geo, shadow = true) => {
    const m = new THREE.Mesh(g, material);
    m.castShadow = shadow;
    return m;
  };
  /** Хөдөлдөг хэсэг: Object3D + кадр бүрийн функц */
  const mover = (obj: THREE.Object3D, step: (t: number) => void) => { scene.add(obj); movers.push({ obj, step }); };
  /** Хоёр цэгийн хооронд унжсан гэрлийн утас (bulbs) */
  const lightString = (a: THREE.Vector3, b: THREE.Vector3, n: number, sag = 0.12) => {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const p = a.clone().lerp(b, u);
      p.y -= Math.sin(Math.PI * u) * sag;
      bulbs.push(box(0.07, 0.07, 0.07, BULB_COLORS[(i + bulbs.length) % BULB_COLORS.length], p.x, p.y, p.z));
    }
  };

  // ---------- 1. Тоглоомын талбай (танхимын урд, өмнө зүгт) ----------
  {
    const PX = -4, PZ = 17.6;
    stat.push(box(6, 0.04, 5, CLEARED, PX, 0.02, PZ));
    // Хашаа: шон + хөндлөвч, -z талд (явган замын тал) хаалга
    for (let k = 0; k <= 8; k++) {
      const x = PX - 3 + k * 0.75;
      stat.push(box(0.07, 0.38, 0.07, WOOD, x, 0.19, PZ + 2.5));
      if (Math.abs(x - PX) > 0.5) stat.push(box(0.07, 0.38, 0.07, WOOD, x, 0.19, PZ - 2.5));
    }
    for (let k = 0; k <= 6; k++) for (const x of [PX - 3, PX + 3]) stat.push(box(0.07, 0.38, 0.07, WOOD, x, 0.19, PZ - 2.5 + k * (5 / 6)));
    stat.push(box(6, 0.05, 0.05, WOOD, PX, 0.34, PZ + 2.5), box(0.05, 0.05, 5, WOOD, PX - 3, 0.34, PZ), box(0.05, 0.05, 5, WOOD, PX + 3, 0.34, PZ));
    stat.push(box(2.45, 0.05, 0.05, WOOD, PX - 1.78, 0.34, PZ - 2.5), box(2.45, 0.05, 0.05, WOOD, PX + 1.78, 0.34, PZ - 2.5));

    // Гулгуур: цамхаг, шат, улаан гулгуур
    const SX = PX - 1.7, SZ = PZ - 1.3;
    for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) stat.push(box(0.08, 1.4, 0.08, GOLD, SX + dx, 0.7, SZ + dz));
    stat.push(box(0.82, 0.08, 0.82, RED, SX, 0.86, SZ));
    stat.push(paint(new THREE.ConeGeometry(0.62, 0.42, 4), "#3f909d", SX, 1.6, SZ, 0, Math.PI / 4), paint(new THREE.ConeGeometry(0.5, 0.2, 4), SNOW, SX, 1.74, SZ, 0, Math.PI / 4));
    for (const dx of [-0.2, 0.2]) stat.push(box(0.05, 0.95, 0.05, WOOD, SX + dx, 0.46, SZ - 0.55, -0.25));
    for (let k = 0; k < 4; k++) stat.push(box(0.4, 0.04, 0.04, WOOD, SX, 0.15 + k * 0.22, SZ - 0.62 + k * 0.055));
    const slideLen = Math.hypot(1.5, 0.8), slope = Math.atan2(0.8, 1.5);
    stat.push(box(0.46, 0.05, slideLen, RED, SX, 0.48, SZ + 0.4 + 0.75, slope));
    for (const dx of [-0.24, 0.24]) stat.push(box(0.04, 0.1, slideLen, "#ff8a8f", SX + dx, 0.54, SZ + 0.4 + 0.75, slope));
    // Гулгагч хүүхэд: дээрээс доош гулгаад доор хэсэг зогсоно
    const slider = mesh(kid("sit"));
    mover(slider, (t) => {
      const u = (t % 2.6) / 1.6;
      const k = Math.min(1, u);
      slider.position.set(SX, 0.92 - 0.8 * k * k, SZ + 0.4 + 1.5 * k * k);
      slider.rotation.x = k < 1 ? slope : 0;
    });

    // Савлуур: A хүрээ, хоёр савлуур дээр хүүхэд
    const WX = PX + 1.3, WZ = PZ - 1.0;
    for (const dx of [-1.05, 1.05]) for (const dz of [-0.32, 0.32]) stat.push(box(0.07, 1.55, 0.07, "#3f909d", WX + dx, 0.72, WZ + dz, dz > 0 ? -0.22 : 0.22));
    stat.push(box(2.3, 0.08, 0.08, "#3f909d", WX, 1.46, WZ));
    [-0.45, 0.45].forEach((dx, i) => {
      const pivot = new THREE.Group();
      pivot.position.set(WX + dx, 1.44, WZ);
      pivot.add(mesh(place([
        box(0.02, 1.05, 0.02, INK, -0.14, -0.53, 0), box(0.02, 1.05, 0.02, INK, 0.14, -0.53, 0),
        box(0.34, 0.04, 0.18, RED, 0, -1.06, 0),
      ]), false));
      const rider = mesh(kid("sit"));
      rider.position.set(0, -1.04, -0.05);
      pivot.add(rider);
      mover(pivot, (t) => { pivot.rotation.x = Math.sin(t * 2.3 + i * 2.1) * 0.55; });
    });

    // Дүүжин (see-saw)
    const TX = PX + 1.3, TZ = PZ + 1.35;
    stat.push(box(0.18, 0.3, 0.22, "#3f909d", TX, 0.15, TZ));
    const beam = new THREE.Group();
    beam.position.set(TX, 0.32, TZ);
    beam.add(mesh(place([box(1.9, 0.05, 0.18, GOLD), box(0.04, 0.2, 0.18, INK, -0.7, 0.12, 0), box(0.04, 0.2, 0.18, INK, 0.7, 0.12, 0)]), false));
    for (const side of [-1, 1]) {
      const r = mesh(kid("sit"));
      r.position.set(side * 0.82, 0.04, 0);
      r.rotation.y = side * -Math.PI / 2;
      beam.add(r);
    }
    mover(beam, (t) => { beam.rotation.z = Math.sin(t * 1.7) * 0.2; });

    // Эргэдэг тойруулга (merry-go-round), дээр нь хоёр хүүхэд
    const MX = PX - 1.5, MZ = PZ + 1.3;
    stat.push(cyl(0.12, 0.12, INK, MX, 0.06, MZ));
    const ride = new THREE.Group();
    ride.position.set(MX, 0.13, MZ);
    const handles: Geo[] = [cyl(0.72, 0.07, "#7b5cff", 0, 0, 0, 16), cyl(0.04, 0.6, GOLD, 0, 0.3, 0, 6)];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      handles.push(box(0.04, 0.4, 0.04, GOLD, Math.cos(a) * 0.5, 0.2, Math.sin(a) * 0.5), box(0.5, 0.04, 0.04, GOLD, Math.cos(a) * 0.25, 0.42, Math.sin(a) * 0.25, 0, -a));
    }
    ride.add(mesh(place(handles), false));
    for (const a of [0.8, 0.8 + Math.PI]) {
      const r = mesh(kid("reach"));
      r.position.set(Math.cos(a) * 0.55, 0.04, Math.sin(a) * 0.55);
      r.rotation.y = Math.PI / 2 - a + Math.PI;
      ride.add(r);
    }
    mover(ride, (t) => { ride.rotation.y = t * 1.1; });

    // Сандал дээр суугаа эцэг эх
    stat.push(box(1.1, 0.05, 0.36, WOOD, PX + 2.1, 0.34, PZ + 2.05), box(1.1, 0.3, 0.05, WOOD, PX + 2.1, 0.5, PZ + 2.22));
    for (const dx of [-0.45, 0.45]) stat.push(box(0.06, 0.32, 0.3, DARK_WOOD, PX + 2.1 + dx, 0.16, PZ + 2.05));
    stat.push(place([adult("sit")], PX + 2.1, 0.37, PZ + 2.02, Math.PI));
  }

  // ---------- 2. Цасан хүн бүтээж буй хүүхдүүд (тоосгон байшингийн ард) ----------
  {
    const BX = 3.4, BZ = 21.6;
    // Өнхрүүлсэн цасан бөмбөгний ул мөр: цэвэрлэгдсэн цагираг
    const RX = BX - 1.7, RZ = BZ + 0.4, R = 1.0;
    stat.push(paint(new THREE.TorusGeometry(R, 0.17, 3, 28), CLEARED, RX, 0.015, RZ, Math.PI / 2));
    // Хагас бүтсэн цасан хүн: доод хоёр бөмбөг; нэг хүүхэд толгойг өргөж, нөгөө нь гараа өргөнө
    stat.push(ball(0.36, SNOW, BX, 0.3, BZ), ball(0.27, SNOW, BX, 0.72, BZ), box(0.05, 0.05, 0.02, INK, BX + 0.27, 0.74, BZ, 0, Math.PI / 2));
    const lifter = new THREE.Group();
    lifter.position.set(BX + 0.62, 0, BZ + 0.1);
    lifter.rotation.y = -Math.PI / 2;
    lifter.add(mesh(kid("up")));
    const head = mesh(ball(0.18, SNOW));
    head.position.set(0, 0.86, 0.1);
    lifter.add(head);
    mover(lifter, (t) => { head.position.y = 0.84 + Math.abs(Math.sin(t * 2.4)) * 0.08; });
    stat.push(place([kid("up")], BX - 0.2, 0, BZ + 0.7, Math.PI * 0.85));
    stat.push(paint(new THREE.ConeGeometry(0.045, 0.2, 4), CARROT, BX - 0.5, 0.05, BZ + 1.0, Math.PI / 2, 0.6));
    // Том бөмбөг өнхрүүлэгч хүүхэд: цагирагийн дагуу
    const roller = mesh(kid("reach"));
    const rollBall = mesh(ball(0.26, SNOW));
    scene.add(rollBall);
    mover(roller, (t) => {
      const a = t * 0.45;
      roller.position.set(RX + Math.cos(a) * R, 0, RZ + Math.sin(a) * R);
      roller.rotation.y = -a; // тойргийн дагуу урагш (нүүр +z → шүргэгч)
      const b = a + 0.42;
      rollBall.position.set(RX + Math.cos(b) * R, 0.24, RZ + Math.sin(b) * R);
    });
    // Бэлэн цасан хүн
    stat.push(place([snowman(1, "#3f909d", RED)], BX + 1.9, 0, BZ - 0.4, -0.5));
  }

  // ---------- 3. Цасан бөмбөгний тулаан: хоёр цасан цайз (баруун урд талбай) ----------
  {
    const FX = -21.3, FZ = 10.6;
    const kids: THREE.Vector3[] = [];
    for (const side of [-1, 1]) {
      const z = FZ + side * 2.0;
      for (let k = 0; k < 5; k++) {
        const h = k % 2 ? 0.42 : 0.34;
        stat.push(box(0.44, h, 0.34, SNOW, FX - 0.96 + k * 0.48, h / 2, z));
      }
      stat.push(box(0.5, 0.36, 0.34, SNOW, FX - 1.3, 0.18, z + side * 0.3, 0, 0.9), box(0.5, 0.36, 0.34, SNOW, FX + 1.3, 0.18, z + side * 0.3, 0, -0.9));
      for (const dx of [-0.55, 0.55]) {
        const p = new THREE.Vector3(FX + dx, 0, z + side * 0.42);
        kids.push(p);
        stat.push(place([kid(dx * side > 0 ? "up" : "stand")], p.x, 0, p.z, side > 0 ? Math.PI : 0));
      }
      // Нөөц бөмбөгнүүд
      for (let k = 0; k < 4; k++) stat.push(ball(0.07, SNOW, FX - 0.3 + k * 0.14, 0.07, z + side * 0.62));
    }
    // Нисэж буй бөмбөгнүүд: нэг талаас нөгөө рүү нуман замаар
    const throwBalls = [0, 1, 2].map(() => mesh(ball(0.075, SNOW), false));
    // kids: 0, 1 = хойд цайз; 2, 3 = өмнөд цайз. Шидэлт бүр нэг талаас нөгөө рүү ээлжлэн
    throwBalls.forEach((b, i) => mover(b, (t) => {
      const T = 1.5, tt = t + i * 0.5, round = Math.floor(tt / T), u = (tt % T) / T;
      const side = (round + i) % 2;
      const from = kids[side * 2 + (round % 2)], to = kids[(1 - side) * 2 + ((round + i) % 2)];
      b.position.lerpVectors(from, to, u);
      b.position.y = 0.6 + Math.sin(Math.PI * u) * 1.1;
      b.visible = u < 0.94;
    }));
  }

  // ---------- 4. Чарганы толгод (зүүн урд, сургуулийн хажууд) ----------
  {
    const HX = 21.7, HZ = 15, A = 3, C = 3.6, H = 1.3;
    // Бага зэрэг хөхөвтөр, ирмэгтэй (flat) толгод — цагаан газар дээр хэлбэр нь ялгарна
    const mound = paint(new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), "#e2e9f2").toNonIndexed();
    mound.computeVertexNormals();
    mound.scale(A, H, C);
    mound.translate(HX, 0, HZ);
    const moundMesh = new THREE.Mesh(mound, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    moundMesh.receiveShadow = true;
    scene.add(moundMesh);
    const height = (x: number, z: number) => H * Math.sqrt(Math.max(0, 1 - ((x - HX) / A) ** 2 - ((z - HZ) / C) ** 2));
    // Чарганы хоёр зам (нягтарсан цас), оройд туг, хажууд нь жижиг гацуур
    for (const x of [HX - 0.7, HX + 0.6]) {
      for (let z = HZ + 0.1; z < HZ + C + 0.9; z += 0.24) {
        const y = height(x, z), tilt = Math.atan2(height(x, z - 0.1) - height(x, z + 0.1), 0.2);
        stat.push(box(0.32, 0.02, 0.26, "#c9d3e0", x, y + 0.012, z, tilt));
      }
    }
    stat.push(box(0.04, 0.9, 0.04, INK, HX, H + 0.45, HZ - 0.2), box(0.3, 0.18, 0.02, RED, HX + 0.16, H + 0.8, HZ - 0.2));
    stat.push(place([smallTree(1.1)], HX + 2.1, height(HX + 2.1, HZ - 1.4), HZ - 1.4), place([smallTree(0.9)], HX - 2.0, height(HX - 2.0, HZ + 1.6), HZ + 1.6));
    // Оройд хүлээж буй хүүхдүүд, доор нь харж буй том хүн
    stat.push(place([kid("up")], HX - 0.9, height(HX - 0.9, HZ - 0.6) - 0.02, HZ - 0.6, 0.3));
    stat.push(place([kid(), box(0.22, 0.05, 0.45, RED, 0.25, 0.04, 0.1)], HX + 0.8, height(HX + 0.8, HZ - 0.9) - 0.02, HZ - 0.9, -0.4));
    stat.push(place([adult()], HX - 2.4, 0, HZ + 3.6, Math.PI * 0.8));
    // Хоёр чарга: оройгоос +z тал руу гулгаж, доор зогсоод дахин эхэлнэ
    [HX - 0.7, HX + 0.6].forEach((x, i) => {
      const sled = new THREE.Group();
      sled.add(mesh(place([
        box(0.26, 0.05, 0.5, i ? "#2f6fd0" : RED, 0, 0.08, 0),
        box(0.03, 0.05, 0.56, GOLD, -0.11, 0.03, 0.02), box(0.03, 0.05, 0.56, GOLD, 0.11, 0.03, 0.02),
      ]), false));
      const rider = mesh(kid("sit"));
      rider.position.set(0, 0.1, -0.08);
      sled.add(rider);
      mover(sled, (t) => {
        const T = 3.4, u = ((t + i * 1.7) % T) / 2.4;
        const k = Math.min(1, u);
        const z = HZ + 0.2 + (C + 0.6) * (k * k * 0.4 + k * 0.6);
        const y = height(x, z);
        sled.position.set(x, y, z);
        sled.rotation.x = Math.atan2(height(x, z - 0.1) - height(x, z + 0.1), 0.2);
      });
    });
  }

  // ---------- 5. Тэшүүрийн талбай: гэрэлтэй, голд нь гацуур (зүүн хойд талбай) ----------
  {
    const IX = 19, IZ = -13.4, A = 3.3, C = 2.1;
    stat.push(paint(new THREE.CylinderGeometry(1, 1, 0.05, 36), ICE, 0, 0.03, 0).scale(A, 1, C).translate(IX, 0, IZ));
    const rim = paint(new THREE.TorusGeometry(1, 0.05, 4, 48), SNOW, 0, 0, 0, Math.PI / 2);
    rim.scale(A + 0.08, 1, C + 0.08);
    rim.translate(IX, 0.08, IZ);
    stat.push(rim);
    stat.push(place([smallTree(1.3)], IX, 0, IZ));
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      bulbs.push(box(0.06, 0.06, 0.06, BULB_COLORS[k % BULB_COLORS.length], IX + Math.cos(a) * 0.28, 0.55 + (k % 3) * 0.25, IZ + Math.sin(a) * 0.28));
    }
    // Хашааны шонгууд, хооронд нь гэрлийн утас
    const posts: THREE.Vector3[] = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const p = new THREE.Vector3(IX + Math.cos(a) * (A + 0.3), 0, IZ + Math.sin(a) * (C + 0.3));
      posts.push(p);
      stat.push(box(0.07, 1.0, 0.07, INK, p.x, 0.5, p.z), box(0.12, 0.06, 0.12, SNOW, p.x, 1.03, p.z));
    }
    posts.forEach((p, k) => lightString(p.clone().setY(0.98), posts[(k + 1) % posts.length].clone().setY(0.98), 6));
    // Тэшүүрчид: гадна тойрогт 5, дотор тойрогт 2 (эсрэг чиглэлд); нэг тойрог дээр тэнцүү зайтай
    const skaters = [
      ...[0, 1, 2, 3, 4].map((k) => ({ g: k % 2 ? kid("reach") : adult("reach"), a: A - 0.75, c: C - 0.55, w: 0.42, off: (k / 5) * Math.PI * 2 })),
      ...[0, 1].map((k) => ({ g: kid("up"), a: 1.25, c: 0.85, w: -0.6, off: k * Math.PI })),
    ];
    skaters.forEach((s, i) => {
      const m = mesh(s.g);
      mover(m, (t) => {
        const ang = s.off + t * s.w;
        const x = IX + Math.cos(ang) * s.a, z = IZ + Math.sin(ang) * s.c;
        const dx = -Math.sin(ang) * s.a * Math.sign(s.w), dz = Math.cos(ang) * s.c * Math.sign(s.w);
        m.position.set(x, 0.05, z);
        m.rotation.set(0, Math.atan2(dx, dz), Math.sin(t * 3 + i) * 0.12);
      });
    });
  }

  // ---------- 6. Сантагийн чарга, цаа буга (хойд талд) ----------
  {
    const SX = 11.9, SZ = -18.6;
    const sleigh: Geo[] = [
      box(1.2, 0.42, 0.66, RED, 0, 0.42, 0), box(0.3, 0.5, 0.66, RED, -0.55, 0.72, 0),
      box(1.26, 0.06, 0.7, GOLD, 0, 0.64, 0),
      box(1.5, 0.05, 0.05, GOLD, 0.05, 0.08, -0.3), box(1.5, 0.05, 0.05, GOLD, 0.05, 0.08, 0.3),
      box(0.05, 0.3, 0.05, GOLD, 0.78, 0.22, -0.3, 0, 0, -0.4), box(0.05, 0.3, 0.05, GOLD, 0.78, 0.22, 0.3, 0, 0, -0.4),
      // Бэлгийн уут, бэлгүүд
      paint(new THREE.SphereGeometry(0.34, 8, 6), "#8e4636", -0.42, 0.98, 0).scale(1, 1.1, 1),
      box(0.24, 0.24, 0.24, "#7b5cff", -0.05, 0.78, 0.18), box(0.2, 0.2, 0.2, "#2f8a58", 0.05, 0.75, -0.2),
    ];
    // Санта: улаан хүрэм, цагаан сахал, бүс
    const santa = person(RED, RED, "#f1c9a5", "sit", 1, [
      box(0.22, 0.2, 0.06, SNOW, 0, 0.58, 0.12), box(0.34, 0.06, 0.27, INK, 0, 0.36, 0), box(0.24, 0.05, 0.24, SNOW, 0, 0.73, 0),
    ]);
    stat.push(place([...sleigh, place([santa], 0.1, 0.5, 0, Math.PI / 2)], SX, 0, SZ));
    // Цаа бугууд (дөрөв), урдах нь улаан хамартай
    const deer = (x: number, z: number) => place([
      box(0.55, 0.3, 0.24, "#8a5a3b", 0, 0.52, 0),
      ...[[-0.2, -0.08], [-0.2, 0.08], [0.2, -0.08], [0.2, 0.08]].map(([dx, dz]) => box(0.06, 0.38, 0.06, DARK_WOOD, dx, 0.19, dz)),
      box(0.12, 0.3, 0.12, "#8a5a3b", 0.28, 0.75, 0, 0, 0, -0.4), box(0.22, 0.14, 0.14, "#8a5a3b", 0.4, 0.9, 0),
      box(0.04, 0.22, 0.04, DARK_WOOD, 0.36, 1.06, -0.06, 0.3), box(0.04, 0.22, 0.04, DARK_WOOD, 0.36, 1.06, 0.06, -0.3),
      box(0.12, 0.04, 0.04, DARK_WOOD, 0.32, 1.12, -0.11), box(0.12, 0.04, 0.04, DARK_WOOD, 0.32, 1.12, 0.11),
      box(0.04, 0.08, 0.26, RED, -0.05, 0.6, 0),
    ], x, 0, z);
    for (const [dx, dz] of [[1.5, -0.22], [1.5, 0.22], [2.25, -0.22], [2.25, 0.22]]) stat.push(deer(SX + dx, SZ + dz));
    for (const dz of [-0.22, 0.22]) stat.push(box(1.3, 0.03, 0.03, GOLD, SX + 1.4, 0.55, SZ + dz));
    // Рудольфын хамар: шөнө ч гэрэлтэнэ
    const nose = new THREE.Mesh(ball(0.05, "#ff2b3a"), glow);
    nose.position.set(SX + 2.25 + 0.52, 0.9, SZ - 0.22);
    mover(nose, (t) => { nose.scale.setScalar(1 + Math.max(0, Math.sin(t * 3)) * 0.35); });
    // Бэлгүүд, хүүхдүүд гайхан харна
    stat.push(box(0.26, 0.22, 0.26, GOLD, SX - 0.4, 0.11, SZ + 0.75), box(0.2, 0.18, 0.2, "#3f909d", SX - 0.1, 0.09, SZ + 0.95));
    stat.push(place([kid("up")], SX + 0.4, 0, SZ + 1.2, Math.PI), place([kid()], SX - 0.5, 0, SZ + 1.4, Math.PI * 0.9));
  }

  // ---------- 7. Зул сарын зах: гурван мухлаг (кафены хажууд) ----------
  {
    const MX = -15, ROOFS = ["#c8323c", "#2f8a58", "#c8323c"];
    [-22.4, -19.5, -16.6].forEach((z, i) => {
      const parts: Geo[] = [
        box(1.1, 0.5, 1.5, WOOD, 0, 0.25, 0), box(0.1, 1.15, 1.5, DARK_WOOD, -0.5, 0.58, 0),
        box(0.06, 1.2, 0.06, DARK_WOOD, 0.52, 0.6, -0.72), box(0.06, 1.2, 0.06, DARK_WOOD, 0.52, 0.6, 0.72),
        box(0.06, 1.2, 0.06, DARK_WOOD, -0.52, 0.6, -0.72), box(0.06, 1.2, 0.06, DARK_WOOD, -0.52, 0.6, 0.72),
      ];
      // Судалтай налуу дээвэр + цас
      for (let k = 0; k < 6; k++) parts.push(box(1.4, 0.06, 0.28, k % 2 ? SNOW : ROOFS[i], 0.05, 1.28, -0.7 + k * 0.28, 0, 0, -0.25));
      parts.push(box(1.1, 0.06, 1.7, SNOW, -0.05, 1.36, 0, 0, 0, -0.25));
      // Лангуун дээрх бараа
      const goods = [GOLD, "#7b5cff", "#ff8ad8", "#5ad1ff", "#2f8a58"];
      for (let k = 0; k < 4; k++) parts.push(box(0.18, 0.14 + (k % 2) * 0.08, 0.18, goods[(k + i) % goods.length], 0.2, 0.57 + (k % 2) * 0.04, -0.5 + k * 0.33));
      stat.push(place(parts, MX, 0, z));
      // Худалдагч ба үйлчлүүлэгчид
      stat.push(place([adult("reach")], MX - 0.25, 0, z + 0.1, Math.PI / 2));
      stat.push(place([i === 1 ? kid() : adult()], MX + 1.0, 0, z - 0.3 + (i % 2) * 0.5, -Math.PI / 2));
      lightString(new THREE.Vector3(MX + 0.62, 1.16, z - 0.75), new THREE.Vector3(MX + 0.62, 1.16, z + 0.75), 7, 0.08);
    });
    stat.push(place([smallTree(1.6)], MX + 0.2, 0, -14.4));
    for (let k = 0; k < 8; k++) {
      const a = k * 0.9;
      bulbs.push(box(0.07, 0.07, 0.07, BULB_COLORS[k % BULB_COLORS.length], MX + 0.2 + Math.cos(a) * 0.3, 0.6 + k * 0.1, -14.4 + Math.sin(a) * 0.3));
    }
  }

  // ---------- 8. Цасан хүний гэр бүл (баруун талбай) ----------
  stat.push(place([snowman(1.15, RED, INK)], -21.8, 0, -4.1, 0.5), place([snowman(0.9, GOLD, "#2f4a6b")], -20.6, 0, -3.5, 0.3), place([snowman(0.6, "#7b5cff", RED)], -21.2, 0, -2.6, 0.6));

  // ---------- 9. Зул сарын дуу дуулагчид, дэнлүүтэй (зүүн гудамжны хажууд) ----------
  {
    const CX = 21.2, CZ = -2.4;
    for (let k = 0; k < 4; k++) {
      const a = -0.9 + k * 0.6;
      const m = mesh(adult("reach", [box(0.22, 0.16, 0.04, k % 2 ? RED : "#2f8a58", 0, 0.64, 0.3)]));
      m.position.set(CX + Math.sin(a) * 1.0, 0, CZ + Math.cos(a) * 1.0 - 1.0);
      m.rotation.y = a + Math.PI * 0.25;
      mover(m, (t) => { m.rotation.z = Math.sin(t * 1.6 + k) * 0.06; });
    }
    stat.push(box(0.05, 1.3, 0.05, INK, CX + 0.6, 0.65, CZ - 0.4), box(0.3, 0.04, 0.04, INK, CX + 0.72, 1.28, CZ - 0.4));
    bulbs.push(box(0.16, 0.2, 0.16, "#ffc46b", CX + 0.85, 1.14, CZ - 0.4));
    stat.push(place([snowman(0.85, "#3f909d", RED)], CX + 1.6, 0, CZ + 0.9, -0.6));
  }

  const statMesh = new THREE.Mesh(mergeGeometries(stat)!, material);
  for (const g of stat) g.dispose();
  statMesh.castShadow = true;
  statMesh.receiveShadow = true;
  scene.add(statMesh);
  const bulbMesh = new THREE.Mesh(mergeGeometries(bulbs)!, glow);
  for (const g of bulbs) g.dispose();
  scene.add(bulbMesh);

  const update = (t: number) => { for (const m of movers) m.step(t); };
  update(0);
  return { update };
}
