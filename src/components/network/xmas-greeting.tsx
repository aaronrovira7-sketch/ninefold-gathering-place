import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { madridDay } from "@/lib/dump";
import "./xmas-greeting.css";

/** Duración total de la secuencia (ms). No se puede cerrar: termina sola. */
const TOTAL_MS = 31000;
const LAST_DAY = "2026-12-25";
const KEY = "hx-xmas-2026-seen:";

const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function Tree() {
  return (
    <svg className="xg-tree" viewBox="0 0 120 150" aria-hidden="true">
      <polygon className="xg-tree-1" points="60,14 96,62 24,62" />
      <polygon className="xg-tree-2" points="60,38 104,96 16,96" />
      <polygon className="xg-tree-3" points="60,64 112,128 8,128" />
      <rect x="53" y="128" width="14" height="16" className="xg-trunk" />
      <polygon
        className="xg-star"
        points="60,0 64,10 75,10 66,16 70,27 60,20 50,27 54,16 45,10 56,10"
      />
      {[
        [60, 40],
        [48, 66],
        [74, 70],
        [38, 98],
        [62, 92],
        [86, 104],
        [28, 120],
        [54, 118],
        [78, 124],
        [96, 122],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="3"
          className="xg-bulb"
          style={{ animationDelay: `${(i % 5) * 0.35}s` }}
        />
      ))}
    </svg>
  );
}

function Gift() {
  return (
    <svg className="xg-gift" viewBox="0 0 160 160" aria-hidden="true">
      <g className="xg-spark">
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return (
            <path
              key={i}
              d="M0,-7 L2,-2 L7,0 L2,2 L0,7 L-2,2 L-7,0 L-2,-2 Z"
              style={
                {
                  "--dx": `${Math.cos(a) * 70}px`,
                  "--dy": `${Math.sin(a) * 60 - 20}px`,
                  animationDelay: `${i * 0.04}s`,
                } as React.CSSProperties
              }
            />
          );
        })}
      </g>
      <rect x="24" y="76" width="112" height="72" rx="6" className="xg-box" />
      <rect x="72" y="76" width="16" height="72" className="xg-ribbon" />
      <g className="xg-lid">
        <rect x="16" y="52" width="128" height="26" rx="6" className="xg-box-lid" />
        <rect x="72" y="52" width="16" height="26" className="xg-ribbon" />
        <path d="M80,52 C60,18 28,32 52,52 Z M80,52 C100,18 132,32 108,52 Z" className="xg-bow" />
      </g>
    </svg>
  );
}

export function XmasGreeting({ allowSkipForPreview = false }: { allowSkipForPreview?: boolean }) {
  const [uid, setUid] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id ?? null;
      if (!alive || !id) return;
      setUid(id);
      try {
        if (!allowSkipForPreview && localStorage.getItem(KEY + id)) return;
      } catch {
        /* sin almacenamiento: se muestra igualmente una vez por carga */
      }
      if (madridDay() > LAST_DAY) return;
      setShow(true);
    });
    return () => {
      alive = false;
    };
  }, [allowSkipForPreview]);

  useEffect(() => {
    if (!show) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const out = window.setTimeout(() => setLeaving(true), TOTAL_MS - 1200);
    const end = window.setTimeout(() => {
      try {
        if (uid) localStorage.setItem(KEY + uid, "1");
      } catch {
        /* nada */
      }
      setShow(false);
    }, TOTAL_MS);
    return () => {
      window.clearTimeout(out);
      window.clearTimeout(end);
      root.style.overflow = prev;
    };
  }, [show, uid]);

  const flakes = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        left: rand(i, 1) * 100,
        size: 2 + rand(i, 2) * 5,
        dur: 7 + rand(i, 3) * 9,
        delay: -rand(i, 4) * 14,
        drift: (rand(i, 5) - 0.5) * 60,
        op: 0.35 + rand(i, 6) * 0.6,
      })),
    [],
  );
  const lights = useMemo(() => Array.from({ length: 16 }, (_, i) => i), []);

  if (!show) return null;
  return createPortal(
    <div
      className={`xg-root${leaving ? " xg-leaving" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Feliz Navidad y una disculpa"
    >
      <div className="xg-snow" aria-hidden="true">
        {flakes.map((f, i) => (
          <i
            key={i}
            style={
              {
                left: `${f.left}%`,
                width: f.size,
                height: f.size,
                opacity: f.op,
                animationDuration: `${f.dur}s`,
                animationDelay: `${f.delay}s`,
                "--drift": `${f.drift}px`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <section className="xg-a" aria-hidden={false}>
        <div className="xg-garland" aria-hidden="true">
          {lights.map((i) => (
            <b
              key={i}
              style={{
                animationDelay: `${(i % 4) * 0.3}s`,
                left: `${(i / 15) * 100}%`,
                top: `${Math.sin((i / 15) * Math.PI) * 14}px`,
              }}
            />
          ))}
        </div>
        <Tree />
        <h1 className="xg-title">
          <span className="xg-line">
            {"FELIZ".split("").map((c, i) => (
              <b key={i} style={{ animationDelay: `${0.5 + i * 0.09}s` }}>
                {c}
              </b>
            ))}
          </span>
          <span className="xg-line">
            {"NAVIDAD".split("").map((c, i) => (
              <b key={i} style={{ animationDelay: `${1.0 + i * 0.09}s` }}>
                {c}
              </b>
            ))}
          </span>
        </h1>
        <p className="xg-sub">de parte de Helvetica® · 2026</p>
      </section>

      <section className="xg-b">
        <Gift />
        <h2 className="xg-sorry">Perdón.</h2>
        <p className="xg-l1">La app ha estado caída estas horas y no habéis podido entrar.</p>
        <p className="xg-l2">No ha sido culpa vuestra. Se arregló, y vuestras cosas siguen aquí.</p>
        <p className="xg-l3">
          Para compensarlo, hoy <em>25 de diciembre, por la tarde</em>, hay un regalo para todos.
        </p>
        <p className="xg-end">Helvetica® · con cariño</p>
      </section>

      <div className="xg-bar" aria-hidden="true">
        <i />
      </div>
    </div>,
    document.body,
  );
}
