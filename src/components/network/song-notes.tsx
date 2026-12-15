import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Disc3, Loader2, Pause, Play, Plus, Search, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/network";
import {
  CAPTION_MAX,
  NOTE_DURATIONS,
  PREVIEW_SECONDS,
  createSongNote,
  readSongNote,
  songKey,
  thumbnail,
  timeLeft,
  withSongNote,
  type SongNote,
  type SongResult,
} from "@/lib/song-notes";
import { freshDeezerPreviewFn, searchSongsFn } from "@/lib/song-search.functions";
import { Avatar, StreakBadge, useNetwork } from "./shell";

function ExplicitBadge({ explicit }: { explicit: boolean }) {
  if (!explicit) return null;
  return (
    <abbr className="song-explicit" title="Explícita">
      E
    </abbr>
  );
}

export function usePlayableUrl(note: SongNote) {
  const fresh = useQuery({
    queryKey: ["deezer-preview", note.trackId],
    queryFn: () => freshDeezerPreviewFn({ data: { trackId: note.trackId } }),
    enabled: note.source === "deezer",
    staleTime: 20 * 60_000,
    refetchInterval: 20 * 60_000,
  });
  return fresh.data ?? note.previewUrl;
}

export type Player = {
  playingKey: string | null;
  progress: number;
  toggle: (key: string, previewUrl: string) => void;
  stop: () => void;
};

