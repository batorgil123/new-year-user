// Хотын амьдрал: явган хүн, машины зам. Бүх зам хаалттай давталт (loop). Нэг давталт дээрх
// бүх хүн/машин ижил хурдтай, тэнцүү зайтай явдаг тул бие биендээ хэзээ ч давхцахгүй.
// Явган хүний давталтууд зөвхөн явган замаар (PAVEMENTS), машины давталтууд замын эгнээгээр явна;
// хоёр төрлийн давталт хоорондоо огтлолцдоггүй. Энэ файл three-ээс хамааралгүй (цэвэр өгөгдөл).

export type Pt = [number, number]; // [x, z]
export type Path = { pts: Pt[]; acc: number[]; length: number };
export type Pose = { x: number; z: number; yaw: number };
export type Rect = [x0: number, x1: number, z0: number, z1: number];

export function makePath(pts: Pt[]): Path {
  const acc = [0];
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % pts.length];
    acc.push(acc[i] + Math.hypot(bx - ax, bz - az));
  }
  return { pts, acc, length: acc[pts.length] };
}

/** Давталт дээрх `s` зайн цэг; yaw нь локал +x-ийг явах чиглэл рүү эргүүлнэ */
export function poseAt(p: Path, s: number, out: Pose): Pose {
  const d = ((s % p.length) + p.length) % p.length;
  let i = 0;
  while (i < p.pts.length - 1 && p.acc[i + 1] < d) i++;
  const [ax, az] = p.pts[i];
  const [bx, bz] = p.pts[(i + 1) % p.pts.length];
  const seg = p.acc[i + 1] - p.acc[i] || 1;
  const k = (d - p.acc[i]) / seg;
  out.x = ax + (bx - ax) * k;
  out.z = az + (bz - az) * k;
  out.yaw = Math.atan2(-(bz - az), bx - ax);
  return out;
}

/** Тэгш өнцөгт давталт; `back` бол эсрэг чиглэлд */
function rect(x0: number, x1: number, z0: number, z1: number, back = false): Pt[] {
  const pts: Pt[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  return back ? pts.reverse() : pts;
}

/** Булан нь бөөрөнхий тэгш өнцөгт (машин эргэлтээр эргэнэ) */
function roundRect(x0: number, x1: number, z0: number, z1: number, r: number, back = false): Pt[] {
  const pts: Pt[] = [];
  const corners: [number, number, number][] = [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 0.5], [x0 + r, z0 + r, 1], [x1 - r, z0 + r, 1.5]];
  for (const [cx, cz, a0] of corners) {
    for (let k = 0; k <= 4; k++) {
      const a = (a0 + k / 8) * Math.PI;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  }
  return back ? pts.reverse() : pts;
}

// Замууд (cityEngine.buildGround): z=3.4 (өргөн 2.6), z=-7.6 (2.4), x=9.6 (2.6), x=-10.4 (2.6).
// Машин зөвхөн дунд талбайг тойрсон дөрвөлжин замаар явна: дотор эгнээ нэг чиглэлд, гадна эгнээ эсрэг.
export const CAR_LOOPS: { path: Path; count: number; speed: number }[] = [
  { path: makePath(roundRect(-9.8, 9.0, -7.05, 2.8, 1.0)), count: 6, speed: 3.0 },
  { path: makePath(roundRect(-11.0, 10.2, -8.15, 4.0, 2.2, true)), count: 6, speed: 3.4 },
];

// Явган зам (1 нэгж өргөн): замын захаас 0.3 ба 0.7-д хоёр эгнээ. Явган хүний давталт бүр
// нэг явган замын хоёр эгнээгээр эсвэл нэг блокийг тойрон явна; машины замыг зөвхөн
// машингүй салаа дээр (гарам) хөндлөн гарна.
export const PAVEMENTS: Rect[] = [
  // Оффисын блокийг тойрсон
  [-9.1, 8.3, -6.4, -5.4], [-9.1, 8.3, 1.1, 2.1], [-9.1, -8.1, -5.4, 1.1], [7.3, 8.3, -5.4, 1.1],
  // z=-7.6 замын хойд тал
  [-20.5, -11.7, -9.8, -8.8], [-9.1, 8.3, -9.8, -8.8], [10.9, 20, -9.8, -8.8],
  // x=-10.4 замын баруун тал
  [-12.7, -11.7, -6.4, 2.1], [-12.7, -11.7, 4.7, 12.8],
  // z=3.4 замын урд тал (талбай, ордны өмнө)
  [-9.1, 8.3, 4.7, 5.7],
];

/** Явган гарц: машин явдаггүй салаан дээр. [x0, x1, z0, z1, туузны чиглэл: true = x дагуу] */
export const CROSSWALKS: [number, number, number, number, boolean][] = [
  [-11.7, -9.1, -9.8, -8.8, true],
  [8.3, 10.9, -9.8, -8.8, true],
  [-12.7, -11.7, 2.1, 4.7, false],
];

export type Walk = { path: Path; count: number; speed: number; scale: number; stride: number };

const ADULT = { scale: 0.85, stride: 0.26 };
const KID = { scale: 0.55, stride: 0.17 };

export const WALKS: Walk[] = [
  // Оффисын блок: гадна эгнээ нэг тийш, дотор эгнээ нөгөө тийш
  { path: makePath(rect(-8.8, 8.0, -6.1, 1.8)), count: 5, speed: 0.8, ...ADULT },
  { path: makePath(rect(-8.4, 7.6, -5.7, 1.4, true)), count: 4, speed: 0.7, ...ADULT },
  // z=-7.6-ийн хойд явган зам: зүүн → баруун, буцахдаа нөгөө эгнээгээр
  { path: makePath(rect(-19.9, 19.4, -9.5, -9.1)), count: 7, speed: 0.85, ...ADULT },
  // x=-10.4-ийн баруун явган зам
  { path: makePath(rect(-12.4, -12.0, -5.9, 12.3)), count: 4, speed: 0.75, ...ADULT },
  // Талбайн өмнөх явган зам
  { path: makePath(rect(-8.6, 7.8, 5.12, 5.5)), count: 4, speed: 0.7, ...ADULT },
  // Сургуулийн хашаанд хүүхдүүд цасан хүнийг тойрно
  { path: makePath(rect(11.8, 15.8, 9.8, 11.5, true)), count: 5, speed: 0.55, ...KID },
];
