import { Suspense, lazy, memo, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Camera,
  MessageCircle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Music2,
  Pause,
  Play,
  Plus,
  X,
  Trash2,
  Zap,
  PawPrint,
  Store,
  MessagesSquare,
  Bell,
  ArrowUpRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dumpQuery, madridDay } from "@/lib/dump";
import { haptic } from "@/lib/motion";
import { MOODS, SUBJECT_MAX, moodByKey } from "@/lib/moods";
import { readSongNote } from "@/lib/song-notes";
import { streakTier } from "@/lib/streak";
import { getVacationCountdown } from "@/lib/vacation-countdown";
import type { Profile } from "@/lib/network";
import { Avatar, Empty, StreakBadge, useNetwork } from "./shell";
import { Composer, PostCard, PrivateImage } from "./wall";
import { CircleMission } from "./circle-mission";
import { PetHero } from "./pet";
import { useStoreUnlocks } from "@/lib/store-uses";
import { STORE_ITEMS, storeIsOpen } from "@/lib/tienda";
import { messageActivityQuery } from "@/lib/network-data";
const SnapCamera = lazy(() => import("./snap-camera").then((m) => ({ default: m.SnapCamera })));
import { SongComposer, SongNotes, usePlayableUrl, usePreviewPlayer } from "./song-notes";

type Day = ReturnType<typeof madridDay>;

