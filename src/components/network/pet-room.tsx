import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/lib/image-compress";
import { uploadIssue } from "@/lib/dump";
import { useNetwork } from "./shell";

const SLOTS = 6;
type Poster = { id: string; user_id: string; image_path: string; created_at: string };

function usePosters() {
  return useQuery({
    queryKey: ["pet-posters"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pet_posters")
        .select("id,user_id,image_path,created_at")
        .order("created_at", { ascending: false })
        .limit(SLOTS);
      if (error) return null;
      const rows = (data ?? []) as Poster[];
      const urls: Record<string, string> = {};
      if (rows.length) {
        const { data: signed } = await supabase.storage.from("network-media").createSignedUrls(
          rows.map((r) => r.image_path),
          3600,
        );
        (signed ?? []).forEach((x) => {
          if (x.path && x.signedUrl) urls[x.path] = x.signedUrl;
        });
      }
      return { rows, urls };
    },
  });
}

const tilt = (id: string, i: number) => {
  let h = i * 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 997;
  return (h % 9) - 4;
};

/** Habitación de la mascota: pared con pósters que sube el círculo y suelo donde está ella. */
export function PetPosters() {
  const n = useNetwork();
  const qc = useQueryClient();
  const q = usePosters();
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const add = useMutation({
    mutationFn: async (file: File) => {
      const issue = uploadIssue(file.type, file.size);
      if (issue) throw new Error(issue);
      const img = await compressImage(file, 720, 0.78);
      const bytes = await img.arrayBuffer();
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const path = `wall/${n.user.id}/poster/${hash}.${img.type.split("/")[1] ?? "jpg"}`;
      const up = await supabase.storage
        .from("network-media")
        .upload(path, img, { upsert: true, contentType: img.type });
      if (up.error) throw new Error("No se pudo subir el póster.");
      const { error } = await supabase.from("pet_posters").insert({ image_path: path });
      if (error) throw new Error("Falta activar los pósters en la base de datos.");
    },
    onSuccess: async () => {
      setMsg("¡Póster colgado!");
      await qc.invalidateQueries({ queryKey: ["pet-posters"] });
    },
    onError: (e: Error) => setMsg(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("pet_posters").delete().eq("id", id);
      if (error) throw new Error("No se pudo quitar.");
    },
    onSuccess: async () => {
      setOpen(null);
      await qc.invalidateQueries({ queryKey: ["pet-posters"] });
    },
    onError: (e: Error) => setMsg(e.message),
  });
  const rows = q.data?.rows ?? [];
  const urls = q.data?.urls ?? {};
  const active = rows.find((r) => r.id === open);

  return (
    <>
      <div className="pet-wall">
        {rows.map((r, i) => (
          <button
            key={r.id}
            type="button"
            className="pet-poster"
            style={{ ["--tilt" as string]: `${tilt(r.id, i)}deg` }}
            onClick={() => setOpen(r.id)}
            aria-label="Ver póster"
          >
            {urls[r.image_path] && (
              <img src={urls[r.image_path]} alt="" decoding="async" loading="lazy" />
            )}
          </button>
        ))}
        {q.data !== null && (
          <button
            type="button"
            className="pet-poster pet-poster-add"
            onClick={() => input.current?.click()}
            disabled={add.isPending}
          >
            <ImagePlus size={20} />
            <small>
              {add.isPending ? "Subiendo…" : rows.length ? "Añadir" : "Cuelga un póster"}
            </small>
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) add.mutate(f);
          }}
        />
      </div>
      {msg && <p className="pet-room-msg">{msg}</p>}
      {active && (
        <div
          className="pet-poster-view"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(null)}
        >
          {urls[active.image_path] && <img src={urls[active.image_path]} alt="Póster" />}
          <div className="pet-poster-actions" onClick={(e) => e.stopPropagation()}>
            {active.user_id === n.user.id && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => del.mutate(active.id)}
              >
                QUITAR
              </button>
            )}
            <button type="button" className="primary-button" onClick={() => setOpen(null)}>
              <X size={16} /> CERRAR
            </button>
          </div>
        </div>
      )}
    </>
  );
}
