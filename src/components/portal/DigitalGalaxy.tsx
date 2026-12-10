"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { css } from "@/lib/css";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import PortalNav, { type NavKey } from "@/components/portal/PortalNav";
import TeamIcon from "@/components/portal/TeamIcon";
import {
  buildProgramDays,
  buildTeams,
  drinkDefs,
  fmt,
  type ApiRankTeam,
  type DrinkDef,
  type DrinkId,
  type MePayload,
  type PortalSession,
  type ProgramPayload,
  type UserLoginResult,
} from "@/lib/portal-data";

// Кэшийн хүчинтэй хугацаа — таб солиход үүнээс хуучирсан бол л дахин татна
const CACHE_MS = 5 * 60_000;

// Имэйлээр нэвтэрсэн session — localStorage-д 7 хоног хадгална
const SESSION_KEY = "galaxyUserSession";
// Сүүлд байсан дэлгэц — refresh хийхэд тухайн таб дээрээ үлдэнэ
const SCREEN_KEY = "galaxyUserScreen";

type Screen =
  | "login"
  | "home"
  | "program"
  | "leaderboard"
  | "logistics"
  | "drinks";

export default function DigitalGalaxy({
  me: initialMe,
  rankTeams: initialRankTeams,
  program: initialProgram,
}: {
  me: MePayload | null;
  rankTeams: ApiRankTeam[];
  program: ProgramPayload;
}) {
  const [screen, setScreen] = useState<Screen>("login");
  const [me, setMe] = useState<MePayload | null>(initialMe);
  const [rankTeams, setRankTeams] = useState(initialRankTeams);
  const [programData, setProgramData] = useState(initialProgram);
  const [teamName, setTeamName] = useState(initialMe?.team.name ?? "");
  const [editingName, setEditingName] = useState(false);
  const [drinkUsed, setDrinkUsed] = useState<Record<DrinkId, boolean>>(
    initialMe?.user.drinks ?? {
      cocktail: false,
      aperol: false,
      tequila: false,
    },
  );
  const [drinkOpen, setDrinkOpen] = useState<DrinkId | null>(null);
  const [busArrived, setBusArrived] = useState(
    initialMe?.user.busArrived ?? false,
  );
  const [session, setSession] = useState<PortalSession | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  // Хадгалсан session шалгаж дуустал login биш loading дэлгэц харуулна
  const [booting, setBooting] = useState(true);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const editingRef = useRef(false);
  // Сүүлд өгөгдөл татсан цаг — сервер render дээр амжилттай татсан бол шинэ гэж үзнэ
  const lastFetchRef = useRef(0);
  const serverFetched =
    initialRankTeams.length > 0 || initialProgram.days.length > 0;
  // Render-ээс гадна цаг авна (render цэвэр байх ёстой); доорх татах effect-ээс өмнө ажиллана
  useEffect(() => {
    if (serverFetched) lastFetchRef.current = Date.now();
  }, [serverFetched]);

  useEffect(() => {
    editingRef.current = editingName;
    if (editingName && nameRef.current) {
      nameRef.current.focus();
      nameRef.current.select();
    }
  }, [editingName]);

  // /me payload-ыг бүх холбогдох state руу тараана
  const applyMe = (nextMe: MePayload) => {
    setMe(nextMe);
    setDrinkUsed(nextMe.user.drinks);
    setBusArrived(nextMe.user.busArrived);
    // Нэр засаж байх үед нь дарж бичихгүй
    if (!editingRef.current) setTeamName(nextMe.team.name);
  };

  // Автобусандаа ирсэн төлөвийг toggle хийнэ (санамсаргүй дарвал буцааж болно)
  const toggleBusArrived = () => {
    const next = !busArrived;
    setBusArrived(next);
    apiPost("/me/bus/arrived", { arrived: next }, session?.token).catch(
      () => {},
    );
  };

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SCREEN_KEY);
    setSession(null);
    setScreen("login");
  };

  // Дэлгэц солигдох бүрт хадгална — refresh хийхэд тухайн таб дээрээ үлдэнэ
  useEffect(() => {
    if (booting) return;
    if (session && screen !== "login") {
      localStorage.setItem(SCREEN_KEY, screen);
    }
  }, [screen, booting, session]);

  // Хадгалсан session-ийг сэргээнэ — 7 хоногийн дотор дахин нэвтрэхгүй
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) {
          setBooting(false);
          return;
        }
        const saved = JSON.parse(raw) as PortalSession;
        if (!saved.token || saved.expiresAt <= Date.now()) {
          localStorage.removeItem(SESSION_KEY);
          setBooting(false);
          return;
        }
        setSession(saved);
        // Хувийн мэдээллийг DB-ээс татна — амжилттай болбол home руу
        apiGet<MePayload>("/me", saved.token)
          .then((nextMe) => {
            applyMe(nextMe);
            // Сүүлд байсан таб руу буцаана (байхгүй бол home)
            const savedScreen = localStorage.getItem(
              SCREEN_KEY,
            ) as Screen | null;
            setScreen(
              savedScreen && savedScreen !== "login" ? savedScreen : "home",
            );
          })
          .catch(() => {
            // Токен хүчингүй / сервер холбогдсонгүй — дахин нэвтрүүлнэ
            localStorage.removeItem(SESSION_KEY);
            setSession(null);
          })
          .finally(() => setBooting(false));
      } catch {
        localStorage.removeItem(SESSION_KEY);
        setBooting(false);
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Таб солиход л өгөгдөл шинэчилнэ — кэш 5 минут хүчинтэй тул
  // хуучраагүй бол дахин татахгүй (refresh үед сервер render шинээр татдаг)
  useEffect(() => {
    if (booting || screen === "login") return;
    if (Date.now() - lastFetchRef.current < CACHE_MS) return;
    lastFetchRef.current = Date.now();
    let alive = true;
    (async () => {
      try {
        const [ranking, prog] = await Promise.all([
          apiGet<{ teams: ApiRankTeam[] }>("/ranking"),
          apiGet<ProgramPayload>("/program"),
        ]);
        if (!alive) return;
        setRankTeams(ranking.teams);
        setProgramData(prog);
      } catch {
        // backend түр унтарсан — сүүлийн өгөгдлөө үлдээж, дараагийн таб солиход дахин оролдоно
        if (alive) lastFetchRef.current = 0;
        return;
      }
      if (!session) return;
      try {
        const nextMe = await apiGet<MePayload>("/me", session.token);
        if (alive) applyMe(nextMe);
      } catch (e) {
        // Токен хүчингүй болсон бол login руу буцаана
        if (alive && e instanceof ApiError && e.status === 401) logout();
      }
    })();
    return () => {
      alive = false;
    };
  }, [screen, booting, session]);

  // Имэйлээр нэвтэрнэ — нэг нэвтрэлт 7 хоног хүчинтэй
  const doLogin = async (email: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const r = await apiPost<UserLoginResult>("/auth/user/login", { email });
      // Хувийн мэдээллийг DB-ээс татаж авч байж л нэвтэрсэнд тооцно
      applyMe(await apiGet<MePayload>("/me", r.token));
      localStorage.setItem(SESSION_KEY, JSON.stringify(r));
      setSession(r);
      setScreen("home");
    } catch (e) {
      setAuthError(
        e instanceof ApiError && e.status === 401
          ? "Ийм имэйлтэй оролцогч олдсонгүй"
          : "Сервертэй холбогдож чадсангүй",
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const go = (s: Screen) => setScreen(s);
  const stopEditName = () => {
    const v = teamName.trim() || me?.team.name || "";
    setTeamName(v);
    setEditingName(false);
    // Нэрийг backend-д хадгална (ranking дэлгэц, бусад оролцогчид харагдана)
    apiPost("/teams/rename", { name: v }, session?.token).catch(() => {});
  };

  const { podium, rest } = buildTeams(rankTeams, me?.team.id ?? -1, teamName);
  const openDrink = drinkOpen
    ? drinkDefs.find((d) => d.id === drinkOpen)
    : null;

  const navActive: NavKey =
    screen === "leaderboard"
      ? "lead"
      : screen === "program"
        ? "program"
        : "home";

  const navigate = (key: NavKey) => {
    if (key === "lead") go("leaderboard");
    else go(key as Screen);
  };

  return (
    <main
      style={css(
        "position:relative; width:100%; max-width:520px; margin:0 auto; height:100dvh; overflow:hidden; background:#06040f; font-family:var(--font-inter),sans-serif;",
      )}
    >
      {/* Дэвсгэр зураг — маш бага blur, ирмэгийн гажилтаас сэргийлж жаахан томруулна */}
      <div
        style={css(
          "position:absolute; inset:0; background:url(/appbg.jpg) center/cover no-repeat; filter:blur(2.5px); transform:scale(1.04);",
        )}
      />
      {/* Контент тод уншигдахын тулд зөөлөн харанхуй давхарга */}
      <div
        style={css(
          "position:absolute; inset:0; background:linear-gradient(180deg, rgba(10,8,32,.62) 0%, rgba(6,4,15,.78) 100%);",
        )}
      />
      {booting && <BootScreen />}
      {!booting && screen === "login" && (
        <LoginScreen
          onLogin={doLogin}
          loading={authLoading}
          error={authError}
        />
      )}
      {!booting && screen === "home" && me && (
        <HomeScreen
          me={me}
          teamName={teamName}
          editingName={editingName}
          nameRef={nameRef}
          onStartEdit={() => setEditingName(true)}
          onNameInput={(v) => setTeamName(v)}
          onStopEdit={stopEditName}
          onNavLogistics={() => go("logistics")}
          onNavDrinks={() => go("drinks")}
          onLogout={logout}
        />
      )}
      {screen === "program" && (
        <ProgramScreen days={buildProgramDays(programData)} />
      )}
      {screen === "leaderboard" && (
        <LeaderboardScreen podium={podium} rest={rest} />
      )}
      {screen === "logistics" && me && (
        <LogisticsScreen
          tent={me.tent}
          bus={me.bus}
          table={me.table}
          busArrived={busArrived}
          onBusArrived={toggleBusArrived}
        />
      )}
      {screen === "drinks" && (
        <DrinksScreen drinkUsed={drinkUsed} onOpen={(id) => setDrinkOpen(id)} />
      )}

      {openDrink && (
        <DrinkModal
          drink={openDrink}
          token={session?.token}
          onClose={() => setDrinkOpen(null)}
        />
      )}

      {!booting && screen !== "login" && (
        <PortalNav active={navActive} onNavigate={navigate} />
      )}
    </main>
  );
}

/* ===== BOOT (session шалгаж байх үеийн ачааллах дэлгэц) ===== */
function BootScreen() {
  return (
    <div
      style={css(
        "position:absolute; inset:0; z-index:40; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px;",
      )}
    >
      <div
        style={css(
          "width:52px; height:52px; border-radius:50%; border:3px solid rgba(103,232,249,.22); border-top-color:#67e8f9; animation:dgSpin .8s linear infinite;",
        )}
      />
      <div
        style={css(
          "font-family:var(--font-grotesk),sans-serif; font-weight:600; font-size:13px; letter-spacing:.14em; text-transform:uppercase; color:#c7d2fe;",
        )}
      >
        Digital Galaxy
      </div>
    </div>
  );
}

/* ===== LOGIN ===== */
function LoginScreen({
  onLogin,
  loading,
  error,
}: {
  onLogin: (email: string) => void;
  loading: boolean;
  error: string | null;
}) {
  const [email, setEmail] = useState("");
  const submit = () => {
    if (!loading && email.trim()) onLogin(email);
  };
  return (
    <div
      className="dgscroll"
      style={css(
        "position:absolute; inset:0; overflow-y:auto; padding:64px 28px 40px; color:#f1f1fa; display:flex; flex-direction:column; min-height:100%;",
      )}
    >
      <div
        style={css(
          "flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;",
        )}
      >
        <img
          src="/logomcs.png"
          alt="TechPack"
          style={css("height:100px;margin-bottom:78px;")}
        />

        {/* <div
          style={css(
            "position:relative; width:128px; height:128px; margin-bottom:28px; animation:dgFloat 5s ease-in-out infinite;",
          )}
        >
          <div
            style={css(
              "position:absolute; inset:24px; border-radius:50%; background:radial-gradient(circle at 34% 30%, #c4b5fd, #7c3aed 46%, #2e1065 100%); box-shadow:0 0 50px rgba(124,58,237,.7), inset -8px -8px 18px rgba(0,0,0,.45);",
            )}
          />
          <div
            style={css(
              "position:absolute; inset:0; border-radius:50%; border:2px solid rgba(103,232,249,.65); transform:rotate(-22deg) scaleY(.34); box-shadow:0 0 16px rgba(103,232,249,.4);",
            )}
          />
          <div
            style={css(
              "position:absolute; inset:8px; border-radius:50%; border:1px solid rgba(252,211,77,.5); transform:rotate(20deg) scaleY(.28);",
            )}
          />
        </div> */}

        <div
          style={css(
            "width:100%; display:flex; flex-direction:column; gap:14px; text-align:left;",
          )}
        >
          <label style={css("display:block;")}>
            <span
              style={css(
                "display:block; font-size:11px; font-weight:600; letter-spacing:.1em; text-transform:uppercase; color:#7e84b8; margin-bottom:7px;",
              )}
            >
              Имэйл хаяг
            </span>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="example@techpack.mn"
              style={css(
                "width:100%; padding:15px 16px; border-radius:14px; border:1px solid rgba(255,255,255,.12); background:rgba(10,8,28,.62); color:#fff; font-size:15px; font-family:inherit; letter-spacing:.02em; outline:none;",
              )}
            />
          </label>
          {error ? (
            <p
              style={css(
                "margin:2px 2px 0; font-size:12px; color:#fb7185; line-height:1.4;",
              )}
            >
              {error}
            </p>
          ) : (
            <p
              style={css(
                "margin:2px 2px 0; font-size:12px; color:#6b7099; line-height:1.4;",
              )}
            >
              Бүртгэлтэй ажлын имэйлээ оруулан галактикт нэгдээрэй.
            </p>
          )}
        </div>

        <button
          onClick={submit}
          disabled={loading || !email.trim()}
          style={css(
            `margin-top:24px; width:100%; padding:17px; border:none; border-radius:14px; cursor:${loading ? "wait" : "pointer"}; font-family:var(--font-grotesk),sans-serif; font-weight:600; font-size:16px; color:#0a0820; background:linear-gradient(90deg,#67e8f9,#a855f7); box-shadow:0 14px 34px -10px rgba(124,58,237,.8); opacity:${loading || !email.trim() ? ".6" : "1"};`,
          )}
        >
          {loading ? "Нэвтэрч байна…" : "Нэвтрэх →"}
        </button>

        <div
          style={css(
            "margin-top:58px; display:flex; flex-direction:column; align-items:center; gap:8px;",
          )}
        >
          <span
            style={css(
              "font-size:10px; letter-spacing:.24em; text-transform:uppercase; color:#5f648f;",
            )}
          >
            Powered by
          </span>
          <img
            src="/tplogo.png"
            alt="TechPack"
            style={css("height:28px; width:auto; opacity:.9;")}
          />
        </div>
      </div>
    </div>
  );
}

/* ===== HOME ===== */
function HomeScreen({
  me,
  teamName,
  editingName,
  nameRef,
  onStartEdit,
  onNameInput,
  onStopEdit,
  onNavLogistics,
  onNavDrinks,
  onLogout,
}: {
  me: MePayload;
  teamName: string;
  editingName: boolean;
  nameRef: React.RefObject<HTMLInputElement | null>;
  onStartEdit: () => void;
  onNameInput: (v: string) => void;
  onStopEdit: () => void;
  onNavLogistics: () => void;
  onNavDrinks: () => void;
  onLogout: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Зөвхөн "Багийн хуваарилалт" жагсаалт scroll хийгдэнэ — дээрх хэсгүүд тогтмол
  return (
    <div
      style={css(
        "position:absolute; inset:0; display:flex; flex-direction:column; padding:56px 20px 0; color:#f1f1fa;",
      )}
    >
      <div
        style={css(
          "flex-shrink:0; display:flex; align-items:center; justify-content:space-between; margin-bottom:20px;",
        )}
      >
        <div>
          <div style={css("font-size:12px; color:#8b91c9;")}>
            Сайн байна уу,
          </div>
          <div
            style={css(
              "font-family:var(--font-grotesk),sans-serif; font-weight:700; font-size:19px;",
            )}
          >
            {me.user.name}
          </div>
        </div>
        <div style={css("position:relative;")}>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            style={css(
              "width:42px;height:42px;border-radius:50%;border:none;cursor:pointer;background:linear-gradient(135deg,#a855f7,#22d3ee);display:flex;align-items:center;justify-content:center;font-family:var(--font-grotesk);font-weight:700;font-size:15px;color:#0a0820;",
            )}
          >
            {me.user.initials}
          </button>
          {menuOpen && (
            <>
              <div
                onClick={() => setMenuOpen(false)}
                style={css("position:fixed; inset:0; z-index:40;")}
              />
              <div
                style={css(
                  "position:absolute; right:0; top:50px; z-index:41; min-width:150px; border-radius:14px; overflow:hidden; background:#141232; border:1px solid rgba(255,255,255,.14); box-shadow:0 20px 44px -16px rgba(0,0,0,.75); animation:dgPop .18s ease both;",
                )}
              >
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmOpen(true);
                  }}
                  style={css(
                    "width:100%; display:flex; align-items:center; gap:8px; padding:13px 16px; border:none; background:transparent; cursor:pointer; color:#fca5a5; font-size:14px; font-weight:600; font-family:inherit; text-align:left;",
                  )}
                >
                  ⏻ Гарах
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Гарах баталгаажуулах цонх */}
      {confirmOpen && (
        <div
          onClick={() => setConfirmOpen(false)}
          style={css(
            "position:fixed; inset:0; z-index:60; background:rgba(4,3,14,.72); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:26px;",
          )}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={css(
              "width:100%; max-width:340px; border-radius:22px; background:linear-gradient(180deg,#141232,#0c0a22); border:1px solid rgba(255,255,255,.12); padding:24px; text-align:center; box-shadow:0 30px 70px -20px rgba(0,0,0,.7); animation:dgPop .3s cubic-bezier(.2,1.2,.4,1) both;",
            )}
          >
            <div style={css("font-size:34px; margin-bottom:8px;")}>⏻</div>
            <div
              style={css(
                "font-family:var(--font-grotesk),sans-serif; font-weight:700; font-size:18px; color:#fff;",
              )}
            >
              Гарах уу?
            </div>
            <div
              style={css(
                "font-size:13px; color:#8b91c9; margin-top:6px; line-height:1.4;",
              )}
            >
              Дахин нэвтрэхийн тулд имэйлээ оруулах шаардлагатай.
            </div>
            <div style={css("display:flex; gap:10px; margin-top:22px;")}>
              <button
                onClick={() => setConfirmOpen(false)}
                style={css(
                  "flex:1; padding:14px; border-radius:14px; cursor:pointer; border:1px solid rgba(255,255,255,.16); background:transparent; color:#c7d2fe; font-size:14px; font-weight:600; font-family:inherit;",
                )}
              >
                Болих
              </button>
              <button
                onClick={onLogout}
                style={css(
                  "flex:1; padding:14px; border:none; border-radius:14px; cursor:pointer; font-family:var(--font-grotesk),sans-serif; font-weight:700; font-size:14px; color:#fff; background:linear-gradient(90deg,#fb7185,#e11d48);",
                )}
              >
                Гарах
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HERO */}
      <div
        style={css(
          "flex-shrink:0; position:relative; border-radius:24px; padding:24px; overflow:hidden; background:linear-gradient(140deg, rgba(76,29,149,.75), rgba(8,60,80,.6)); border:1px solid rgba(255,255,255,.16); box-shadow:0 24px 50px -20px rgba(124,58,237,.6);",
        )}
      >
        <div
          style={css(
            "position:absolute; right:-30px; top:-30px; width:150px; height:150px; border-radius:50%; background:radial-gradient(circle at 38% 34%, #c4b5fd, #6d28d9 55%, transparent 72%); opacity:.6; animation:dgFloat 6s ease-in-out infinite;",
          )}
        />
        <div style={css("position:relative;")}>
          <div
            style={css(
              "display:flex; align-items:center; gap:8px; margin-bottom:4px;",
            )}
          >
            <TeamIcon id={me.team.id} num={me.team.initials} size={40} />
            {!editingName ? (
              // Багийн нэрийг зөвхөн ахлагч засна
              <div
                onClick={me.user.captain ? onStartEdit : undefined}
                style={css(
                  `display:flex; align-items:center; gap:6px;${me.user.captain ? " cursor:pointer;" : ""}`,
                )}
              >
                <span
                  style={css(
                    "font-family:var(--font-grotesk); font-weight:600; font-size:15px; color:#fff;",
                  )}
                >
                  {teamName}
                </span>
                {me.user.captain && (
                  <span style={css("font-size:12px; opacity:.75;")}>✏️</span>
                )}
              </div>
            ) : (
              <input
                ref={nameRef}
                value={teamName}
                onChange={(e) => onNameInput(e.target.value)}
                onBlur={onStopEdit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                maxLength={24}
                style={css(
                  "font-family:var(--font-grotesk); font-weight:600; font-size:15px; color:#0a0820; background:#fff; border:none; border-radius:8px; padding:4px 10px; width:150px; outline:2px solid #67e8f9;",
                )}
              />
            )}
          </div>
          <div
            style={css(
              "font-size:12px; font-weight:600; letter-spacing:.12em; text-transform:uppercase; color:#e9d5ff; margin-top:10px;",
            )}
          >
            Багийн оноо
          </div>
          {/* Оноо (зүүн) ба ранк (баруун) нэг мөрөнд */}
          <div
            style={css(
              "display:flex; align-items:flex-end; justify-content:space-between; gap:12px; margin:4px 0 2px;",
            )}
          >
            <div style={css("display:flex; align-items:flex-end; gap:8px;")}>
              <span
                style={css(
                  "font-family:var(--font-grotesk),sans-serif; font-weight:700; font-size:48px; line-height:1; letter-spacing:-0.02em; color:#fff; text-shadow:0 2px 20px rgba(255,255,255,.25);",
                )}
              >
                {fmt(me.team.gc)}
              </span>
              <span
                style={css(
                  "font-family:var(--font-grotesk); font-weight:600; font-size:18px; color:#fcd34d; margin-bottom:6px;",
                )}
              >
                Point
              </span>
            </div>
            <div style={css("text-align:right;")}>
              <div
                style={css(
                  "font-size:11px; letter-spacing:.1em; text-transform:uppercase; color:#c7d2fe;",
                )}
              >
                Ранк
              </div>
              <div
                style={css(
                  "font-family:var(--font-grotesk); font-weight:700; font-size:34px; line-height:1; color:#67e8f9;",
                )}
              >
                #{me.team.rank}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* QUICK TILES */}
      <div
        style={css(
          "flex-shrink:0; display:grid; grid-template-columns:repeat(2,1fr); gap:10px; margin-top:16px;",
        )}
      >
        {[
          { emoji: "🧭", label: "Хуваарь", onClick: onNavLogistics },
          { emoji: "🍹", label: "Уух зүйлс", onClick: onNavDrinks },
        ].map((t) => (
          <button
            key={t.label}
            onClick={t.onClick}
            style={css(
              "padding:15px 10px; border-radius:16px; background:rgba(10,8,28,.62); border:1px solid rgba(255,255,255,.1); text-align:center; cursor:pointer; font-family:inherit;",
            )}
          >
            <div style={css("font-size:22px; margin-bottom:5px;")}>
              {t.emoji}
            </div>
            <div style={css("font-size:11px; color:#c7d2fe; font-weight:600;")}>
              {t.label}
            </div>
          </button>
        ))}
      </div>

      {/* багийн хуваарилалт */}
      <div
        style={css(
          "flex-shrink:0; display:flex; align-items:center; justify-content:space-between; margin:24px 0 4px;",
        )}
      >
        <h3
          style={css(
            "margin:0; font-family:var(--font-grotesk); font-weight:600; font-size:16px;",
          )}
        >
          Багийн хуваарилалт
        </h3>
        <span style={css("font-size:12px; color:#7e84b8;")}>
          {me.members.length} гишүүн
        </span>
      </div>
      <div style={css("flex-shrink:0; height:12px;")} />
      <div
        className="dgscroll"
        style={css(
          "flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding-bottom:calc(130px + env(safe-area-inset-bottom));",
        )}
      >
        {me.members.map((m) => (
          <div
            key={m.id}
            style={css(
              `display:flex; align-items:center; gap:12px; padding:11px 13px; border-radius:14px; background:${m.captain ? "rgba(64,50,14,.6)" : "rgba(10,8,28,.62)"}; border:1px solid ${m.captain ? "rgba(252,211,77,.35)" : "rgba(255,255,255,.08)"};`,
            )}
          >
            <div
              style={css(
                `width:36px;height:36px;border-radius:50%;background:${m.color};display:flex;align-items:center;justify-content:center;font-family:var(--font-grotesk);font-weight:700;font-size:12px;color:#0a0820;flex-shrink:0;`,
              )}
            >
              {m.initials}
            </div>
            <div style={css("flex:1; min-width:0;")}>
              <div
                style={css("font-weight:600; font-size:13px; color:#f1f1fa;")}
              >
                {m.name}
              </div>
              <div style={css("font-size:11px; color:#8b91c9;")}>
                {m.company}
              </div>
            </div>
            {m.captain && (
              <span
                style={css(
                  "font-size:9px; font-weight:700; letter-spacing:.08em; color:#fcd34d; padding:4px 8px; border-radius:999px; background:rgba(252,211,77,.12); border:1px solid rgba(252,211,77,.3);",
                )}
              >
                АХЛАГЧ
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ===== PROGRAM ===== */
function ProgramScreen({
  days,
}: {
  days: ReturnType<typeof buildProgramDays>;
}) {
  return (
    <div
      className="dgscroll"
      style={css(
        "position:absolute; inset:0; overflow-y:auto; padding:56px 20px calc(130px + env(safe-area-inset-bottom)); color:#f1f1fa;",
      )}
    >
      <div className="flex items-center gap-2 mb-4 justify-between">
        <img src="/logomcs.png" alt="logo" className="h-[70px]" />
        <p className="text-2xl font-family-nulshock">Agenda</p>
      </div>

      {days.map((day) => (
        <div key={day.label} style={css("margin-bottom:8px;")}>
          <div
            style={css(
              "display:flex; align-items:center; gap:10px; margin:14px 0 12px;",
            )}
          >
            <span
              style={css(
                "font-family:var(--font-grotesk); font-weight:700; font-size:14px; color:#fcd34d;",
              )}
            >
              {day.label}
            </span>
            <span
              style={css(
                "flex:1; height:1px; background:rgba(255,255,255,.1);",
              )}
            />
            <span style={css("font-size:11px; color:#8b91c9;")}>
              {day.date}
            </span>
          </div>
          <div style={css("display:flex; flex-direction:column;")}>
            {day.items.map((it) => (
              <div key={it.id} style={css("display:flex; gap:13px;")}>
                <div
                  style={css(
                    "display:flex; flex-direction:column; align-items:center; width:16px;",
                  )}
                >
                  <div
                    style={css(
                      `width:12px; height:12px; border-radius:50%; background:${it.dotBg}; border:2px solid ${it.dotBorder}; margin-top:4px; box-shadow:${it.dotGlow};`,
                    )}
                  />
                  <div
                    style={css(
                      "flex:1; width:2px; background:rgba(255,255,255,.1);",
                    )}
                  />
                </div>
                <div style={css("flex:1; padding-bottom:16px;")}>
                  <div
                    style={css("display:flex; align-items:center; gap:8px;")}
                  >
                    <span
                      style={css(
                        `font-family:var(--font-grotesk); font-weight:700; font-size:13px; color:${it.timeColor};`,
                      )}
                    >
                      {it.time}
                    </span>
                    {it.live && (
                      <span
                        style={css(
                          "font-size:9px; font-weight:700; letter-spacing:.06em; color:#0a0820; padding:2px 8px; border-radius:999px; background:#34d399;",
                        )}
                      >
                        ОДОО
                      </span>
                    )}
                  </div>
                  <div
                    style={css(
                      `font-weight:600; font-size:14px; color:${it.titleColor}; margin-top:3px;`,
                    )}
                  >
                    {it.title}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ===== LEADERBOARD ===== */
function LeaderboardScreen({
  podium,
  rest,
}: {
  podium: ReturnType<typeof buildTeams>["podium"];
  rest: ReturnType<typeof buildTeams>["rest"];
}) {
  // Эхний 3 багийн тавцан тогтмол — доорх багуудын жагсаалт л scroll хийгдэнэ
  return (
    <div
      style={css(
        "position:absolute; inset:0; display:flex; flex-direction:column; padding:56px 20px 0; color:#f1f1fa;",
      )}
    >
      <div style={css("text-align:center; margin-bottom:50px;")}>
        {/* <div
          style={css(
            "font-size:11px; font-weight:600; letter-spacing:.18em; text-transform:uppercase; color:#67e8f9;",
          )}
        >
          Багийн нэгдсэн оноо
        </div>
        <h2
          style={css(
            "margin:6px 0 0; font-family:var(--font-grotesk); font-weight:700; font-size:24px;",
          )}
        >
          Leaderboard
        </h2> */}
      </div>

      <div
        style={css(
          "flex-shrink:0; display:flex; align-items:flex-end; justify-content:center; gap:10px; margin:22px 0 8px; height:184px;",
        )}
      >
        {podium.map((p) => (
          <div
            key={p.rank}
            style={css(
              "flex:1; display:flex; flex-direction:column; align-items:center;",
            )}
          >
            <div style={css("animation:dgFloat 5s ease-in-out infinite;")}>
              <TeamIcon
                id={p.id}
                num={p.initials}
                size={80}
                glow={p.color}
                captionColor="#c7d2fe"
              />
            </div>
            <div
              style={css(
                "margin:6px 0 6px; font-size:11px; font-weight:600; text-align:center; line-height:1.15; max-width:74px;",
              )}
            >
              {p.name}
            </div>
            <div
              style={css(
                "font-family:var(--font-grotesk); font-weight:700; font-size:14px; color:#fcd34d;",
              )}
            >
              {p.gcStr}
            </div>
            <div
              style={css(
                `width:100%; margin-top:8px; border-radius:12px 12px 0 0; background:linear-gradient(180deg, rgba(76,29,149,.65), rgba(30,15,60,.5)); border:1px solid rgba(255,255,255,.12); border-bottom:none; display:flex; align-items:flex-start; justify-content:center; padding-top:10px; font-family:var(--font-grotesk); font-weight:700; font-size:26px; color:#fff; height:${p.pedH};`,
              )}
            >
              #{p.rank}
            </div>
          </div>
        ))}
      </div>

      <div
        className="dgscroll"
        style={css(
          "flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:8px; margin-top:14px; padding-bottom:calc(130px + env(safe-area-inset-bottom));",
        )}
      >
        {rest.map((t) => (
          <div
            key={t.rank}
            style={css(
              `display:flex; align-items:center; gap:12px; padding:11px 13px; border-radius:14px; background:${t.rowBg}; border:1px solid ${t.rowBorder};`,
            )}
          >
            <div
              style={css(
                "width:22px; text-align:center; font-family:var(--font-grotesk); font-weight:700; font-size:15px; color:#6b7099;",
              )}
            >
              {t.rank}
            </div>
            <TeamIcon
              id={t.id}
              num={t.initials}
              size={50}
              glow={t.color}
              captionColor="#6b7099"
            />
            <div style={css("flex:1; font-weight:600; font-size:13px;")}>
              {t.name}
            </div>
            <div
              style={css(
                `font-size:11px; font-weight:700; color:${t.changeColor}; min-width:24px; text-align:right;`,
              )}
            >
              {t.changeStr}
            </div>
            <div
              style={css(
                "font-family:var(--font-grotesk); font-weight:700; font-size:14px; color:#fcd34d; min-width:48px; text-align:right;",
              )}
            >
              {t.gcStr}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ===== LOGISTICS ===== */
function LogisticsScreen({
  tent,
  bus,
  table,
  busArrived,
  onBusArrived,
}: {
  tent: MePayload["tent"];
  bus: MePayload["bus"];
  table: MePayload["table"];
  busArrived: boolean;
  onBusArrived: () => void;
}) {
  return (
    <div
      className="dgscroll"
      style={css(
        "position:absolute; inset:0; overflow-y:auto; padding:56px 20px calc(130px + env(safe-area-inset-bottom)); color:#f1f1fa;",
      )}
    >
      <div style={css("text-align:center; margin-bottom:18px;")}>
        <h2
          style={css(
            "margin:6px 0 0; font-family:var(--font-grotesk); font-weight:700; font-size:24px;",
          )}
        >
          Хуваарилалт
        </h2>
      </div>

      {/* МАЙХАН */}
      <div
        style={css(
          "border-radius:22px; overflow:hidden; border:1px solid rgba(255,255,255,.1); background:rgba(10,8,28,.62); margin-bottom:16px;",
        )}
      >
        <div
          style={css(
            "display:flex; align-items:center; gap:14px; padding:18px; background:linear-gradient(135deg, rgba(10,72,64,.68), rgba(8,42,56,.55));",
          )}
        >
          <div style={css("font-size:34px;")}>🏕️</div>
          <div style={css("flex:1;")}>
            <div
              style={css(
                "font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:#a7f3d0;",
              )}
            >
              Майхны хуваарилалт
            </div>
            <div
              style={css(
                "font-family:var(--font-grotesk); font-weight:700; font-size:22px;",
              )}
            >
              {/* Газар дээрх бодит дугаарлалт 25-аас эхэлдэг тул +24 шилжүүлж харуулна */}
              Майхан №{tent.no > 0 ? tent.no + 24 : "—"}
            </div>
          </div>
        </div>
        <div style={css("padding:16px;")}>
          <div
            style={css("font-size:11px; color:#8b91c9; margin-bottom:10px;")}
          >
            Хамт байрлах гишүүд · {tent.mates.length} хүн
          </div>
          <div style={css("display:flex; flex-wrap:wrap; gap:7px;")}>
            {tent.mates.map((tm) => (
              <div
                key={tm.name}
                style={css(
                  "display:flex; align-items:center; gap:8px; padding:7px 13px 7px 7px; border-radius:14px; background:rgba(10,8,28,.62); border:1px solid rgba(255,255,255,.08);",
                )}
              >
                <div
                  style={css(
                    `width:26px;height:26px;border-radius:50%;background:${tm.color};display:flex;align-items:center;justify-content:center;font-family:var(--font-grotesk);font-weight:700;font-size:10px;color:#0a0820;flex-shrink:0;`,
                  )}
                >
                  {tm.initials}
                </div>
                <div
                  style={css(
                    "display:flex; flex-direction:column; line-height:1.15;",
                  )}
                >
                  <span
                    style={css(
                      "font-size:12px; font-weight:600; color:#e9e9f5;",
                    )}
                  >
                    {tm.name}
                  </span>
                  <span style={css("font-size:10px; color:#8b91c9;")}>
                    {tm.company}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* АВТОБУС */}
      <div
        style={css(
          "border-radius:22px; overflow:hidden; border:1px solid rgba(255,255,255,.1); background:rgba(10,8,28,.62);",
        )}
      >
        <div
          style={css(
            "display:flex; align-items:center; gap:14px; padding:18px; background:linear-gradient(135deg, rgba(112,55,12,.65), rgba(64,46,10,.5));",
          )}
        >
          <div style={css("font-size:34px;")}>🚌</div>
          <div style={css("flex:1;")}>
            <div
              style={css(
                "font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:#fed7aa;",
              )}
            >
              Автобусны хуваарилалт
            </div>
            <div
              style={css(
                "font-family:var(--font-grotesk); font-weight:700; font-size:22px;",
              )}
            >
              Автобус №{bus.no}
            </div>
          </div>
        </div>
        <div
          style={css(
            "padding:16px; display:flex; flex-direction:column; gap:12px;",
          )}
        >
          <div style={css("display:flex; gap:12px;")}>
            <div
              style={css(
                "flex:1; padding:12px 14px; border-radius:13px; background:rgba(10,8,28,.62); border:1px solid rgba(255,255,255,.08);",
              )}
            >
              <div
                style={css(
                  "font-size:10px; letter-spacing:.08em; text-transform:uppercase; color:#8b91c9;",
                )}
              >
                Хөдлөх цаг
              </div>
              <div
                style={css(
                  "font-family:var(--font-grotesk); font-weight:700; font-size:18px; color:#fff;",
                )}
              >
                {bus.departTime}
              </div>
            </div>
            <div
              style={css(
                "flex:1; padding:12px 14px; border-radius:13px; background:rgba(10,8,28,.62); border:1px solid rgba(255,255,255,.08);",
              )}
            >
              <div
                style={css(
                  "font-size:10px; letter-spacing:.08em; text-transform:uppercase; color:#8b91c9;",
                )}
              >
                Чиглэл
              </div>
              <div
                style={css(
                  "font-family:var(--font-grotesk); font-weight:700; font-size:15px; color:#fff;",
                )}
              >
                Тэрэлж
              </div>
            </div>
          </div>
          <div
            style={css(
              "display:flex; align-items:center; gap:12px; padding:12px 14px; border-radius:13px; background:rgba(10,8,28,.62); border:1px solid rgba(255,255,255,.08);",
            )}
          >
            <span style={css("font-size:18px;")}>📍</span>
            <div style={css("flex:1;")}>
              <div
                style={css(
                  "font-size:10px; letter-spacing:.08em; text-transform:uppercase; color:#8b91c9;",
                )}
              >
                Цуглах цэг
              </div>
              <div
                style={css("font-size:13px; font-weight:600; color:#f1f1fa;")}
              >
                Баянгол ресторан
              </div>
            </div>
          </div>
          {/* Автобусандаа ирснээ тэмдэглэх */}
          <button
            onClick={onBusArrived}
            style={css(
              busArrived
                ? "width:100%; padding:14px; border-radius:13px; cursor:pointer; border:1px solid rgba(52,211,153,.4); background:rgba(52,211,153,.14); color:#6ee7b7; font-family:var(--font-grotesk),sans-serif; font-weight:700; font-size:14px; display:flex; align-items:center; justify-content:center; gap:8px;"
                : "width:100%; padding:14px; border:none; border-radius:13px; cursor:pointer; background:linear-gradient(90deg,#fb923c,#f59e0b); color:#0a0820; font-family:var(--font-grotesk),sans-serif; font-weight:700; font-size:14px;",
            )}
          >
            {busArrived ? "✓ Автобусандаа суусан" : "🚌 Автобусандаа суух"}
          </button>
        </div>
      </div>

      {/* ХООЛНЫ ШИРЭЭ */}
      <div
        style={css(
          "margin-top:16px; border-radius:22px; overflow:hidden; border:1px solid rgba(255,255,255,.1); background:rgba(10,8,28,.62);",
        )}
      >
        <div
          style={css(
            "display:flex; align-items:center; gap:14px; padding:18px; background:linear-gradient(135deg, rgba(76,29,149,.68), rgba(10,48,62,.55));",
          )}
        >
          <div style={css("font-size:34px;")}>🍽️</div>
          <div style={css("flex:1;")}>
            <div
              style={css(
                "font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:#e9d5ff;",
              )}
            >
              Хоолны ширээний хуваарилалт
            </div>
            <div
              style={css(
                "font-family:var(--font-grotesk); font-weight:700; font-size:22px;",
              )}
            >
              Ширээ №{table.no}
            </div>
          </div>
        </div>
        <div style={css("padding:16px;")}>
          <div
            style={css(
              "display:flex; align-items:center; gap:12px; padding:12px 14px; border-radius:13px; background:rgba(10,8,28,.62); border:1px solid rgba(255,255,255,.08);",
            )}
          >
            <span style={css("font-size:18px;")}>📍</span>
            <div style={css("flex:1;")}>
              <div
                style={css(
                  "font-size:10px; letter-spacing:.08em; text-transform:uppercase; color:#8b91c9;",
                )}
              >
                Байршил
              </div>
              <div
                style={css("font-size:13px; font-weight:600; color:#f1f1fa;")}
              >
                {table.location}
              </div>
            </div>
          </div>
          {table.mates.length > 0 && (
            <>
              <div
                style={css(
                  "font-size:11px; color:#8b91c9; margin:14px 0 10px;",
                )}
              >
                Хамт суух хүмүүс · {table.mates.length} хүн
              </div>
              <div style={css("display:flex; flex-wrap:wrap; gap:7px;")}>
                {table.mates.map((tm) => (
                  <div
                    key={tm.name}
                    style={css(
                      "display:flex; align-items:center; gap:8px; padding:7px 13px 7px 7px; border-radius:14px; background:rgba(10,8,28,.62); border:1px solid rgba(255,255,255,.08);",
                    )}
                  >
                    <div
                      style={css(
                        `width:26px;height:26px;border-radius:50%;background:${tm.color};display:flex;align-items:center;justify-content:center;font-family:var(--font-grotesk);font-weight:700;font-size:10px;color:#0a0820;flex-shrink:0;`,
                      )}
                    >
                      {tm.initials}
                    </div>
                    <div
                      style={css(
                        "display:flex; flex-direction:column; line-height:1.15;",
                      )}
                    >
                      <span
                        style={css(
                          "font-size:12px; font-weight:600; color:#e9e9f5;",
                        )}
                      >
                        {tm.name}
                      </span>
                      <span style={css("font-size:10px; color:#8b91c9;")}>
                        {tm.company}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ===== DRINKS ===== */
function DrinksScreen({
  drinkUsed,
  onOpen,
}: {
  drinkUsed: Record<DrinkId, boolean>;
  onOpen: (id: DrinkId) => void;
}) {
  return (
    <div
      className="dgscroll"
      style={css(
        "position:absolute; inset:0; overflow-y:auto; padding:56px 20px calc(130px + env(safe-area-inset-bottom)); color:#f1f1fa;",
      )}
    >
      <div style={css("text-align:center; margin-bottom:6px;")}>
        <div
          style={css(
            "font-size:11px; font-weight:600; letter-spacing:.18em; text-transform:uppercase; color:#67e8f9;",
          )}
        >
          Bar · Cocktails
        </div>
        <h2
          style={css(
            "margin:6px 0 0; font-family:var(--font-grotesk); font-weight:700; font-size:24px;",
          )}
        >
          Уух зүйлс
        </h2>
      </div>
      <p
        style={css(
          "margin:10px 0 18px; font-size:12px; color:#8b91c9; text-align:center;",
        )}
      >
        Төрөл тус бүрээс <b style={css("color:#c7d2fe;")}>1 ширхэг</b> авах
        эрхтэй. Дарж QR-аа баар дээр уншуулна.
      </p>

      <div style={css("display:flex; flex-direction:column; gap:14px;")}>
        {drinkDefs.map((d) => {
          const used = drinkUsed[d.id];
          const statusColor = used ? "#6b7099" : "#34d399";
          return (
            <div
              key={d.id}
              onClick={used ? undefined : () => onOpen(d.id)}
              style={css(
                `display:flex; align-items:center; gap:14px; padding:16px; border-radius:20px; background:rgba(10,8,28,.62); border:1px solid rgba(255,255,255,.09); cursor:${used ? "default" : "pointer"}; opacity:${used ? ".5" : "1"};`,
              )}
            >
              <div
                style={css(
                  `width:56px; height:56px; border-radius:16px; background:radial-gradient(circle at 36% 30%, #fff6, ${d.color} 65%, rgba(0,0,0,.35)); box-shadow:0 0 18px ${used ? "transparent" : d.color}; display:flex; align-items:center; justify-content:center; font-size:26px; flex-shrink:0; overflow:hidden;`,
                )}
              >
                {d.img ? (
                  <img
                    src={d.img}
                    alt={d.name}
                    style={css("width:100%; height:100%; object-fit:cover;")}
                  />
                ) : (
                  d.emoji
                )}
              </div>
              <div style={css("flex:1; min-width:0;")}>
                <div
                  style={css(
                    "font-family:var(--font-grotesk); font-weight:700; font-size:16px; color:#fff;",
                  )}
                >
                  {d.name}
                </div>
                <div
                  style={css("font-size:12px; color:#8b91c9; margin-top:2px;")}
                >
                  {d.desc}
                </div>
                <div
                  style={css(
                    `display:inline-flex; align-items:center; gap:6px; margin-top:8px; padding:3px 10px; border-radius:999px; background:${used ? "rgba(255,255,255,.05)" : "rgba(52,211,153,.12)"}; border:1px solid ${used ? "rgba(255,255,255,.1)" : "rgba(52,211,153,.3)"};`,
                  )}
                >
                  <span
                    style={css(
                      `width:6px;height:6px;border-radius:50%;background:${statusColor};`,
                    )}
                  />
                  <span
                    style={css(
                      `font-size:11px; font-weight:600; color:${statusColor};`,
                    )}
                  >
                    {used ? "Ашигласан" : "Авах эрхтэй"}
                  </span>
                </div>
              </div>
              {used ? (
                <span style={css("font-size:22px;")}>✓</span>
              ) : (
                <div
                  style={css(
                    "display:flex; flex-direction:column; align-items:center; gap:3px; color:#67e8f9;",
                  )}
                >
                  <span style={css("font-size:20px;")}>🔳</span>
                  <span style={css("font-size:9px; font-weight:600;")}>QR</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ===== DRINK QR MODAL ===== */
function DrinkModal({
  drink,
  token,
  onClose,
}: {
  drink: DrinkDef;
  token?: string;
  onClose: () => void;
}) {
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        // Backend-ээс энэ эрхэд зориулсан богино хугацааны токен авна
        const { token: redeemToken } = await apiPost<{ token: string }>(
          "/me/drinks/token",
          { drink: drink.id },
          token,
        );
        const dataUrl = await QRCode.toDataURL(redeemToken, {
          width: 320,
          margin: 1,
          color: { dark: "#0a0820", light: "#ffffff" },
        });
        if (alive) setQr(dataUrl);
      } catch (e) {
        if (alive)
          setError(
            e instanceof ApiError && e.status === 400
              ? "Энэ эрхийг аль хэдийн ашигласан байна"
              : "QR үүсгэж чадсангүй — сервер шалгана уу",
          );
      }
    })();
    return () => {
      alive = false;
    };
  }, [drink.id, token]);

  return (
    <div
      onClick={onClose}
      style={css(
        "position:absolute; inset:0; z-index:50; background:rgba(4,3,14,.72); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:26px;",
      )}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={css(
          "width:100%; border-radius:24px; background:linear-gradient(180deg,#141232,#0c0a22); border:1px solid rgba(255,255,255,.12); padding:24px; text-align:center; box-shadow:0 30px 70px -20px rgba(0,0,0,.7); animation:dgPop .4s cubic-bezier(.2,1.2,.4,1) both;",
        )}
      >
        <div
          style={css(
            "display:flex; align-items:center; justify-content:center; gap:10px; margin-bottom:4px;",
          )}
        >
          {drink.img ? (
            <img
              src={drink.img}
              alt={drink.name}
              style={css(
                "width:26px; height:26px; border-radius:6px; object-fit:cover;",
              )}
            />
          ) : (
            <span style={css("font-size:22px;")}>{drink.emoji}</span>
          )}
          <span
            style={css(
              "font-family:var(--font-grotesk); font-weight:700; font-size:19px; color:#fff;",
            )}
          >
            {drink.name}
          </span>
        </div>
        <div style={css("font-size:12px; color:#8b91c9;")}>{drink.desc}</div>

        <div
          style={css(
            "width:200px; height:200px; margin:20px auto 14px; border-radius:18px; background:#fff; padding:12px; display:flex; align-items:center; justify-content:center;",
          )}
        >
          {qr ? (
            <img
              src={qr}
              alt="QR"
              style={css("width:100%; height:100%; image-rendering:pixelated;")}
            />
          ) : (
            <span style={css("font-size:12px; color:#64748b;")}>
              {error ? "⚠️" : "QR үүсгэж байна…"}
            </span>
          )}
        </div>

        {/* {error ? (
          <div style={css("font-size:13px; color:#fb7185; font-weight:600;")}>
            {error}
          </div>
        ) : (
          <div
            style={css(
              "font-size:12px; color:#8b91c9; margin-top:6px; line-height:1.4;",
            )}
          >
            Энэ QR-г баарны ажилтнаар уншуулна.
            <br />
            Уншуулсны дараа энэ эрх идэвхгүй болно.
          </div>
        )} */}

        <button
          onClick={onClose}
          style={css(
            "margin-top:18px; width:100%; padding:13px; border-radius:14px; cursor:pointer; border:1px solid rgba(255,255,255,.14); background:transparent; color:#c7d2fe; font-size:13px; font-weight:600; font-family:inherit;",
          )}
        >
          Хаах
        </button>
      </div>
    </div>
  );
}