export function usePreviewPlayer(): Player {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "none";
    const reset = () => {
      setPlayingKey(null);
      setProgress(0);
    };
    const onTime = () => {
      const limit = Math.min(PREVIEW_SECONDS, audio.duration || PREVIEW_SECONDS);
      setProgress(Math.min(1, audio.currentTime / limit));
      if (audio.currentTime >= PREVIEW_SECONDS) {
        audio.pause();
        reset();
      }
    };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", reset);
    audio.addEventListener("error", reset);
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", reset);
      audio.removeEventListener("error", reset);
      audioRef.current = null;
    };
  }, []);

  function stop() {
    audioRef.current?.pause();
    setPlayingKey(null);
    setProgress(0);
  }

  function toggle(key: string, previewUrl: string) {
    const audio = audioRef.current;
    if (!audio) return;
    if (playingKey === key) return stop();
    audio.pause();
    audio.src = previewUrl;
    audio.currentTime = 0;
    setProgress(0);
    setPlayingKey(key);
    audio.play().catch(() => setPlayingKey(null));
  }

  return { playingKey, progress, toggle, stop };
}

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function Equalizer() {
  return (
    <span className="song-eq" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

function SongNoteCard({
  note,
  profile,
  isMine,
  player,
  now,
  onEdit,
}: {
  note: SongNote;
  profile: Profile;
  isMine: boolean;
  player: Player;
  now: number;
  onEdit?: () => void;
}) {
  const key = `note-${profile.id}`;
  const playing = player.playingKey === key;
  const name = isMine ? "Tú" : profile.username;
  const previewUrl = usePlayableUrl(note);

  return (
    <li className="song-note" data-playing={playing || undefined}>
      <p className="song-note-bubble">{note.caption || note.title}</p>
      <button
        type="button"
        className="song-note-record"
        aria-pressed={playing}
        aria-label={`${playing ? "Pausar" : "Escuchar"} ${note.title} de ${note.artist}, nota de ${name}`}
        onClick={() => player.toggle(key, previewUrl)}
      >
        <span className="song-note-vinyl" aria-hidden="true">
          <img src={note.artwork} alt="" loading="lazy" />
        </span>
        <span className="song-note-sleeve">
          <img src={note.artwork} alt="" loading="lazy" />
          <span className="song-note-play" aria-hidden="true">
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </span>
        </span>
        <span
          className="song-note-progress"
          style={{ transform: `scaleX(${playing ? player.progress : 0})` }}
          aria-hidden="true"
        />
      </button>
      <div className="song-note-meta">
        <strong title={note.title}>
          <ExplicitBadge explicit={note.explicit} />
          {note.title}
        </strong>
        <span title={note.artist}>{note.artist}</span>
      </div>
      <div className="song-note-owner">
        <Avatar profile={profile} size="small" />
        <span>{name}</span>
        <StreakBadge userId={profile.id} />
        {playing ? (
          <span className="song-note-live">
            <Equalizer /> SONANDO
          </span>
        ) : (
          <time dateTime={note.expiresAt} className="song-note-expiry">
            {timeLeft(note.expiresAt, now)}
          </time>
        )}
      </div>
      {isMine && onEdit && (
        <button type="button" className="song-note-edit" onClick={onEdit}>
          CAMBIAR
        </button>
      )}
    </li>
  );
}

export function SongComposer({
  player,
  currentNote,
  onClose,
}: {
  player: Player;
  currentNote: SongNote | null;
  onClose: () => void;
}) {
  const network = useNetwork();
  const qc = useQueryClient();
  const me = network.profiles.find((profile) => profile.id === network.user.id);
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState<SongResult | null>(null);
  const [caption, setCaption] = useState(currentNote?.caption ?? "");
  const [hours, setHours] = useState<number>(24);

  useEffect(() => {
    const id = window.setTimeout(() => setTerm(query.trim()), 350);
    return () => window.clearTimeout(id);
  }, [query]);

  const results = useQuery({
    queryKey: ["song-search", term],
    queryFn: () => searchSongsFn({ data: { term } }),
    enabled: term.length >= 2,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const save = useMutation({
    mutationFn: async (note: SongNote | null) => {
      const { error } = await supabase
        .from("profiles")
        .update({ preferences: withSongNote(me?.preferences, note) })
        .eq("id", network.user.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      player.stop();
      await qc.invalidateQueries({ queryKey: ["network"] });
      onClose();
    },
  });

  return (
    <div className="song-composer" role="region" aria-labelledby="song-composer-title">
      <header>
        <h3 id="song-composer-title">
          <Disc3 size={17} aria-hidden="true" /> Tu canción en el círculo
        </h3>
        <button type="button" className="song-icon-button" onClick={onClose} aria-label="Cerrar">
          <X size={17} />
        </button>
      </header>

      <label className="song-search">
        <Search size={16} aria-hidden="true" />
        <span className="sr-only">Buscar canción o artista</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Busca una canción o artista"
          autoComplete="off"
          maxLength={100}
          autoFocus
        />
        {results.isFetching && <Loader2 size={16} className="song-spin" aria-label="Buscando" />}
      </label>

      {term.length >= 2 && (
        <ul className="song-results" aria-label="Resultados">
          {results.data?.map((song) => {
            const id = songKey(song);
            const key = `search-${id}`;
            const playing = player.playingKey === key;
            const isSelected = selected !== null && songKey(selected) === id;
            return (
              <li key={id} data-selected={isSelected || undefined}>
                <button
                  type="button"
                  className="song-result-preview"
                  aria-label={`${playing ? "Pausar" : "Escuchar"} ${song.title}`}
                  onClick={() => player.toggle(key, song.previewUrl)}
                >
                  <img src={thumbnail(song)} alt="" />
                  <span>{playing ? <Pause size={14} /> : <Play size={14} />}</span>
                </button>
                <button
                  type="button"
                  className="song-result-pick"
                  aria-pressed={isSelected}
                  onClick={() => setSelected(song)}
                >
                  <strong>
                    <ExplicitBadge explicit={song.explicit} />
                    {song.title}
                  </strong>
                  <span>{song.artist}</span>
                </button>
              </li>
            );
          })}
          {results.data?.length === 0 && <li className="song-results-empty">Sin resultados.</li>}
          {results.isError && (
            <li className="song-results-empty">No se pudo conectar con el catálogo.</li>
          )}
        </ul>
      )}

      <div className="song-composer-fields">
        <label className="song-caption">
          <span>QUÉ DICE DE TI</span>
          <input
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            maxLength={CAPTION_MAX}
            placeholder="Escribe una nota (opcional)"
          />
          <small>
            {caption.length}/{CAPTION_MAX}
          </small>
        </label>
        <fieldset className="song-duration">
          <legend>CADUCA EN</legend>
          <div>
            {NOTE_DURATIONS.map((option) => (
              <button
                type="button"
                key={option.hours}
                aria-pressed={hours === option.hours}
                onClick={() => setHours(option.hours)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {save.error && (
        <p className="song-error" role="alert">
          {save.error.message}
        </p>
      )}

      <footer>
        {currentNote && (
          <button
            type="button"
            className="song-remove"
            disabled={save.isPending}
            onClick={() => save.mutate(null)}
          >
            <Trash2 size={15} /> QUITAR MI NOTA
          </button>
        )}
        <button
          type="button"
          className="song-publish"
          disabled={!selected || save.isPending}
          onClick={() => selected && save.mutate(createSongNote(selected, caption, hours))}
        >
          {save.isPending
            ? "PUBLICANDO…"
            : selected
              ? `PUBLICAR · ${selected.title}`
              : "ELIGE UNA CANCIÓN"}
        </button>
      </footer>
    </div>
  );
}

export function SongNotes() {
  const network = useNetwork();
  const player = usePreviewPlayer();
  const now = useNow();
  const [composing, setComposing] = useState(false);

  const notes = network.profiles
    .map((profile) => ({ profile, note: readSongNote(profile.preferences, now) }))
    .filter((entry): entry is { profile: Profile; note: SongNote } => entry.note !== null);
  const mine = notes.find((entry) => entry.profile.id === network.user.id);
  const others = notes
    .filter((entry) => entry.profile.id !== network.user.id)
    .sort((a, b) => Date.parse(b.note.createdAt) - Date.parse(a.note.createdAt));
  const me = network.profiles.find((profile) => profile.id === network.user.id);

  return (
    <section className="song-notes panel" aria-labelledby="song-notes-title">
      <header className="home-module-heading">
        <div>
          <span>NOTAS · {PREVIEW_SECONDS} SEGUNDOS</span>
          <h2 id="song-notes-title">Lo que suena</h2>
        </div>
        {!composing && (
          <button type="button" className="song-add-link" onClick={() => setComposing(true)}>
            {mine ? "CAMBIAR MI CANCIÓN" : "PON TU CANCIÓN"} <Plus size={15} />
          </button>
        )}
      </header>

      <div className="song-waveform" aria-hidden="true">
        {[
          35, 65, 90, 48, 82, 55, 96, 40, 74, 88, 52, 78, 44, 92, 60, 84, 38, 70, 50, 86, 45, 72,
          58, 34,
        ].map((h, i) => (
          <span key={i} style={{ height: `${h}%` }} />
        ))}
      </div>
      <ul className="song-notes-strip" aria-label="Canciones del círculo">
        {mine ? (
          <SongNoteCard
            note={mine.note}
            profile={mine.profile}
            isMine
            player={player}
            now={now}
            onEdit={() => setComposing(true)}
          />
        ) : (
          <li className="song-note song-note-empty">
            <p className="song-note-bubble">¿Qué te representa hoy?</p>
            <button
              type="button"
              className="song-note-record"
              onClick={() => setComposing(true)}
              aria-label="Añadir tu canción"
            >
              <span className="song-note-sleeve">
                <Plus size={26} aria-hidden="true" />
              </span>
            </button>
            <div className="song-note-owner">
              {me && <Avatar profile={me} size="small" />}
              <span>Tu nota</span>
            </div>
          </li>
        )}
        {others.map(({ profile, note }) => (
          <SongNoteCard
            key={profile.id}
            note={note}
            profile={profile}
            isMine={false}
            player={player}
            now={now}
          />
        ))}
        {!others.length && (
          <li className="song-notes-quiet">
            <p>Nadie ha puesto su canción todavía. Sé la primera señal.</p>
          </li>
        )}
      </ul>

      {composing && (
        <SongComposer
          player={player}
          currentNote={mine?.note ?? null}
          onClose={() => setComposing(false)}
        />
      )}
    </section>
  );
}
