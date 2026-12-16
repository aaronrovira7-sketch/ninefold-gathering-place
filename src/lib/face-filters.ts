/** Filtros de cara dibujados en canvas con los puntos de MediaPipe Face Landmarker. */
export type Pt = { x: number; y: number };
export type FaceGeo = {
  /** Centro entre los ojos */
  eyes: Pt;
  left: Pt; // ojo izquierdo en pantalla (el de menor x)
  right: Pt;
  forehead: Pt;
  nose: Pt;
  mouth: Pt;
  chin: Pt;
  /** Distancia entre ojos (escala base) */
  d: number;
  /** Inclinación de la cabeza en radianes */
  roll: number;
  /** 0..1 boca abierta */
  open: number;
};

export type FilterId =
  "none" | "gafas" | "corona" | "gorro" | "gato" | "reno" | "bigote" | "corazones" | "aureola";

export const FILTERS: { id: FilterId; label: string; emoji: string }[] = [
  { id: "none", label: "Normal", emoji: "◌" },
  { id: "gorro", label: "Gorro", emoji: "🎅" },
  { id: "gafas", label: "Gafas", emoji: "🕶️" },
  { id: "corona", label: "Corona", emoji: "👑" },
  { id: "gato", label: "Gato", emoji: "🐱" },
  { id: "reno", label: "Reno", emoji: "🦌" },
  { id: "bigote", label: "Bigote", emoji: "🥸" },
  { id: "corazones", label: "Amor", emoji: "😍" },
  { id: "aureola", label: "Ángel", emoji: "😇" },
];

/** Índices del modelo de 478 puntos de MediaPipe. */
const IDX = { eyeA: 33, eyeB: 263, forehead: 10, nose: 1, upperLip: 13, lowerLip: 14, chin: 152 };

type LM = { x: number; y: number }[];

export function geometry(lm: LM, w: number, h: number, mirror: boolean): FaceGeo | null {
  const at = (i: number): Pt | null => {
    const p = lm[i];
    if (!p) return null;
    return { x: (mirror ? 1 - p.x : p.x) * w, y: p.y * h };
  };
  const a = at(IDX.eyeA),
    b = at(IDX.eyeB),
    forehead = at(IDX.forehead),
    nose = at(IDX.nose),
    up = at(IDX.upperLip),
    low = at(IDX.lowerLip),
    chin = at(IDX.chin);
  if (!a || !b || !forehead || !nose || !up || !low || !chin) return null;
  const left = a.x <= b.x ? a : b;
  const right = a.x <= b.x ? b : a;
  const d = Math.hypot(right.x - left.x, right.y - left.y);
  return {
    left,
    right,
    forehead,
    nose,
    chin,
    mouth: { x: (up.x + low.x) / 2, y: (up.y + low.y) / 2 },
    eyes: { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 },
    d,
    roll: Math.atan2(right.y - left.y, right.x - left.x),
    open: Math.min(1, Math.hypot(up.x - low.x, up.y - low.y) / (d * 0.5)),
  };
}

function around(ctx: CanvasRenderingContext2D, at: Pt, roll: number, draw: () => void) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(roll);
  draw();
  ctx.restore();
}

function star(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath();
}

function heart(ctx: CanvasRenderingContext2D, s: number) {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s, -s * 0.2, -s * 0.5, -s * 0.9, 0, -s * 0.4);
  ctx.bezierCurveTo(s * 0.5, -s * 0.9, s, -s * 0.2, 0, s * 0.35);
  ctx.closePath();
}

