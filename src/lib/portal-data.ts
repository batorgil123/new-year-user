// Digital Galaxy оролцогчийн портал —
// backend API payload төрлүүд, дэлгэцийн деривативууд (бүх өгөгдөл DB-ээс)
// (харагдах загварын утгууд нь design/Digital Galaxy.dc.html-ийн дагуу)

export const fmt = (n: number) => n.toLocaleString("en-US");

/* ===== Backend API payload төрлүүд ===== */

export type DrinkId = "cocktail" | "aperol" | "tequila";
export type DrinkFlags = Record<DrinkId, boolean>;

export type ApiUser = {
  id: string;
  name: string;
  /** Нэвтрэх имэйл */
  email: string;
  company: string;
  initials: string;
  color: string;
  teamId: number;
  tentNo: number;
  busNo: number;
  tableNo: number;
  captain: boolean;
  /** Уух зүйлсийн эрх — ашигласан бол true */
  drinks: DrinkFlags;
  /** Автобусандаа ирснээ тэмдэглэсэн эсэх */
  busArrived: boolean;
};

export type ApiTeamSummary = {
  id: number;
  name: string;
  initials: string;
  color: string;
  gc: number;
  change: number;
  rank: number;
  memberCount: number;
  captainName: string;
  gapToLeader: number;
};

export type TentMate = {
  name: string;
  company: string;
  initials: string;
  color: string;
};

export type MePayload = {
  user: ApiUser;
  team: ApiTeamSummary;
  members: ApiUser[];
  tent: { no: number; zone: string; desc: string; mates: TentMate[] };
  bus: { no: number; departTime: string; route: string; gatherPoint: string };
  table: { no: number; location: string; seats: number; mates: TentMate[] };
};

export type ApiRankTeam = {
  id: number;
  name: string;
  initials: string;
  color: string;
  gc: number;
  change: number;
};

/** Имэйлээр нэвтэрсэн session — localStorage-д 7 хоног хадгална */
export type PortalSession = {
  token: string;
  /** Токен дуусах хугацаа (Unix ms) */
  expiresAt: number;
  user: { id: string; name: string; email: string; teamId: number };
};

export type UserLoginResult = PortalSession;

/* ===== Leaderboard деривативууд ===== */

export type Team = ApiRankTeam & {
  you: boolean;
  rank: number;
  gcStr: string;
  changeStr: string;
  changeColor: string;
  rowBg: string;
  rowBorder: string;
};

const pedH: Record<number, string> = { 1: "104px", 2: "76px", 3: "58px" };

export function buildTeams(
  rankTeams: ApiRankTeam[],
  myTeamId: number,
  myTeamName: string,
) {
  const sorted = [...rankTeams].sort((a, b) => b.gc - a.gc);
  const teams: Team[] = sorted.map((t, i) => {
    const you = t.id === myTeamId;
    const dir = t.change > 0 ? "up" : t.change < 0 ? "down" : "flat";
    return {
      ...t,
      name: you ? myTeamName : t.name,
      you,
      rank: i + 1,
      gcStr: fmt(t.gc),
      changeStr:
        t.change === 0 ? "—" : t.change > 0 ? "+" + t.change : "" + t.change,
      changeColor:
        dir === "up" ? "#34d399" : dir === "down" ? "#fb7185" : "#64748b",
      rowBg: you ? "rgba(58,26,102,.6)" : "rgba(10,8,28,.62)",
      rowBorder: you ? "rgba(168,85,247,.45)" : "rgba(255,255,255,.07)",
    };
  });
  // Тавцан: 2-1-3-р байр. Багууд 3-аас цөөн (эсвэл хоосон) бол байхгүйг алгасна
  const podium = [teams[1], teams[0], teams[2]]
    .filter((t): t is Team => Boolean(t))
    .map((t) => ({ ...t, pedH: pedH[t.rank] }));
  const rest = teams.slice(3);
  return { teams, podium, rest };
}

/* ===== Хөтөлбөр (backend /api/program — статусыг админ солино) ===== */

export type ProgramStatus = "upcoming" | "live" | "ended";

export type ApiProgramItem = {
  id: number;
  time: string;
  duration: string;
  title: string;
  desc?: string;
  status: ProgramStatus;
};

export type ProgramPayload = {
  days: { day: number; label: string; date: string; items: ApiProgramItem[] }[];
};

/** Дэлгэцэд зурахад бэлдсэн мөр */
export type ProgramItem = {
  id: number;
  time: string;
  title: string;
  live?: boolean;
  dotBg: string;
  dotBorder: string;
  dotGlow: string;
  timeColor: string;
  titleColor: string;
};

