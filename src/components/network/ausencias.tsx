import { useState, type CSSProperties, type FormEvent } from "react";
import { CalendarDays, Clock3, Eye, ShieldCheck, Users } from "lucide-react";
import { SectionTitle, useNetwork } from "./shell";

const SUBJECTS = [
  { name: "Diseño", teachers: "Irene" },
  { name: "Procesos Preimpresión", teachers: "Carlos y Gloria" },
  { name: "Materiales", teachers: "Jesús" },
  { name: "IPE", teachers: "Pestaña" },
  { name: "Optativa", teachers: "Carlos" },
  { name: "Comercialización", teachers: "Charly" },
] as const;

const IPE_EXEMPT_MEMBERS = [
  "Aarón",
  "Andrea",
  "Angie",
  "Samanta",
  "Isa",
  "Ángeles",
  "Ricely",
] as const;

const IPE_EXEMPT_USERNAMES = new Set([
  "aaron",
  "andrea",
  "angie",
  "samanta",
  "sami",
  "isa",
  "angeles",
  "ricely",
]);

const THRESHOLDS = [
  { total: 6, level: "Leve", detail: "Primera puteada" },
  { total: 15, level: "Media", detail: "Sube el nivel" },
  { total: 20, level: "Alta", detail: "Nivel máximo" },
] as const;

const panelStyle: CSSProperties = {
  borderRadius: 14,
  padding: 20,
};

const labelStyle: CSSProperties = {
  display: "grid",
  gap: 8,
  color: "var(--muted-foreground)",
  fontFamily: "var(--font-mono), monospace",
  fontSize: 10,
  fontWeight: 600,
  letterSpacing: ".7px",
};

const controlStyle: CSSProperties = {
  width: "100%",
  minWidth: 0,
  height: 46,
  padding: "0 12px",
  border: "1px solid var(--border)",
  borderRadius: 9,
  background: "var(--input)",
  color: "var(--foreground)",
  fontFamily: "inherit",
  fontSize: 14,
};