export function drawFilter(ctx: CanvasRenderingContext2D, id: FilterId, g: FaceGeo, time: number) {
  const u = g.d; // unidad: distancia entre ojos
  switch (id) {
    case "gafas":
      around(ctx, g.eyes, g.roll, () => {
        ctx.fillStyle = "rgba(10,10,16,0.88)";
        ctx.strokeStyle = "#d4af37";
        ctx.lineWidth = u * 0.06;
        for (const sx of [-0.5, 0.5]) {
          ctx.beginPath();
          ctx.roundRect(sx * u - u * 0.38, -u * 0.22, u * 0.76, u * 0.5, u * 0.16);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,0.18)";
          ctx.fillRect(sx * u - u * 0.3, -u * 0.14, u * 0.22, u * 0.07);
          ctx.fillStyle = "rgba(10,10,16,0.88)";
        }
        ctx.beginPath();
        ctx.moveTo(-u * 0.12, -u * 0.02);
        ctx.quadraticCurveTo(0, -u * 0.1, u * 0.12, -u * 0.02);
        ctx.stroke();
      });
      break;
    case "corona":
      around(ctx, { x: g.forehead.x, y: g.forehead.y - u * 0.25 }, g.roll, () => {
        const w = u * 1.5;
        ctx.fillStyle = "#e9c24a";
        ctx.strokeStyle = "#a07a12";
        ctx.lineWidth = u * 0.04;
        ctx.beginPath();
        ctx.moveTo(-w / 2, u * 0.25);
        ctx.lineTo(-w / 2, -u * 0.35);
        ctx.lineTo(-w / 4, -u * 0.05);
        ctx.lineTo(0, -u * 0.5);
        ctx.lineTo(w / 4, -u * 0.05);
        ctx.lineTo(w / 2, -u * 0.35);
        ctx.lineTo(w / 2, u * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        for (const [x, c] of [
          [-w / 4, "#e0443a"],
          [0, "#3aa0e0"],
          [w / 4, "#3ac06a"],
        ] as const) {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(x, u * 0.08, u * 0.07, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      break;
    case "gorro":
      around(ctx, { x: g.forehead.x, y: g.forehead.y + u * 0.05 }, g.roll, () => {
        const w = u * 1.9;
        ctx.fillStyle = "#d8362f";
        ctx.beginPath();
        ctx.moveTo(-w / 2, 0);
        ctx.quadraticCurveTo(-w * 0.35, -u * 1.5, w * 0.35, -u * 1.2);
        ctx.quadraticCurveTo(w * 0.5, -u * 0.9, w / 2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.roundRect(-w / 2 - u * 0.05, -u * 0.18, w + u * 0.1, u * 0.36, u * 0.18);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(w * 0.38, -u * 1.22 + Math.sin(time / 300) * u * 0.04, u * 0.2, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    case "gato":
      around(ctx, g.forehead, g.roll, () => {
        for (const sx of [-1, 1]) {
          ctx.fillStyle = "#2b2b33";
          ctx.beginPath();
          ctx.moveTo(sx * u * 0.35, u * 0.1);
          ctx.lineTo(sx * u * 0.9, -u * 0.75);
          ctx.lineTo(sx * u * 0.95, u * 0.15);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#f08aa8";
          ctx.beginPath();
          ctx.moveTo(sx * u * 0.5, u * 0.05);
          ctx.lineTo(sx * u * 0.84, -u * 0.5);
          ctx.lineTo(sx * u * 0.86, u * 0.08);
          ctx.closePath();
          ctx.fill();
        }
      });
      around(ctx, g.nose, g.roll, () => {
        ctx.fillStyle = "#f08aa8";
        ctx.beginPath();
        ctx.moveTo(-u * 0.1, -u * 0.04);
        ctx.lineTo(u * 0.1, -u * 0.04);
        ctx.lineTo(0, u * 0.08);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = u * 0.025;
        for (const sx of [-1, 1])
          for (const k of [-0.06, 0.06]) {
            ctx.beginPath();
            ctx.moveTo(sx * u * 0.25, u * (0.05 + k));
            ctx.lineTo(sx * u * 0.85, u * (0.05 + k * 3));
            ctx.stroke();
          }
      });
      break;
    case "reno":
      around(ctx, g.forehead, g.roll, () => {
        ctx.strokeStyle = "#8a5a2b";
        ctx.lineWidth = u * 0.09;
        ctx.lineCap = "round";
        for (const sx of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(sx * u * 0.4, u * 0.05);
          ctx.quadraticCurveTo(sx * u * 0.7, -u * 0.5, sx * u * 0.55, -u * 0.9);
          ctx.moveTo(sx * u * 0.62, -u * 0.35);
          ctx.lineTo(sx * u * 0.95, -u * 0.55);
          ctx.stroke();
        }
      });
      around(ctx, g.nose, g.roll, () => {
        const glow = 0.6 + Math.sin(time / 250) * 0.3;
        ctx.shadowColor = "#ff2a2a";
        ctx.shadowBlur = u * 0.4 * glow;
        ctx.fillStyle = "#e8231f";
        ctx.beginPath();
        ctx.arc(0, 0, u * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath();
        ctx.arc(-u * 0.06, -u * 0.07, u * 0.05, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    case "bigote":
      around(ctx, { x: g.nose.x, y: g.nose.y + u * 0.28 }, g.roll, () => {
        ctx.fillStyle = "#2a1a10";
        for (const sx of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, -u * 0.04);
          ctx.bezierCurveTo(
            sx * u * 0.25,
            -u * 0.2,
            sx * u * 0.6,
            -u * 0.05,
            sx * u * 0.75,
            u * 0.18,
          );
          ctx.bezierCurveTo(sx * u * 0.5, u * 0.05, sx * u * 0.25, u * 0.12, 0, u * 0.1);
          ctx.closePath();
          ctx.fill();
        }
      });
      break;
    case "corazones":
      for (let i = 0; i < 5; i++) {
        const t = (time / 1600 + i / 5) % 1;
        const ang = g.roll - Math.PI / 2 + (i - 2) * 0.45;
        const r = u * (0.85 + t * 0.9);
        ctx.save();
        ctx.translate(g.eyes.x + Math.cos(ang) * r, g.eyes.y + Math.sin(ang) * r - u * 0.2);
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = i % 2 ? "#ff4d79" : "#ff89a5";
        heart(ctx, u * (0.18 + (i % 3) * 0.04));
        ctx.fill();
        ctx.restore();
      }
      for (const p of [g.left, g.right]) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(g.roll);
        ctx.fillStyle = "#ff4d79";
        heart(ctx, u * 0.2 * (1 + Math.sin(time / 180) * 0.12));
        ctx.fill();
        ctx.restore();
      }
      break;
    case "aureola":
      around(
        ctx,
        { x: g.forehead.x, y: g.forehead.y - u * 0.55 + Math.sin(time / 400) * u * 0.04 },
        g.roll,
        () => {
          ctx.shadowColor = "#ffe27a";
          ctx.shadowBlur = u * 0.3;
          ctx.strokeStyle = "#ffd84a";
          ctx.lineWidth = u * 0.09;
          ctx.beginPath();
          ctx.ellipse(0, 0, u * 0.6, u * 0.16, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#fff6c4";
          ctx.save();
          ctx.translate(u * 0.85, -u * 0.1);
          star(ctx, u * 0.12);
          ctx.fill();
          ctx.restore();
        },
      );
      break;
    default:
      break;
  }
  // Brillo navideño al abrir la boca con cualquier filtro puesto
  if (id !== "none" && g.open > 0.45) {
    ctx.save();
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 6; i++) {
      const t = (time / 700 + i / 6) % 1;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(
        g.mouth.x + Math.sin(i * 2.1) * u * 0.5,
        g.mouth.y + u * 0.2 + t * u * 1.2,
        u * 0.03 + (i % 3) * u * 0.01,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }
}
