import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Flame, Target, Check } from "lucide-react";
import { madridDay } from "@/lib/dump";
import { circleStreak, leftLabel, msToMidnight, quorum } from "@/lib/mission";
import { Avatar, useNetwork } from "./shell";

/** Misión diaria del círculo: el 80 % sube DUMP hoy y la racha conjunta sigue viva. */
export function CircleMission() {
  const n = useNetwork();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const today = madridDay(new Date(now));
  const members = n.profiles;
  const done = new Set(n.dumpDays.filter((d) => d.day === today).map((d) => d.user_id));
  const need = quorum(members.length);
  const complete = done.size >= need;
  const streak = circleStreak(n.dumpDays, members.length, today);
  const left = msToMidnight(now);
  const iDid = done.has(n.user.id);
  const mine = n.streaks[n.user.id] ?? 0;
  const pending = members.filter((p) => !done.has(p.id));
  const names = pending
    .filter((p) => p.id !== n.user.id)
    .slice(0, 4)
    .map((p) => p.display_name || p.username);
  const pct = Math.min(100, Math.round((done.size / need) * 100));

  // Aviso suave una vez al día, por la tarde, si aún no has subido
  useEffect(() => {
    if (iDid || complete) return;
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Madrid",
        hour: "2-digit",
        hour12: false,
      }).format(new Date(now)),
    );
    if (hour < 18) return;
    const key = `helvetica-mision-aviso:${n.user.id}:${today}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      return;
    }
    window.dispatchEvent(
      new CustomEvent("helvetica-toast", {
        detail: {
          title: "MISIÓN DEL CÍRCULO",
          body: `Van ${done.size} de ${need}. ${mine > 0 ? `Tu racha de ${mine} se pierde en ${leftLabel(left)}.` : "Falta tu DUMP."}`,
          url: "/dump",
        },
      }),
    );
  }, [iDid, complete, now, today, done.size, need, mine, left, n.user.id]);

  return (
    <section
      className="mission panel"
      data-complete={complete || undefined}
      aria-label="Misión diaria del círculo"
    >
      <div className="mission-top">
        <div
          className="mission-ring"
          style={{ "--p": pct } as React.CSSProperties}
          aria-label={`${done.size} de ${need}`}
        >
          <b>{done.size}</b>
          <small>/{need}</small>
        </div>
        <div className="mission-text">
          <h2>
            <Target size={14} aria-hidden="true" />{" "}
            {complete ? "Misión cumplida" : "Misión del círculo"}
          </h2>
          <p className="mission-goal">
            {complete
              ? `Racha del círculo: ${streak} ${streak === 1 ? "día" : "días"}. ¡Seguid así!`
              : `Hoy ${need} de ${members.length} tienen que subir DUMP.`}
          </p>
        </div>
        <span className="mission-streak" title="Días seguidos cumpliendo la misión">
          <Flame size={14} aria-hidden="true" /> {streak}
        </span>
      </div>
      <div className="mission-people">
        {members.map((p) => (
          <span
            key={p.id}
            data-done={done.has(p.id) || undefined}
            title={p.display_name || p.username}
          >
            <Avatar profile={p} size="small" />
            {done.has(p.id) && <Check size={10} className="mission-tick" aria-hidden="true" />}
          </span>
        ))}
      </div>
      {!complete && (
        <small className="mission-foot">
          {names.length > 0 && (
            <>
              Faltan: {names.join(", ")}
              {pending.length - (iDid ? 0 : 1) > names.length ? "…" : ""}.{" "}
            </>
          )}
          Quedan {leftLabel(left)}.
        </small>
      )}
      {!iDid && (
        <Link to="/dump" className="primary-button compact">
          {mine > 0 ? `SUBIR DUMP · salva tu racha de ${mine}` : "SUBIR MI DUMP"}
        </Link>
      )}
    </section>
  );
}