export function useToday(): Day {
  const [today, setToday] = useState(() => madridDay());
  useEffect(() => {
    const id = window.setInterval(() => setToday(madridDay()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return today;
}

function useMoods(today: Day) {
  return useQuery({
    queryKey: ["moods", today],
    queryFn: async () => {
      const { data, error } = await supabase.from("moods").select("*").eq("day", today);
      if (error) throw new Error(error.message);
      return data;
    },
    refetchInterval: 60_000,
  });
}

/* ───────────── Historias: DUMP + nota de canción + ánimo ───────────── */

type Snap = {
  id: string;
  user_id: string;
  image_path: string;
  created_at: string;
  expires_at: string;
};

/** Horas y minutos que le quedan a una instantánea. */
function timeLeft(expiresAt: string) {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (ms <= 0) return "caducada";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `caduca en ${h} h ${m} min` : `caduca en ${m} min`;
}

function useSnaps() {
  const network = useNetwork();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["snaps"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("snaps")
        .select("*")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: true });
      if (error) return [] as Snap[]; // sin migración, la app sigue funcionando
      return data as Snap[];
    },
    refetchInterval: 60_000,
  });
  // Limpieza: borra las filas caducadas y los ficheros propios que ya no se ven
  useEffect(() => {
    void (async () => {
      const { data } = await supabase
        .from("snaps")
        .select("id,image_path")
        .eq("user_id", network.user.id)
        .lte("expires_at", new Date().toISOString());
      if (data?.length) {
        await supabase.storage.from("network-media").remove(data.map((s) => s.image_path));
        await supabase
          .from("snaps")
          .delete()
          .in(
            "id",
            data.map((s) => s.id),
          );
      }
      await supabase.rpc("purge_expired_snaps");
      void qc.invalidateQueries({ queryKey: ["snaps"] });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return query;
}

export type Story = {
  snaps: Snap[];
  profile: Profile;
  dump: { id: string; image_path: string; created_at: string } | null;
  note: ReturnType<typeof readSongNote>;
  mood: string | null;
  moodSubject: string;
  streak: number;
};

export function useStories(today: Day) {
  const network = useNetwork();
  const { data: dumps } = useSuspenseQuery(dumpQuery(today.slice(0, 7)));
  const moods = useMoods(today);
  const snaps = useSnaps();
  return useMemo(() => {
    const stories: Story[] = network.profiles.map((profile) => {
      const mood = moods.data?.find((m) => m.user_id === profile.id);
      return {
        snaps: (snaps.data ?? []).filter((x) => x.user_id === profile.id),
        profile,
        dump: dumps.photos.find((p) => p.user_id === profile.id && p.day === today) ?? null,
        note: readSongNote(profile.preferences),
        mood: mood?.state ?? null,
        moodSubject: mood?.subject ?? "",
        streak: network.streaks[profile.id] ?? 0,
      };
    });
    const rank = (s: Story) =>
      s.profile.id === network.user.id ? 0 : s.snaps.length || s.dump || s.note ? 1 : 2;
    return stories.sort((a, b) => rank(a) - rank(b));
  }, [
    network.profiles,
    network.streaks,
    network.user.id,
    dumps.photos,
    moods.data,
    snaps.data,
    today,
  ]);
}

function StoryTile({ story, isMe, onOpen }: { story: Story; isMe: boolean; onOpen: () => void }) {
  const has = Boolean(story.dump || story.note || story.snaps.length);
  return (
    <li>
      <button type="button" className="story-tile" onClick={onOpen}>
        <span
          className="story-ring"
          data-has={has || undefined}
          data-tier={streakTier(story.streak)}
        >
          <Avatar profile={story.profile} />
          {story.dump && (
            <i className="story-dot" aria-label="Ha subido DUMP.">
              <Camera size={10} />
            </i>
          )}
          {story.snaps.length > 0 && (
            <i className="story-dot story-dot-snap" aria-label="Tiene instantáneas">
              <Zap size={10} />
            </i>
          )}
          {story.note && (
            <i className="story-dot story-dot-music" aria-label="Tiene canción">
              <Music2 size={10} />
            </i>
          )}
          {isMe && !has && (
            <i className="story-plus" aria-hidden="true">
              <Plus size={12} />
            </i>
          )}
        </span>
        <span className="story-name">{isMe ? "Tú" : story.profile.username}</span>
        <StreakBadge userId={story.profile.id} />
      </button>
    </li>
  );
}

export function StoryViewer({
  stories,
  index,
  today,
  onIndex,
  onClose,
}: {
  stories: Story[];
  index: number;
  today: Day;
  onIndex: (index: number) => void;
  onClose: () => void;
}) {
  const network = useNetwork();
  const snapsUnlocked = useStoreUnlocks().has("snaps");
  const qc = useQueryClient();
  const story = stories[index];
  const player = usePreviewPlayer();
  const [composing, setComposing] = useState(false);
  const [camera, setCamera] = useState(false);
  const [page, setPage] = useState(0);
  const isMe = story?.profile.id === network.user.id;
  const note = story?.note ?? null;
  const previewUrl = usePlayableUrl(
    note ?? {
      source: "itunes",
      trackId: 1,
      title: "",
      artist: "",
      artwork: "https://a.mzstatic.com/x",
      previewUrl: "https://a.mzstatic.com/x",
      explicit: false,
      caption: "",
      createdAt: new Date().toISOString(),
      expiresAt: new Date().toISOString(),
    },
  );
  const key = `story-${story?.profile.id}`;
  const playing = player.playingKey === key;
  const noteId = note ? `${note.source}-${note.trackId}` : "";

  // Al abrir una historia con canción, empieza a sonar (la pulsación cuenta como gesto del usuario).
  useEffect(() => {
    if (!noteId || !previewUrl) return;
    player.toggle(key, previewUrl);
    return () => player.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId, previewUrl, key]);

  // Páginas de la historia: primero las instantáneas (de más antigua a más nueva) y luego el DUMP/ánimo
  const snaps = story?.snaps ?? [];
  const hasMain = Boolean(story && (story.dump || story.note || story.mood || snaps.length === 0));
  const pageCount = snaps.length + (hasMain ? 1 : 0);
  const safePage = Math.min(page, Math.max(0, pageCount - 1));
  const snap = safePage < snaps.length ? snaps[safePage]! : null;
  useEffect(() => setPage(0), [story?.profile.id]);

  const target = snap
    ? { table: "snap_reactions" as const, col: "snap_id" as const, id: snap.id }
    : story?.dump
      ? { table: "dump_reactions" as const, col: "dump_id" as const, id: story.dump.id }
      : null;
  const reactions = useQuery({
    queryKey: ["story-h", target?.table, target?.id],
    enabled: Boolean(target),
    queryFn: async () => {
      const { data, error } = await supabase
        .from(target!.table)
        .select("*")
        .eq(target!.col as "user_id", target!.id);
      if (error) throw new Error(error.message);
      return data as { user_id: string }[];
    },
  });
  const givers = reactions.data ?? [];
  const gave = givers.some((r) => r.user_id === network.user.id);
  const giveH = useMutation({
    mutationFn: async () => {
      const t = target!;
      const { error } = gave
        ? await supabase
            .from(t.table)
            .delete()
            .eq(t.col as "user_id", t.id)
            .eq("user_id", network.user.id)
        : await supabase.from(t.table).insert({ [t.col]: t.id } as never);
      if (error) throw new Error(error.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["story-h", target?.table, target?.id] }),
  });
  const removeSnap = useMutation({
    mutationFn: async () => {
      if (!snap) return;
      await supabase.storage.from("network-media").remove([snap.image_path]);
      const { error } = await supabase.from("snaps").delete().eq("id", snap.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setPage(0);
      void qc.invalidateQueries({ queryKey: ["snaps"] });
    },
  });
  const goNext = () => {
    if (safePage < pageCount - 1) setPage(safePage + 1);
    else if (index < stories.length - 1) onIndex(index + 1);
  };
  const goPrev = () => {
    if (safePage > 0) setPage(safePage - 1);
    else if (index > 0) onIndex(index - 1);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") goNext();
      if (event.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, stories.length, safePage, pageCount, onClose, onIndex]);

  const [drag, setDrag] = useState({ x: 0, y: 0, on: false });
  const touch = useRef({ x: 0, y: 0 });
  if (!story) return null;
  const mood = moodByKey(story.mood);

  return (
    <div className="modal-backdrop story-backdrop" onClick={onClose}>
      <section
        className="story-viewer"
        role="dialog"
        aria-modal="true"
        aria-label={`Historia de ${story.profile.username}`}
        onClick={(event) => event.stopPropagation()}
        data-dragging={drag.on}
        style={{
          transform: drag.on ? `translate(${drag.x * 0.4}px, ${Math.max(0, drag.y)}px)` : undefined,
          opacity: drag.on ? Math.max(0.4, 1 - Math.max(0, drag.y) / 400) : undefined,
        }}
        onTouchStart={(e) => {
          touch.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY };
        }}
        onTouchMove={(e) => {
          const dx = e.touches[0]!.clientX - touch.current.x;
          const dy = e.touches[0]!.clientY - touch.current.y;
          const el = e.currentTarget;
          if (dy > 10 && el.scrollTop <= 0 && Math.abs(dy) > Math.abs(dx))
            setDrag({ x: 0, y: dy, on: true });
          else if (Math.abs(dx) > 20 && Math.abs(dx) > Math.abs(dy))
            setDrag({ x: dx, y: 0, on: true });
        }}
        onTouchEnd={() => {
          if (drag.y > 120) onClose();
          else if (drag.x < -70) goNext();
          else if (drag.x > 70) goPrev();
          setDrag({ x: 0, y: 0, on: false });
        }}
      >
        <header>
          <Avatar profile={story.profile} size="small" />
          <b>{isMe ? "Tú" : story.profile.username}</b>
          <StreakBadge userId={story.profile.id} />
          <span className="story-count">
            {index + 1}/{stories.length}
          </span>
          <button type="button" className="icon-button" aria-label="Cerrar" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <div className="story-segments" role="tablist" aria-label="Historias del círculo">
          {stories.map((st, i) => (
            <button
              key={st.profile.id}
              type="button"
              role="tab"
              aria-label={`Historia de ${st.profile.username}`}
              aria-selected={i === index}
              data-on={i <= index || undefined}
              data-current={i === index || undefined}
              onClick={() => onIndex(i)}
            >
              <i />
            </button>
          ))}
        </div>
        {pageCount > 1 && (
          <div className="story-pages" role="tablist" aria-label="Partes de esta historia">
            {Array.from({ length: pageCount }, (_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-label={`Parte ${i + 1}`}
                aria-selected={i === safePage}
                data-on={i === safePage || undefined}
                onClick={() => setPage(i)}
              >
                <i />
              </button>
            ))}
          </div>
        )}

        <div className="story-body">
          {snap ? (
            <>
              <>
                <PrivateImage path={snap.image_path} backdrop />
                <PrivateImage path={snap.image_path} eager />
              </>
              <div className="story-mood story-snap-time">
                <Zap size={14} />
                <span>{timeLeft(snap.expires_at)}</span>
              </div>
            </>
          ) : story.dump ? (
            <>
              <PrivateImage path={story.dump.image_path} backdrop />
              <PrivateImage path={story.dump.image_path} eager />
            </>
          ) : note ? (
            <div className="story-vinyl-stage" style={{ backgroundImage: `url(${note.artwork})` }}>
              <button
                type="button"
                className="vinyl"
                data-playing={playing || undefined}
                aria-label={playing ? "Pausar canción" : "Reproducir canción"}
                onClick={() => player.toggle(key, previewUrl)}
              >
                <span className="vinyl-disc">
                  <img src={note.artwork} alt="" />
                </span>
                <span className="vinyl-shine" />
              </button>
              <p className="vinyl-title">
                <strong>{note.title}</strong>
                <small>{note.artist}</small>
              </p>
            </div>
          ) : (
            <div className="story-empty">
              <Avatar profile={story.profile} size="large" />
              {isMe ? (
                <p>Hoy no has subido nada. Sube tu DUMP. para mantener la racha.</p>
              ) : (
                <p>@{story.profile.username} no ha subido DUMP. hoy.</p>
              )}
            </div>
          )}
          {mood && !snap && (
            <div className="story-mood">
              <mood.Icon size={16} />
              <span>
                {mood.label}
                {story.moodSubject ? ` · ${story.moodSubject}` : ""}
              </span>
            </div>
          )}
        </div>

        {note && !snap && (
          <button
            type="button"
            className="story-song"
            aria-pressed={playing}
            onClick={() => player.toggle(key, previewUrl)}
          >
            <span className="mini-vinyl" data-playing={playing || undefined}>
              <span className="vinyl-disc">
                <img src={note.artwork} alt="" />
              </span>
            </span>
            <span>
              <strong>{note.title}</strong>
              <small>{note.artist}</small>
              {note.caption && <em>{note.caption}</em>}
            </span>
            <span className="story-song-play">
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </span>
            <span
              className="story-song-progress"
              style={{ transform: `scaleX(${playing ? player.progress : 0})` }}
            />
          </button>
        )}

        <footer>
          {target && (
            <button
              type="button"
              className={`h-button ${gave ? "selected" : ""}`}
              aria-pressed={gave}
              disabled={giveH.isPending}
              onClick={() => {
                haptic([8, 20, 14]);
                giveH.mutate();
              }}
            >
              <b className="h-mark">H</b>
              {givers.length}
            </button>
          )}
          {givers.length > 0 && (
            <p className="h-givers">
              H de{" "}
              {givers
                .map((r) =>
                  r.user_id === network.user.id
                    ? "Tú"
                    : `@${network.profiles.find((p) => p.id === r.user_id)?.username ?? "alguien"}`,
                )
                .join(", ")}
            </p>
          )}
          {isMe && (
            <div className="story-actions">
              <button
                type="button"
                className="primary-button compact"
                disabled={!snapsUnlocked}
                onClick={() => setCamera(true)}
              >
                <Zap size={14} /> {!snapsUnlocked ? "INSTANTÁNEA · TIENDA" : "INSTANTÁNEA"}
              </button>
              {snap && (
                <button
                  type="button"
                  className="secondary-button compact"
                  disabled={removeSnap.isPending}
                  onClick={() => removeSnap.mutate()}
                >
                  <Trash2 size={14} /> BORRAR
                </button>
              )}
              {!story.dump && (
                <Link to="/dump" className="primary-button compact">
                  <Camera size={14} /> SUBIR DUMP.
                </Link>
              )}
              <button
                type="button"
                className="secondary-button compact"
                onClick={() => setComposing(true)}
              >
                <Music2 size={14} /> {note ? "CANCIÓN" : "PONER CANCIÓN"}
              </button>
            </div>
          )}
        </footer>

        <button
          type="button"
          className="story-nav story-prev"
          aria-label="Anterior"
          disabled={index === 0 && safePage === 0}
          onClick={goPrev}
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          className="story-nav story-next"
          aria-label="Siguiente"
          disabled={index === stories.length - 1 && safePage >= pageCount - 1}
          onClick={goNext}
        >
          <ChevronRight size={20} />
        </button>

        {camera &&
          createPortal(
            <Suspense fallback={null}>
              <SnapCamera onClose={() => setCamera(false)} />
            </Suspense>,
            document.querySelector(".network-app") ?? document.body,
          )}
        {composing && (
          <div className="story-composer">
            <SongComposer player={player} currentNote={note} onClose={() => setComposing(false)} />
          </div>
        )}
      </section>
    </div>
  );
}

function MobileStories({ today }: { today: Day }) {
  const network = useNetwork();
  const stories = useStories(today);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className="mobile-stories" aria-label="DUMPs y canciones del círculo">
        {stories.map((story, i) => (
          <StoryTile
            key={story.profile.id}
            story={story}
            isMe={story.profile.id === network.user.id}
            onOpen={() => setOpen(i)}
          />
        ))}
      </ul>
      {open !== null &&
        createPortal(
          <StoryViewer
            stories={stories}
            index={open}
            today={today}
            onIndex={setOpen}
            onClose={() => setOpen(null)}
          />,
          document.querySelector(".network-app") ?? document.body,
        )}
    </>
  );
}

/* ───────────── Estado de ánimo ───────────── */

function MoodCard({ today }: { today: Day }) {
  const network = useNetwork();
  const qc = useQueryClient();
  const moods = useMoods(today);
  const mine = moods.data?.find((m) => m.user_id === network.user.id);
  const [index, setIndex] = useState<number | null>(null);
  const [subject, setSubject] = useState<string | null>(null);

  const currentIndex =
    index ??
    Math.max(
      0,
      MOODS.findIndex((m) => m.key === mine?.state),
    );
  const mood = MOODS[currentIndex]!;
  const currentSubject = subject ?? mine?.subject ?? "";
  const dirty = !mine || mine.state !== mood.key || mine.subject !== currentSubject;
  const same = (moods.data ?? []).filter(
    (m) => m.state === mood.key && m.user_id !== network.user.id,
  );

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("moods")
        .upsert(
          { user_id: network.user.id, day: today, state: mood.key, subject: currentSubject.trim() },
          { onConflict: "user_id,day" },
        );
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setIndex(null);
      setSubject(null);
      await qc.invalidateQueries({ queryKey: ["moods", today] });
    },
  });

  return (
    <section className="mood-card panel" aria-labelledby="mood-title">
      <h2 id="mood-title">Tu ánimo hoy es:</h2>
      <div className="mood-picker">
        <button
          type="button"
          aria-label="Estado anterior"
          onClick={() => setIndex((currentIndex + MOODS.length - 1) % MOODS.length)}
        >
          <ChevronLeft size={18} />
        </button>
        <span className="mood-face" key={mood.key}>
          <mood.Icon size={44} strokeWidth={1.6} />
        </span>
        <button
          type="button"
          aria-label="Estado siguiente"
          onClick={() => setIndex((currentIndex + 1) % MOODS.length)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <p className="mood-label">{mood.label}</p>
      <input
        className="mood-subject"
        type="text"
        maxLength={SUBJECT_MAX}
        placeholder="Añade un asunto…"
        aria-label="Asunto del estado"
        value={currentSubject}
        onChange={(event) => setSubject(event.target.value)}
      />
      {same.length > 0 && (
        <p className="mood-same">
          al igual que
          <span>
            {same.slice(0, 4).map((m) => (
              <Avatar
                key={m.user_id}
                profile={network.profiles.find((p) => p.id === m.user_id)}
                size="small"
              />
            ))}
          </span>
        </p>
      )}
      {dirty && (
        <button
          type="button"
          className="primary-button compact"
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "PUBLICANDO…" : mine ? "ACTUALIZAR ÁNIMO" : "PUBLICAR ÁNIMO"}
        </button>
      )}
      {save.isError && (
        <p className="form-error" role="alert">
          {save.error.message}
        </p>
      )}
    </section>
  );
}

