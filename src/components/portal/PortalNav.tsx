import { css } from "@/lib/css";

export type NavKey = "home" | "program" | "lead";

// Хөтөлбөр (зүүн) · Нүүр (гол, том) · Самбар (баруун) — зурган icon
const items: { key: NavKey; img: string; label: string; big?: boolean }[] = [
  { key: "program", img: "/agenda.jpeg", label: "Хөтөлбөр" },
  { key: "home", img: "/home.jpeg", label: "Нүүр", big: true },
  { key: "lead", img: "/rank.jpeg", label: "Самбар" },
];

export default function PortalNav({
  active,
  onNavigate,
}: {
  active: NavKey;
  onNavigate: (key: NavKey) => void;
}) {
  return (
    <div
      style={css(
        "position:absolute; bottom:0; left:0; right:0; height:calc(94px + env(safe-area-inset-bottom)); background:rgba(10,8,28,.88); backdrop-filter:blur(18px); border-top:1px solid rgba(255,255,255,.08); display:flex; align-items:center; justify-content:space-around; padding:0 12px calc(16px + env(safe-area-inset-bottom)); z-index:30; font-family:var(--font-inter),sans-serif;",
      )}
    >
      {items.map((it) => {
        const on = active === it.key;
        const size = it.big ? 56 : 40;
        return (
          <button
            key={it.key}
            className="navbtn"
            onClick={() => onNavigate(it.key)}
            style={css(
              "display:flex; flex-direction:column; align-items:center; gap:6px; cursor:pointer; background:none; border:none; padding:0; font-family:inherit;",
            )}
          >
            <div
              style={css(
                `width:${size}px; height:${size}px; border-radius:50%; overflow:hidden; border:1.5px solid ${on ? "#67e8f9" : "rgba(255,255,255,.14)"}; box-shadow:${on ? "0 0 18px rgba(103,232,249,.55)" : "0 4px 12px rgba(0,0,0,.35)"}; ${it.big ? "margin-top:-18px;" : ""} transition:border-color .15s, box-shadow .15s;`,
              )}
            >
              <img
                src={it.img}
                alt={it.label}
                style={css("width:100%; height:100%; object-fit:cover; display:block;")}
              />
            </div>
            <span
              style={css(
                `font-size:11px; font-weight:${on ? "700" : "500"}; color:${on ? "#67e8f9" : "#8b91c9"};`,
              )}
            >
              {it.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
