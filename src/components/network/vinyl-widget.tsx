import { useState } from "react";
import { Pause, Play, ChevronDown, ChevronUp } from "lucide-react";
import { readSongNote, songKey, thumbnail, type SongNote } from "@/lib/song-notes";
import type { Profile } from "@/lib/network";
import { useNetwork } from "./shell";
import { usePlayableUrl, usePreviewPlayer } from "./song-notes";

function Deck({ note, owner }: { note: SongNote; owner: Profile }) {
  const player = usePreviewPlayer();
  const url = usePlayableUrl(note);
  const key = songKey(note);
  const playing = player.playingKey === key;
  return (
    <div className="neo-vinyl-body">
      <div className="neo-vinyl-info">
        <b>{note.title}</b>
        <span>
          {note.artist} · @{owner.username}
        </span>
      </div>
      <button
        type="button"
        className="neo-btn neo-vinyl-play"
        aria-label={playing ? "Pausar" : "Reproducir"}
        onClick={() => player.toggle(key, url)}
      >
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <span className="neo-vinyl-bar" aria-hidden="true">
        <i style={{ width: `${Math.round((playing ? player.progress : 0) * 100)}%` }} />
      </span>
    </div>
  );
}

export function VinylWidget({ compact = false }: { compact?: boolean }) {
  const network = useNetwork();
  const [open, setOpen] = useState(!compact);
  const now = Date.now();
  const entry = network.profiles
    .map((profile) => ({ profile, note: readSongNote(profile.preferences, now) }))
    .filter((e): e is { profile: Profile; note: SongNote } => e.note !== null)
    .sort((a, b) => Date.parse(b.note.createdAt) - Date.parse(a.note.createdAt))[0];
  const art = entry ? thumbnail(entry.note) : undefined;
  return (
    <section className={"neo-vinyl" + (compact ? " neo-vinyl-compact" : "")} data-open={open || undefined} aria-label="Música">
      <button
        type="button"
        className="neo-vinyl-head"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span
          className="neo-disc"
          data-spin={entry ? "" : undefined}
          style={art ? { backgroundImage: `url(${art})` } : undefined}
        />
        <span className="neo-vinyl-title">{entry ? "Lo que suena" : "Sin música hoy"}</span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {open && entry && <Deck key={songKey(entry.note)} note={entry.note} owner={entry.profile} />}
      {open && !entry && <p className="neo-vinyl-empty">Nadie ha puesto canción todavía.</p>}
    </section>
  );
}