const statusStyle: Record<
  ProgramStatus,
  Pick<
    ProgramItem,
    "dotBg" | "dotBorder" | "dotGlow" | "timeColor" | "titleColor"
  >
> = {
  upcoming: {
    dotBg: "transparent",
    dotBorder: "#5f648f",
    dotGlow: "none",
    timeColor: "#c7d2fe",
    titleColor: "#f1f1fa",
  },
  live: {
    dotBg: "#34d399",
    dotBorder: "rgba(52,211,153,.55)",
    dotGlow: "0 0 14px rgba(52,211,153,.85)",
    timeColor: "#34d399",
    titleColor: "#fff",
  },
  ended: {
    dotBg: "#5f648f",
    dotBorder: "#5f648f",
    dotGlow: "none",
    timeColor: "#6b7099",
    titleColor: "#8b91c9",
  },
};

/** API payload → дэлгэцийн мөрүүд (app дээр эхлэх цаг, тайлбаргүй) */
export function buildProgramDays(payload: ProgramPayload) {
  return payload.days.map((d) => ({
    label: d.label,
    date: d.date,
    items: d.items.map(
      (it): ProgramItem => ({
        id: it.id,
        time: it.time.split("-")[0],
        title: it.title,
        live: it.status === "live",
        ...statusStyle[it.status],
      }),
    ),
  }));
}

/* ===== Кэмпийн газрын зураг ===== */

export type CampTent = {
  left: string;
  top: string;
  num: number;
  mine: boolean;
  size: string;
  bg: string;
  border: string;
  glow: string;
  color: string;
  fs: string;
  z: number;
};

const tentPositions = [
  { left: "13%", top: "31%", num: 1 },
  { left: "24%", top: "27%", num: 2 },
  { left: "18%", top: "42%", num: 3 },
  { left: "47%", top: "45%", num: 4 },
  { left: "59%", top: "41%", num: 5 },
  { left: "52%", top: "56%", num: 6 },
  { left: "64%", top: "53%", num: 7 },
  { left: "79%", top: "40%", num: 8 },
  { left: "86%", top: "49%", num: 9 },
  { left: "80%", top: "60%", num: 10 },
  { left: "31%", top: "55%", num: 11 },
  { left: "38%", top: "31%", num: 12 },
  { left: "70%", top: "65%", num: 13 },
  { left: "90%", top: "31%", num: 14 },
  { left: "9%", top: "55%", num: 15 },
];

export function buildCampTents(mineNo: number): CampTent[] {
  return tentPositions.map((t) => {
    const mine = t.num === mineNo;
    return {
      ...t,
      mine,
      size: mine ? "38px" : "26px",
      bg: mine
        ? "radial-gradient(circle at 36% 30%, #fef3c7, #f59e0b 70%)"
        : "rgba(45,212,191,.18)",
      border: mine ? "#fcd34d" : "rgba(45,212,191,.5)",
      glow: mine ? "0 0 22px rgba(252,211,77,.8)" : "none",
      color: mine ? "#5b3d00" : "#7de9d4",
      fs: mine ? "13px" : "10px",
      z: mine ? 20 : 10,
    };
  });
}

export const campMarks = [
  { emoji: "🎤", label: "Тайз", left: "42%", top: "7%" },
  { emoji: "🚌", label: "Зогсоол", left: "78%", top: "9%" },
  { emoji: "🍽️", label: "Хоолны асар", left: "7%", top: "11%" },
  { emoji: "🔥", label: "Галын талбай", left: "38%", top: "73%" },
];

export type DrinkDef = {
  id: DrinkId;
  name: string;
  desc: string;
  abv: string;
  color: string;
  emoji: string;
  img?: string;
};

export const drinkDefs: DrinkDef[] = [
  {
    id: "cocktail",
    name: "Gin & Tonic",
    desc: "Жин · тоник · лайм",
    abv: "Cocktail",
    color: "#2dd4bf",
    emoji: "🍸",
  },
  {
    id: "aperol",
    name: "Aperol Spritz",
    desc: "Aperol · prosecco · сод",
    abv: "Cocktail",
    color: "#fb923c",
    emoji: "🥂",
  },
  {
    id: "tequila",
    name: "Tequilla Sunrise",
    desc: "Текила · жүрж · гранатин",
    abv: "Cocktail",
    color: "#fb923c",
    emoji: "🍹",
    img: "/Tequilla-sunrise.png",
  },
];
