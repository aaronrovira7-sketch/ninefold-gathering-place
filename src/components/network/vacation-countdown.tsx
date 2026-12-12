import { useEffect, useState } from "react";
import { ArrowUpRight, CalendarDays, Sun } from "lucide-react";
import {
  getVacationCountdown,
  type VacationCountdown as Countdown,
} from "@/lib/vacation-countdown";

const timeUnits = [
  { key: "hours", label: "HRS" },
  { key: "minutes", label: "MIN" },
  { key: "seconds", label: "SEG" },
] as const;

export function VacationCountdown({ name }: { name: string }) {
  const [countdown, setCountdown] = useState<Countdown | null>(null);

  useEffect(() => {
    const update = () => setCountdown(getVacationCountdown());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const days = countdown?.days ?? 0;
  const finished = countdown?.finished ?? false;
  const headingLabel = finished
    ? `¡Venga ${name}, ya estamos de vacaciones!`
    : `Venga ${name}, que quedan ${countdown ? days : "—"} ${days === 1 ? "día" : "días"} para irnos de vacaciones!`;

  return (
    <section className="vacation-card" aria-labelledby="vacation-title">
      <div className="vacation-topline">
        <span className="vacation-kicker">
          <Sun size={15} /> CUENTA ATRÁS / EL SUBSUELO
        </span>
        <span className="vacation-date">
          <CalendarDays size={14} /> 22 DIC 2026 · 12:00 · MADRID
        </span>
      </div>
      <div className="vacation-body">
        <div className="vacation-message">
          <span className="vacation-overline">PRÓXIMA PARADA</span>
          <h2 id="vacation-title" aria-label={headingLabel}>
            {finished ? (
              <>
                ¡Venga <span>{name}</span>, ya estamos de vacaciones!
              </>
            ) : (
              <>
                Venga <span>{name}</span>, que quedan <strong>{countdown ? days : "—"}</strong>{" "}
                {days === 1 ? "día" : "días"} para irnos de vacaciones!
              </>
            )}
          </h2>
        </div>
        <div
          className="vacation-clock"
          role="timer"
          aria-label={
            !countdown
              ? "Calculando la cuenta atrás"
              : finished
                ? "Ya estamos de vacaciones"
                : `Quedan ${days} ${days === 1 ? "día" : "días"}, ${countdown.hours} horas, ${countdown.minutes} minutos y ${countdown.seconds} segundos para irnos de vacaciones`
          }
          aria-live="off"
        >
          <div className="vacation-days">
            <span className="vacation-number" key={days}>
              {countdown ? String(days).padStart(2, "0") : "--"}
            </span>
            <span className="vacation-unit-label">DÍAS</span>
          </div>
          <div className="vacation-time-units">
            {timeUnits.map(({ key, label }) => (
              <div className="vacation-time-unit" key={key}>
                <span className="vacation-number" key={countdown?.[key] ?? "pending"}>
                  {countdown ? String(countdown[key]).padStart(2, "0") : "--"}
                </span>
                <span className="vacation-unit-label">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div
        className="vacation-progress"
        role="progressbar"
        aria-label="Preparativos para las vacaciones"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={countdown?.progress ?? 0}
      >
        <span style={{ width: `${countdown?.progress ?? 0}%` }} />
      </div>
      <div className="vacation-footer">
        <span>{finished ? "DISFRUTA EL DESCANSO" : "QUE NO NOS PILLE EL RELOJ"}</span>
        <ArrowUpRight size={17} aria-hidden="true" />
      </div>
    </section>
  );
}