/* ───────────── Ausencias de hoy y cuenta atrás ───────────── */

function AbsencesTile({ today }: { today: Day }) {
  const network = useNetwork();
  const { data } = useQuery({
    queryKey: ["absences-today", today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("absences")
        .select("member_id, kind")
        .eq("day", today)
        .eq("kind", "absence");
      if (error) throw new Error(error.message);
      return data;
    },
    refetchInterval: 60_000,
  });
  const rows = data ?? [];
  const members = [...new Set(rows.map((row) => row.member_id))];
  return (
    <Link to="/ausencias" className="tile tile-absences panel">
      <strong className="tile-number">{rows.length}</strong>
      <span className="tile-text">
        <b>{rows.length === 1 ? "ausencia hoy" : "ausencias hoy"}</b>
        <span className="tile-avatars">
          {members.slice(0, 4).map((id) => (
            <Avatar key={id} profile={network.profiles.find((p) => p.id === id)} size="small" />
          ))}
          {members.length === 0 && <ClipboardList size={14} aria-hidden="true" />}
        </span>
      </span>
    </Link>
  );
}

function CountdownTile() {
  const [days, setDays] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    const update = () => {
      const c = getVacationCountdown();
      setDays(c.days);
      setFinished(c.finished);
    };
    update();
    const id = window.setInterval(update, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="tile tile-countdown panel">
      <strong className="tile-number">{finished ? "0" : (days ?? "—")}</strong>
      <span className="tile-text">
        <b>
          {finished
            ? "¡Ya estamos de vacaciones!"
            : days === 1
              ? "día para vacaciones"
              : "días para vacaciones"}
        </b>
      </span>
    </div>
  );
}