function localDateValue() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeMember(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function AusenciasPage() {
  const network = useNetwork();
  const profile = network.profiles.find((item) => item.id === network.user.id);
  const username = profile?.username ?? "";
  const displayName = profile?.display_name || profile?.username || "Tu perfil";
  const ipeIsConvalidated = IPE_EXEMPT_USERNAMES.has(normalizeMember(username));
  const [subject, setSubject] = useState<string>(SUBJECTS[0].name);
  const [date, setDate] = useState(localDateValue);

  function keepPreviewOnly(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <div className="ausencias-page" style={{ minWidth: 0 }}>
      <SectionTitle
        title="AUSENCIAS."
        description="SEGUNDA EVALUACIÓN · Cada falta cuenta como una hora."
      />

      <div
        className="panel"
        role="note"
        style={{
          ...panelStyle,
          display: "flex",
          alignItems: "flex-start",
          gap: 13,
          marginBottom: 22,
          borderColor: "color-mix(in oklch, var(--primary) 34%, var(--border))",
          background: "color-mix(in oklch, var(--primary) 5%, var(--card))",
        }}
      >
        <Eye size={19} aria-hidden="true" style={{ flex: "0 0 auto", color: "var(--primary)" }} />
        <div style={{ display: "grid", gap: 4 }}>
          <strong style={{ fontSize: 13 }}>Vista previa del registro</strong>
          <span style={{ color: "var(--muted-foreground)", fontSize: 12, lineHeight: 1.55 }}>
            El formulario aún no guarda ni comparte faltas. Cuando se active, una ausencia será
            visible para Helvetica.
          </span>
        </div>
      </div>

      <section aria-labelledby="ausencias-umbrales-title" style={{ marginBottom: 26 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 11,
          }}
        >
          <h2
            id="ausencias-umbrales-title"
            style={{ margin: 0, fontSize: 11, letterSpacing: ".8px", textTransform: "uppercase" }}
          >
            Sistema de puteamiento
          </h2>
          <span style={{ color: "var(--muted-foreground)", fontSize: 11 }}>ausencias totales</span>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 11,
          }}
        >
          {THRESHOLDS.map((threshold, index) => (
            <article
              className="panel"
              key={threshold.total}
              style={{
                ...panelStyle,
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                alignItems: "center",
                gap: "3px 13px",
                borderTop: `2px solid ${index === 2 ? "var(--destructive)" : "var(--primary)"}`,
              }}
            >
              <strong style={{ gridRow: "1 / span 2", fontSize: 30, lineHeight: 1 }}>
                {threshold.total}
              </strong>
              <span
                style={{
                  color: index === 2 ? "var(--destructive)" : "var(--primary)",
                  fontFamily: "var(--font-mono), monospace",
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: ".7px",
                  textTransform: "uppercase",
                }}
              >
                Puteada {threshold.level.toLowerCase()}
              </span>
              <span style={{ color: "var(--muted-foreground)", fontSize: 11 }}>
                {threshold.detail}
              </span>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="ausencias-asignaturas-title" style={{ marginBottom: 26 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            marginBottom: 11,
          }}
        >
          <Users size={16} aria-hidden="true" style={{ color: "var(--primary)" }} />
          <h2
            id="ausencias-asignaturas-title"
            style={{ margin: 0, fontSize: 11, letterSpacing: ".8px", textTransform: "uppercase" }}
          >
            Asignaturas y profes
          </h2>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 11,
          }}
        >
          {SUBJECTS.map((item) => (
            <article
              className="panel"
              key={item.name}
              style={{
                ...panelStyle,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 10,
                minWidth: 0,
                borderTop: `2px solid ${item.name === "IPE" ? "var(--primary)" : "var(--border)"}`,
              }}
            >
              <div>
                <span
                  style={{
                    color: "var(--muted-foreground)",
                    fontFamily: "var(--font-mono), monospace",
                    fontSize: 9,
                    letterSpacing: ".7px",
                    textTransform: "uppercase",
                  }}
                >
                  Asignatura
                </span>
                <h3 style={{ margin: "5px 0 0", fontSize: 18, letterSpacing: "-.4px" }}>
                  {item.name}
                </h3>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12 }}>
                <span style={{ color: "var(--muted-foreground)" }}>
                  Profe{item.teachers.includes(" y ") ? "s" : ""}:
                </span>
                <strong>{item.teachers}</strong>
              </div>
              {item.name === "IPE" && (
                <div
                  style={{
                    width: "100%",
                    marginTop: 2,
                    paddingTop: 11,
                    borderTop: "1px solid var(--border)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11 }}>
                    <ShieldCheck size={15} aria-hidden="true" style={{ color: "var(--primary)" }} />
                    <strong>Convalidada para</strong>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 9 }}>
                    {IPE_EXEMPT_MEMBERS.map((member) => (
                      <span
                        key={member}
                        style={{
                          padding: "4px 8px",
                          border: "1px solid var(--border)",
                          borderRadius: 999,
                          color: "var(--muted-foreground)",
                          fontSize: 10,
                        }}
                      >
                        {member}
                      </span>
                    ))}
                  </div>
                  <p
                    style={{
                      margin: "9px 0 0",
                      color: "var(--muted-foreground)",
                      fontSize: 10,
                      lineHeight: 1.5,
                    }}
                  >
                    No pueden apuntar ausencias de IPE.
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="ausencias-form-title">
        <form
          className="panel"
          onSubmit={keepPreviewOnly}
          style={{ ...panelStyle, borderTop: "3px solid var(--primary)" }}
        >
          <header
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 16,
              marginBottom: 20,
            }}
          >
            <div>
              <span
                style={{
                  color: "var(--muted-foreground)",
                  fontFamily: "var(--font-mono), monospace",
                  fontSize: 9,
                  letterSpacing: ".8px",
                }}
              >
                NUEVO REGISTRO · +1 HORA
              </span>
              <h2 id="ausencias-form-title" style={{ margin: "6px 0 0", fontSize: 20 }}>
                Apuntar una ausencia
              </h2>
              <p style={{ margin: "6px 0 0", color: "var(--muted-foreground)", fontSize: 12 }}>
                Para {displayName}
              </p>
            </div>
            <CalendarDays size={21} aria-hidden="true" style={{ color: "var(--primary)" }} />
          </header>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: 14,
            }}
          >
            <label style={labelStyle}>
              ASIGNATURA
              <select
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                style={controlStyle}
                aria-label="Asignatura de la ausencia"
              >
                {SUBJECTS.map((item) => (
                  <option
                    key={item.name}
                    value={item.name}
                    disabled={item.name === "IPE" && ipeIsConvalidated}
                  >
                    {item.name}
                    {item.name === "IPE" && ipeIsConvalidated ? " · convalidada para ti" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label style={labelStyle}>
              FECHA
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                style={controlStyle}
                aria-label="Fecha de la ausencia"
              />
            </label>
            <div style={labelStyle}>
              HORAS
              <div
                style={{
                  ...controlStyle,
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                }}
                aria-label="Una hora por ausencia"
              >
                <Clock3 size={16} aria-hidden="true" style={{ color: "var(--primary)" }} />
                <strong style={{ color: "var(--foreground)", fontSize: 13 }}>1 hora</strong>
                <span
                  style={{ marginLeft: "auto", color: "var(--muted-foreground)", fontSize: 10 }}
                >
                  FIJA
                </span>
              </div>
            </div>
          </div>

          {ipeIsConvalidated && (
            <p
              role="status"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                margin: "13px 0 0",
                color: "var(--muted-foreground)",
                fontSize: 11,
              }}
            >
              <ShieldCheck size={15} aria-hidden="true" style={{ color: "var(--primary)" }} />
              Tu IPE está convalidada y no se puede seleccionar.
            </p>
          )}

          <footer
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
              marginTop: 20,
              paddingTop: 16,
              borderTop: "1px solid var(--border)",
            }}
          >
            <span
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                color: "var(--muted-foreground)",
                fontSize: 11,
              }}
            >
              <Eye size={15} aria-hidden="true" />
              Este formulario es visual; todavía no registra datos.
            </span>
            <button
              className="primary-button compact"
              type="button"
              disabled
              aria-disabled="true"
              style={{ opacity: 0.55, cursor: "not-allowed" }}
            >
              APUNTAR AUSENCIA
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
