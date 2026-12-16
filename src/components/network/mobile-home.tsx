import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Music2,
  Pause,
  Play,
  Plus,
  X,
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
import { PostCard, PrivateImage } from "./wall";
import { SongComposer, usePlayableUrl, usePreviewPlayer } from "./song-notes";

type Day = ReturnType<typeof madridDay>;

function useToday(): Day {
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

type Story = {
  profile: Profile;
  dump: { id: string; image_path: string; created_at: string } | null;
  note: ReturnType<typeof readSongNote>;
  mood: string | null;
  moodSubject: string;
  streak: number;
};

function useStories(today: Day) {
  const network = useNetwork();
  const { data: dumps } = useSuspenseQuery(dumpQuery(today.slice(0, 7)));
  const moods = useMoods(today);
  return useMemo(() => {
    const stories: Story[] = network.profiles.map((profile) => {
      const mood = moods.data?.find((m) => m.user_id === profile.id);
      return {
        profile,
        dump: dumps.photos.find((p) => p.user_id === profile.id && p.day === today) ?? null,
        note: readSongNote(profile.preferences),
        mood: mood?.state ?? null,
        moodSubject: mood?.subject ?? "",
        streak: network.streaks[profile.id] ?? 0,
      };
    });
    const rank = (s: Story) => (s.profile.id === network.user.id ? 0 : s.dump || s.note ? 1 : 2);
    return stories.sort((a, b) => rank(a) - rank(b));
  }, [network.profiles, network.streaks, network.user.id, dumps.photos, moods.data, today]);
}

function StoryTile({ story, isMe, onOpen }: { story: Story; isMe: boolean; onOpen: () => void }) {
  const has = Boolean(story.dump || story.note);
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

function StoryViewer({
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
  const qc = useQueryClient();
  const story = stories[index];
  const player = usePreviewPlayer();
  const [composing, setComposing] = useState(false);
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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onIndex(Math.min(stories.length - 1, index + 1));
      if (event.key === "ArrowLeft") onIndex(Math.max(0, index - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, stories.length, onClose, onIndex]);

  const reactions = useQuery({
    queryKey: ["dump-h", story?.dump?.id],
    enabled: Boolean(story?.dump?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dump_reactions")
        .select("*")
        .eq("dump_id", story!.dump!.id);
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const givers = reactions.data ?? [];
  const gave = givers.some((r) => r.user_id === network.user.id);
  const giveH = useMutation({
    mutationFn: async () => {
      const dumpId = story!.dump!.id;
      const { error } = gave
        ? await supabase
            .from("dump_reactions")
            .delete()
            .eq("dump_id", dumpId)
            .eq("user_id", network.user.id)
        : await supabase.from("dump_reactions").insert({ dump_id: dumpId });
      if (error) throw new Error(error.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["dump-h", story?.dump?.id] }),
  });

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
          else if (drag.x < -70) onIndex(Math.min(stories.length - 1, index + 1));
          else if (drag.x > 70) onIndex(Math.max(0, index - 1));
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

        <div className="story-body">
          {story.dump ? (
            <PrivateImage path={story.dump.image_path} />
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
          {mood && (
            <div className="story-mood">
              <mood.Icon size={16} />
              <span>
                {mood.label}
                {story.moodSubject ? ` · ${story.moodSubject}` : ""}
              </span>
            </div>
          )}
        </div>

        {note && (
          <button
            type="button"
            className="story-song"
            aria-pressed={playing}
            onClick={() => player.toggle(key, previewUrl)}
          >
            <img src={note.artwork} alt="" />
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
          {story.dump && (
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
                <Music2 size={14} /> {note ? "CAMBIAR CANCIÓN" : "PONER CANCIÓN"}
              </button>
            </div>
          )}
        </footer>

        <button
          type="button"
          className="story-nav story-prev"
          aria-label="Anterior"
          disabled={index === 0}
          onClick={() => onIndex(index - 1)}
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          className="story-nav story-next"
          aria-label="Siguiente"
          disabled={index === stories.length - 1}
          onClick={() => onIndex(index + 1)}
        >
          <ChevronRight size={20} />
        </button>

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
      {open !== null && (
        <StoryViewer
          stories={stories}
          index={open}
          today={today}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
        />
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

export function MobileHome() {
  const network = useNetwork();
  const today = useToday();
  const latest = network.posts.find((post) => post.category !== "CONFESSIONS");
  return (
    <div className="mobile-home">
      <MobileStories today={today} />
      {latest ? (
        <PostCard post={latest} />
      ) : (
        <Empty
          icon={Camera}
          title="Todavía no hay publicaciones"
          detail="Sube la primera desde el muro."
        />
      )}
      <Link className="home-all-posts" to="/wall">
        Ver más muro <ArrowRight size={16} />
      </Link>
      <div className="mobile-home-grid">
        <div className="mobile-home-tiles">
          <AbsencesTile today={today} />
          <CountdownTile />
        </div>
        <MoodCard today={today} />
      </div>
    </div>
  );
}