/* ───────────── Inicio móvil ───────────── */

const FeedPost = memo(PostCard);

export function MobileHome() {
  const network = useNetwork();
  const today = useToday();
  const posts = network.posts.filter((post) => post.category !== "CONFESSIONS").slice(0, 6);
  const me = network.profiles.find((profile) => profile.id === network.user.id);
  const firstName = me?.display_name || me?.username || "tú";
  const storeUnlocks = useStoreUnlocks();
  const dmActivity = useQuery({ ...messageActivityQuery(), refetchInterval: 20_000 });
  const streak = network.streaks[network.user.id] ?? 0;
  const nextStoreItem = STORE_ITEMS.find((item) => !storeUnlocks.has(item.id));
  const unreadDm = (dmActivity.data ?? []).filter((message) => message.user_id !== network.user.id && network.conversations.some((conversation) => conversation.id === message.conversation_id && conversation.kind !== "room") && network.membership.some((member) => member.conversation_id === message.conversation_id && member.user_id === network.user.id && (!member.last_read_at || message.created_at > member.last_read_at))).length;

  return (
    <div className="mobile-home aurora-home">
      <header className="aurora-welcome">
        <div>
          <span className="aurora-kicker">TU ESPACIO · TU GENTE</span>
          <h1>Hola, {firstName}<span>.</span></h1>
          <p>Un vistazo a lo que pasa hoy.</p>
        </div>
        <Link to="/notifications" className="aurora-inbox" aria-label="Ver notificaciones">
          <MessageCircle size={21} />
          <i />
        </Link>
      </header>

      <section className="aurora-launch" aria-label="HELVETICA en movimiento">
        <div className="aurora-launch-copy">
          <span className="aurora-kicker">HELVETICA PRESENTA</span>
          <strong>PITO,<br /><em>¡LA MASCOTA DE</em><br />HELVETICA!</strong>
          <span className="aurora-launch-foot">CONOCE A PITO <ArrowRight size={14} /></span>
        </div>
        <div className="aurora-orbit" aria-hidden="true">
          <span className="aurora-orbit-ring aurora-orbit-ring-one" />
          <span className="aurora-orbit-ring aurora-orbit-ring-two" />
          <span className="aurora-orbit-core">H.</span>
          <i className="aurora-orbit-dot aurora-orbit-dot-one" />
          <i className="aurora-orbit-dot aurora-orbit-dot-two" />
        </div>
        <div className="aurora-marquee" aria-hidden="true">
          <div><span>HELVETICA ✳ TU GENTE ✳ TUS MOMENTOS ✳ SIN FILTROS ✳ </span><span>HELVETICA ✳ TU GENTE ✳ TUS MOMENTOS ✳ SIN FILTROS ✳ </span></div>
        </div>
      </section>

      <section className="home-dashboard" aria-label="Actividad de tu círculo">
        <div className="home-dashboard-top">
          <div className="home-pet-feature">
            <div className="home-dashboard-label"><PawPrint size={13} /> TU COMPAÑERA</div>
            <p className="home-pet-greeting">¡Hola! <span>Tu mascota te estaba esperando.</span></p>
            <PetHero />
          </div>
          <Link to="/tienda" className="home-store-feature">
            <div className="home-dashboard-label"><Store size={13} /> {storeIsOpen() ? "TIENDA ABIERTA" : "TIENDA"}</div>
            <div className="home-store-visual"><Store size={25} /><ArrowUpRight size={15} /></div>
            <b>{nextStoreItem ? nextStoreItem.name : "Todo desbloqueado"}</b>
            <small>{nextStoreItem ? (streak >= nextStoreItem.days ? "Ya puedes desbloquearlo" : "Tu próxima recompensa · " + (nextStoreItem.days - streak) + " días") : "Has conseguido todas las recompensas"}</small>
          </Link>
        </div>
        <Link to="/chats" className={"home-dm-notice" + (unreadDm > 0 ? " has-unread" : "")}>
          <span className="home-dm-icon"><MessagesSquare size={19} /></span>
          <span className="home-dm-copy"><b>{unreadDm > 0 ? "Tienes mensajes nuevos" : "Tus mensajes directos"}</b><small>{unreadDm > 0 ? unreadDm + (unreadDm === 1 ? " mensaje sin leer" : " mensajes sin leer") : "No tienes mensajes pendientes"}</small></span>
          {unreadDm > 0 && <i className="home-dm-count">{unreadDm > 99 ? "99+" : unreadDm}</i>}
          <ArrowUpRight size={17} />
        </Link>
        <section className="home-news-panel" aria-label="Novedades">
          <div className="home-news-heading"><span><Bell size={14} /> NOVEDADES</span><small>HELVETICA · CÍRCULO</small></div>
          <div className="home-news-empty"><span className="home-news-mark">H.</span><p>Este espacio está reservado para las próximas novedades.</p></div>
        </section>
      </section>
      <section className="aurora-stories" aria-label="Historias del círculo">
        <div className="aurora-section-heading">
          <h2>Momentos</h2>
          <Link to="/dump">Ver todo <ArrowRight size={14} /></Link>
        </div>
        <MobileStories today={today} />
      </section>

      <section className="aurora-compose">
        <div className="aurora-section-heading">
          <h2>Comparte algo</h2>
          <span>CON TU CÍRCULO</span>
        </div>
        <Composer />
      </section>

      <section className="aurora-feed" aria-label="Publicaciones recientes">
        <div className="aurora-section-heading aurora-feed-heading">
          <div>
            <span className="aurora-kicker">LO QUE SE MUEVE</span>
            <h2>De tu gente</h2>
          </div>
          <Link to="/wall" className="aurora-all-posts">Todo el muro <ArrowRight size={15} /></Link>
        </div>
        <SongNotes />
        {posts.length > 0 ? (
          <div className="aurora-post-list">
            {posts.map((post, index) => (
              <div className="aurora-post-item" key={post.id} data-post-number={index + 1} style={{ "--post-index": index } as React.CSSProperties}>
                <FeedPost post={post} />
              </div>
            ))}
          </div>
        ) : (
          <Empty
            icon={Camera}
            title="Aquí empieza todo"
            detail="Comparte el primer momento con tu gente."
          />
        )}
      </section>

      <section className="aurora-extras" aria-label="Más de tu círculo">
        <div className="aurora-section-heading">
          <h2>También por aquí</h2>
          <span>PARA HOY</span>
        </div>
        <CircleMission />
        <div className="mobile-home-grid">
          <div className="mobile-home-tiles">
            <AbsencesTile today={today} />
            <CountdownTile />
          </div>
          <MoodCard today={today} />
        </div>
      </section>
    </div>
  );
}
