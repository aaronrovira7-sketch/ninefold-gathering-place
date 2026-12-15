import {
  Angry,
  BadgeCheck,
  BedDouble,
  BellOff,
  CircleX,
  CloudRain,
  DoorOpen,
  Heart,
  School,
  Skull,
  UserX,
  type LucideIcon,
} from "lucide-react";

export const SUBJECT_MAX = 40;

export type Mood = { key: string; label: string; Icon: LucideIcon };

// Las claves coinciden con el CHECK de la tabla `moods` (migración 0011).
export const MOODS: readonly Mood[] = [
  { key: "hasta_la_polla", label: "Hasta la polla", Icon: Angry },
  { key: "irene", label: "Irene me agota", Icon: UserX },
  { key: "carlos", label: "Carlos me agota", Icon: UserX },
  { key: "jesus", label: "Jesús me agota", Icon: UserX },
  { key: "charly", label: "Charly me agota", Icon: UserX },
  { key: "gloria", label: "Gloria me agota", Icon: UserX },
  { key: "aprobado", label: "Aprobado", Icon: BadgeCheck },
  { key: "suspenso", label: "Suspenso", Icon: CircleX },
  { key: "odio_clase", label: "Odio a toda la clase", Icon: Skull },
  { key: "amo_helvetica", label: "Amo a Helvetica", Icon: Heart },
  { key: "dormir", label: "Con ganas de dormir", Icon: BedDouble },
  { key: "depre_viva", label: "Depresiva pero viva", Icon: CloudRain },
  { key: "no_molestar", label: "No molestar", Icon: BellOff },
  { key: "faltando", label: "Faltando clases", Icon: DoorOpen },
  { key: "cole", label: "Que cierren el cole", Icon: School },
];

export const moodByKey = (key: string | null | undefined) => MOODS.find((mood) => mood.key === key);
