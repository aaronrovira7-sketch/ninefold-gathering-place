import { networkLabel } from "@/lib/network-labels";
import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Send,
  Plus,
  MessagesSquare,
  Moon,
  ArrowUpRight,
  ImagePlus,
  Trash2,
  LogOut,
  X,
  Search,
  Reply,
  Bookmark,
  Settings,
  Users,
} from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {
  useNetwork,
  Avatar,
  StreakBadge,
  Empty,
  SectionTitle,
  DumpChatsSwitch,
  openMemberProfile,
} from "./shell";
import { useAction, uploadImage, PrivateImage } from "./wall";
import { messageActivityQuery } from "@/lib/network-data";
import { directConversationTitle, findDirectConversation } from "@/lib/direct-chat";

type MessageActivity = {
  id: string;
  conversation_id: string;
  user_id: string;
  created_at: string;
};
export function ChatsPage({ rooms = false }: { rooms?: boolean }) {
  const n = useNetwork();
  const qc = useQueryClient();
  const [active, setActive] = useState("");
  const [create, setCreate] = useState(false);
  const [manage, setManage] = useState(false);
  const [description, setDescription] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [messageSearch, setMessageSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLElement>(null);
  const [typing, setTyping] = useState("");
  const typingRef = useRef<RealtimeChannel | null>(null);
  const lastTyped = useRef(0);
  const action = useAction();
  const conversations = n.conversations
    .filter((c) => (rooms ? c.kind === "room" : c.kind !== "room"))
    .filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
  const current = n.conversations.find((c) => c.id === active);
  const currentTitle = directConversationTitle(
    current,
    n.membership,
    n.profiles,
    n.user.id,
    current?.name ?? "",
  );
  const joined = n.membership.some((m) => m.conversation_id === active && m.user_id === n.user.id);
  const activity = useQuery({ ...messageActivityQuery(), enabled: !rooms });
  const messages = useQuery({
    queryKey: ["messages", active],
    enabled: !!active && joined,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", active)
        .eq("deleted", false)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []).reverse();
    },
    staleTime: 15000,
    refetchOnWindowFocus: false,
  });
  const extras = useQuery({
    queryKey: ["message-extra", active],
    enabled: !!active && joined && messages.data !== undefined,
    queryFn: async () => {
      const messageIds = (messages.data ?? []).map((message) => message.id);
      if (!messageIds.length) return { reactions: [], saved: [] };
      const [r, s] = await Promise.all([
        supabase.from("message_reactions").select("*").in("message_id", messageIds),
        supabase.from("saved_messages").select("*").in("message_id", messageIds),
      ]);
      if (r.error) throw r.error;
      if (s.error) throw s.error;
      return { reactions: r.data ?? [], saved: s.data ?? [] };
    },
    staleTime: 15000,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (rooms) return;
    const channel = supabase
      .channel(`dm-activity-${n.user.id}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const row = payload.new as MessageActivity;
          qc.setQueryData<MessageActivity[]>(["message-activity"], (previous) =>
            [row, ...(previous ?? []).filter((message) => message.id !== row.id)].slice(0, 200),
          );
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [n.user.id, qc, rooms]);
  useEffect(() => {
    if (!active || !joined) return;
    try {
      window.localStorage.setItem(`helvetica-chat-read-${active}`, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    const c = supabase
      .channel(`chat-${active}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${active}`,
        },
        (payload) => {
          const row = payload.new as NonNullable<typeof messages.data>[number];
          qc.setQueryData(["messages", active], (previous: typeof messages.data) => {
            if (previous === undefined) return previous;
            if (previous.some((message) => message.id === row.id)) return previous;
            return [...previous, row];
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${active}`,
        },
        (payload) => {
          const row = payload.new as NonNullable<typeof messages.data>[number];
          qc.setQueryData(["messages", active], (previous: typeof messages.data) =>
            previous?.map((message) => (message.id === row.id ? row : message)),
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "message_reactions" },
        () => qc.invalidateQueries({ queryKey: ["message-extra", active] }),
      )
      .subscribe();
    supabase
      .from("conversation_members")
      .update({ last_read_at: new Date().toISOString() })
      .eq("user_id", n.user.id)
      .eq("conversation_id", active)
      .then(() => {});
    return () => {
      supabase.removeChannel(c);
    };
  }, [active, joined, qc, n.user.id]);
  useEffect(() => {
    if (!active || !joined) return;
    try {
      window.localStorage.setItem(`helvetica-chat-read-${active}`, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel(`typing-${active}`, { config: { private: true } })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload.user !== n.user.id) {
          setTyping("Alguien está escribiendo…");
          clearTimeout(timer);
          timer = setTimeout(() => setTyping(""), 2500);
        }
      })
      .subscribe();
    typingRef.current = channel;
    return () => {
      clearTimeout(timer);
      typingRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [active, joined, n.user.id]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "auto" });
  }, [messages.data]);
  async function newConversation(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const title =
        name.trim() ||
        (selected.length === 1 ? n.profiles.find((p) => p.id === selected[0])?.username : "");
      if (!title) throw new Error("Ponle un nombre a tu conversación.");
      const { data, error } = await supabase.rpc("open_conversation", {
        title,
        member_ids: selected,
        room: rooms,
      });
      if (error) throw error;
      setActive(data);
      setCreate(false);
      setSelected([]);
      setName("");
      await qc.invalidateQueries({ queryKey: ["network"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear.");
    } finally {
      setBusy(false);
    }
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!active || (!text.trim() && !file)) return;
    setBusy(true);
    setError("");
    try {
      const image_path = file ? await uploadImage(file, active, n.user.id) : null;
      const cleanBody = text.trim();
      const { data: sent, error } = await supabase
        .from("messages")
        .insert({
          conversation_id: active,
          user_id: n.user.id,
          body: cleanBody,
          image_path,
          reply_to: reply,
        })
        .select("*")
        .single();
      if (error) throw error;
      qc.setQueryData(["messages", active], (previous: typeof messages.data) =>
        [...(previous ?? []).filter((message) => message.id !== sent.id), sent].sort(
          (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
        ),
      );
      setText("");
      setFile(null);
      setReply(null);
      const pref = n.profiles.find((p) => p.id === n.user.id)?.preferences;
      if (pref && typeof pref === "object" && !Array.isArray(pref) && pref["sound"] === true) {
        const audio = new AudioContext();
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.connect(gain);
        gain.connect(audio.destination);
        osc.frequency.value = 520;
        gain.gain.setValueAtTime(0.02, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
        osc.start();
        osc.stop(audio.currentTime + 0.12);
        osc.onended = () => audio.close();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!rooms && <DumpChatsSwitch />}
      <SectionTitle
        title={rooms ? "TRASNOCHANDO." : "CHATS."}
        description={
          rooms
            ? "Las luces se apagan. Las conversaciones no."
            : "Elige a un miembro del círculo, mira su estado y chatea en privado."
        }
      >
        {rooms && (
          <button className="primary-button compact" onClick={() => setCreate(true)}>
            <Plus size={16} />
            CREAR SALA
          </button>
        )}
      </SectionTitle>
      <div className="chat-layout panel">
        <aside className="conversation-list">
          <div className="chat-search">
            <Search size={14} />
            <input
              aria-label={rooms ? "Buscar salas" : "Buscar miembros"}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={rooms ? "Encuentra tu sala…" : "Buscar miembro…"}
            />
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {!rooms &&
            n.profiles
              .filter(
                (p) =>
                  p.id !== n.user.id &&
                  (p.username.toLowerCase().includes(q.toLowerCase()) ||
                    (p.display_name ?? "").toLowerCase().includes(q.toLowerCase())),
              )
              .map((p) => {
                const directConv = findDirectConversation(
                  n.conversations,
                  n.membership,
                  n.user.id,
                  p.id,
                );
                const online =
                  Boolean(p.last_seen) &&
                  Date.now() - new Date(p.last_seen as string).getTime() < 130000;
                let lastRead = 0;
                if (directConv && typeof window !== "undefined") {
                  try {
                    lastRead = Number(
                      window.localStorage.getItem(`helvetica-chat-read-${directConv.id}`) ?? "0",
                    );
                  } catch {
                    lastRead = 0;
                  }
                }
                const unreadCount = directConv
                  ? (activity.data ?? []).filter(
                      (m) =>
                        m.conversation_id === directConv.id &&
                        m.user_id === p.id &&
                        Date.parse(m.created_at) > lastRead,
                    ).length
                  : 0;
                return (
                  <div
                    key={p.id}
                    className={`conversation-item member-chat-card ${directConv && active === directConv.id ? "active" : ""}`}
                  >
                    <button
                      type="button"
                      className="member-chat-open"
                      disabled={busy}
                      onClick={async () => {
                        setError("");
                        if (directConv) {
                          setActive(directConv.id);
                          try {
                            window.localStorage.setItem(
                              `helvetica-chat-read-${directConv.id}`,
                              String(Date.now()),
                            );
                          } catch {
                            // Ignore
                          }
                          window.setTimeout(
                            () =>
                              threadRef.current?.scrollIntoView({
                                behavior: "smooth",
                                block: "start",
                              }),
                            60,
                          );
                          return;
                        }
                        setBusy(true);
                        try {
                          const { data: convId, error: openError } = await supabase.rpc(
                            "open_conversation",
                            {
                              title: `@${p.username}`,
                              member_ids: [p.id],
                              room: false,
                            },
                          );
                          if (openError) throw openError;
                          await qc.invalidateQueries({ queryKey: ["network"] });
                          setActive(convId);
                          window.setTimeout(
                            () =>
                              threadRef.current?.scrollIntoView({
                                behavior: "smooth",
                                block: "start",
                              }),
                            60,
                          );
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : "No se pudo abrir el chat.",
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <Avatar profile={p} size="small" />
                      <div className="member-chat-meta">
                        <strong>
                          {p.display_name || p.username} <StreakBadge userId={p.id} />
                          {online && <i className="status-dot" title="En línea" />}
                        </strong>
                        <small>{p.status || p.bio || "En el círculo"}</small>
                      </div>
                      {unreadCount > 0 && <b className="chat-unread-pill">{unreadCount}</b>}
                    </button>
                    <button
                      type="button"
                      className="icon-button member-chat-profile-btn"
                      aria-label={`Ver perfil de ${p.username}`}
                      onClick={() => openMemberProfile(p.id)}
                    >
                      <Users size={14} />
                    </button>
                  </div>
                );
              })}
          {rooms &&
            conversations.map((c) => (
              <button
                key={c.id}
                className={`conversation-item ${active === c.id ? "active" : ""}`}
                onClick={() => {
                  setActive(c.id);
                  setError("");
                }}
              >
                {c.kind === "room" ? <Moon size={22} /> : <MessagesSquare size={22} />}
                <span>
                  <b>{c.name}</b>
                  <small>{networkLabel(c.kind)} / PRIVADO</small>
                </span>
                <ArrowUpRight size={14} />
              </button>
            ))}
          {rooms && !conversations.length && (
            <div className="conversation-empty">
              Todavía no hay salas.
              <br />
              Da el primer paso.
            </div>
          )}
        </aside>
        <section className="chat-thread" ref={threadRef}>
          {current ? (
            <>
              <header className="chat-header">
                <div>
                  <h2>{currentTitle}</h2>
                  <p>
                    {n.membership
                      .filter((m) => m.conversation_id === active)
                      .map((m) => n.profiles.find((p) => p.id === m.user_id)?.username)
                      .join(" · ") || "SALA PRIVADA"}
                  </p>
                </div>
                {rooms && current.owner_id === n.user.id && (
                  <button
                    className="icon-button"
                    aria-label="Gestionar sala"
                    onClick={() => {
                      setName(current.name);
                      setDescription(current.description);
                      setManage(true);
                    }}
                  >
                    <Settings size={17} />
                  </button>
                )}
                {rooms && joined && (
                  <button
                    className="icon-button"
                    aria-label="Salir de la sala"
                    onClick={() =>
                      action.mutate(() =>
                        supabase
                          .from("conversation_members")
                          .delete()
                          .eq("conversation_id", active)
                          .eq("user_id", n.user.id),
                      )
                    }
                  >
                    <LogOut size={17} />
                  </button>
                )}
              </header>
              {joined && (
                <div className="thread-toolbar">
                  <Search size={12} />
                  <input
                    aria-label="Buscar mensajes"
                    placeholder="Buscar en esta conversación…"
                    value={messageSearch}
                    onChange={(e) => setMessageSearch(e.target.value)}
                  />
                  <button
                    className={savedOnly ? "selected" : ""}
                    onClick={() => setSavedOnly(!savedOnly)}
                  >
                    <Bookmark size={12} /> {savedOnly ? "TODOS LOS MENSAJES" : "GUARDADOS"}
                  </button>
                </div>
              )}
              {current.description && <p className="room-description">{current.description}</p>}
              {!joined ? (
                <Empty
                  icon={Moon}
                  title="LA PUERTA ESTÁ ABIERTA."
                  detail="Únete a esta sala para ver la conversación."
                />
              ) : (
                <div className="message-scroll" ref={scrollRef}>
                  {messages.isPending ? (
                    <p className="loading-text">Conectando la conversación…</p>
                  ) : messages.error ? (
                    <p role="alert" className="form-error">
                      {messages.error.message}
                    </p>
                  ) : (
                    messages.data
                      ?.filter(
                        (m) =>
                          m.body.toLowerCase().includes(messageSearch.toLowerCase()) &&
                          (!savedOnly || extras.data?.saved.some((s) => s.message_id === m.id)),
                      )
                      .map((m) => (
                        <div
                          key={m.id}
                          className={`message ${m.user_id === n.user.id ? "mine" : ""}`}
                        >
                          <Avatar
                            size="small"
                            profile={n.profiles.find((p) => p.id === m.user_id)}
                          />
                          <div>
                            <span className="message-author">
                              {n.profiles.find((p) => p.id === m.user_id)?.username}{" "}
                              <small>
                                {new Date(m.created_at).toLocaleTimeString("es-ES", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </small>
                            </span>
                            {m.reply_to && (
                              <blockquote>
                                {messages.data.find((x) => x.id === m.reply_to)?.body ||
                                  "Respuesta a una imagen"}
                              </blockquote>
                            )}
                            {m.body && <p>{m.body}</p>}
                            {m.image_path && <PrivateImage path={m.image_path} />}
                            {extras.data?.reactions.some((r) => r.message_id === m.id) && (
                              <p className="h-givers">
                                <b className="h-mark">H</b> de{" "}
                                {extras.data.reactions
                                  .filter((r) => r.message_id === m.id)
                                  .map(
                                    (r) =>
                                      `@${n.profiles.find((p) => p.id === r.user_id)?.username ?? "alguien"}`,
                                  )
                                  .join(", ")}
                              </p>
                            )}
                            <div className="message-actions">
                              <button
                                aria-label="Dar H al mensaje"
                                title={extras.data?.reactions
                                  .filter((r) => r.message_id === m.id)
                                  .map((r) => n.profiles.find((p) => p.id === r.user_id)?.username)
                                  .join(", ")}
                                onClick={async () => {
                                  const liked = extras.data?.reactions.some(
                                    (r) => r.message_id === m.id && r.user_id === n.user.id,
                                  );
                                  const r = liked
                                    ? await supabase
                                        .from("message_reactions")
                                        .delete()
                                        .eq("message_id", m.id)
                                        .eq("user_id", n.user.id)
                                    : await supabase.from("message_reactions").insert({
                                        message_id: m.id,
                                        user_id: n.user.id,
                                        emoji: "♥",
                                      });
                                  if (r.error) setError(r.error.message);
                                  await qc.invalidateQueries({
                                    queryKey: ["message-extra", active],
                                  });
                                }}
                              >
                                <b className="h-mark">H</b>
                                {extras.data?.reactions.filter((r) => r.message_id === m.id)
                                  .length || ""}
                              </button>
                              <button
                                aria-label="Guardar mensaje"
                                onClick={async () => {
                                  const saved = extras.data?.saved.some(
                                    (s) => s.message_id === m.id,
                                  );
                                  const r = saved
                                    ? await supabase
                                        .from("saved_messages")
                                        .delete()
                                        .eq("message_id", m.id)
                                        .eq("user_id", n.user.id)
                                    : await supabase
                                        .from("saved_messages")
                                        .insert({ message_id: m.id, user_id: n.user.id });
                                  if (r.error) setError(r.error.message);
                                  await qc.invalidateQueries({
                                    queryKey: ["message-extra", active],
                                  });
                                }}
                              >
                                <Bookmark
                                  size={12}
                                  fill={
                                    extras.data?.saved.some((s) => s.message_id === m.id)
                                      ? "currentColor"
                                      : "none"
                                  }
                                />
                              </button>
                              <button
                                aria-label="Responder al mensaje"
                                onClick={() => setReply(m.id)}
                              >
                                <Reply size={12} />
                              </button>
                              {m.user_id === n.user.id && (
                                <button
                                  aria-label="Eliminar tu mensaje"
                                  onClick={async () => {
                                    const { error } = await supabase
                                      .from("messages")
                                      .update({ deleted: true })
                                      .eq("id", m.id);
                                    if (error) setError(error.message);
                                    else
                                      await qc.invalidateQueries({
                                        queryKey: ["messages", active],
                                      });
                                  }}
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                  )}
                  {!messages.isPending && !messages.data?.length && (
                    <Empty
                      title="SOLO ENTRE NOSOTROS."
                      detail="Da el primer paso. Nadie más escucha."
                    />
                  )}
                </div>
              )}
              {typing && <p className="typing-indicator">{typing}</p>}
              {joined ? (
                <form className="message-form" onSubmit={send}>
                  {reply && (
                    <div className="reply-label">
                      Respondiendo a:{" "}
                      {messages.data?.find((m) => m.id === reply)?.body.slice(0, 80)}
                      <button
                        type="button"
                        aria-label="Cancelar respuesta"
                        onClick={() => setReply(null)}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                  {file && (
                    <div className="file-label">
                      {file.name}
                      <button
                        type="button"
                        aria-label="Quitar imagen adjunta"
                        onClick={() => setFile(null)}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                  <div>
                    <input
                      type="file"
                      ref={fileRef}
                      hidden
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Adjuntar imagen"
                      onClick={() => fileRef.current?.click()}
                    >
                      <ImagePlus size={18} />
                    </button>
                    <input
                      aria-label="Tu mensaje"
                      value={text}
                      onChange={(e) => {
                        setText(e.target.value);
                        if (Date.now() - lastTyped.current > 1000) {
                          lastTyped.current = Date.now();
                          typingRef.current?.send({
                            type: "broadcast",
                            event: "typing",
                            payload: { user: n.user.id },
                          });
                        }
                      }}
                      placeholder="Que quede entre nosotros…"
                      maxLength={4000}
                    />
                    <button
                      className="send-button"
                      aria-label="Enviar mensaje"
                      disabled={busy || (!text.trim() && !file)}
                    >
                      <Send size={18} />
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  className="primary-button join-button"
                  onClick={() =>
                    action.mutate(() =>
                      supabase
                        .from("conversation_members")
                        .insert({ conversation_id: active, user_id: n.user.id }),
                    )
                  }
                >
                  ENTRAR EN LA SALA <ArrowUpRight size={16} />
                </button>
              )}
              {error && (
                <p role="alert" className="form-error">
                  {error}
                </p>
              )}
              {action.error && (
                <p className="form-error" role="alert">
                  {action.error.message}
                </p>
              )}
            </>
          ) : (
            <div className="chat-placeholder">
              <span className="section-code">[ PRIVADA POR NATURALEZA ]</span>
              <h3>
                {rooms ? (
                  <>
                    LA NOCHE
                    <br />
                    ES NUESTRA.
                  </>
                ) : (
                  <>
                    SIN PÚBLICO.
                    <br />
                    SOLO TÚ.
                  </>
                )}
              </h3>
              <p>
                {rooms
                  ? "Crea una sala. Que empiecen las historias de madrugada."
                  : "Elige una conversación o empieza una nueva."}
              </p>
              {rooms ? <Moon size={65} /> : <MessagesSquare size={65} />}
            </div>
          )}
        </section>
      </div>
      {manage && current && (
        <div className="modal-backdrop">
          <section className="search-modal" role="dialog" aria-label="Gestionar sala">
            <div className="modal-heading">
              <h2>TU SALA. TU CÍRCULO.</h2>
              <button
                className="icon-button"
                aria-label="Cerrar ajustes de sala"
                onClick={() => setManage(false)}
              >
                <X size={18} />
              </button>
            </div>
            <label className="field-label">NOMBRE DE LA SALA</label>
            <input
              aria-label="Nombre de la sala"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
            />
            <label className="field-label">DESCRIPCIÓN</label>
            <input
              aria-label="Descripción de la sala"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
            />
            <button
              className="primary-button compact"
              disabled={!name.trim() || action.isPending}
              onClick={() =>
                action.mutate(
                  () =>
                    supabase
                      .from("conversations")
                      .update({ name: name.trim(), description: description.trim() })
                      .eq("id", current.id),
                  { onSuccess: () => setManage(false) },
                )
              }
            >
              GUARDAR SALA
              <ArrowUpRight size={14} />
            </button>
            <div className="member-picker">
              {n.profiles
                .filter((p) => p.id !== n.user.id)
                .map((p) => (
                  <label key={p.id}>
                    <Avatar profile={p} size="small" />
                    <span>{p.username}</span>
                    <input
                      type="checkbox"
                      aria-label={`Miembro de la sala ${p.username}`}
                      checked={n.membership.some(
                        (m) => m.conversation_id === active && m.user_id === p.id,
                      )}
                      onChange={(e) =>
                        action.mutate(() =>
                          supabase.rpc("manage_room", {
                            room_id: active,
                            member_id: p.id,
                            remove_member: !e.target.checked,
                          }),
                        )
                      }
                    />
                  </label>
                ))}
            </div>
            {action.error && (
              <p className="form-error" role="alert">
                {action.error.message}
              </p>
            )}
          </section>
        </div>
      )}
      {create && (
        <div className="modal-backdrop">
          <form
            className="search-modal"
            role="dialog"
            aria-label="Crear conversación"
            onSubmit={newConversation}
          >
            <div className="modal-heading">
              <h2>{rooms ? "UNA NUEVA SALA NOCTURNA." : "¿QUIÉN ESTÁ DENTRO?"}</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Cerrar creación de conversación"
                onClick={() => setCreate(false)}
              >
                <X size={18} />
              </button>
            </div>
            <label className="field-label">
              {rooms ? "NOMBRE DE LA SALA" : "NOMBRE DE LA CONVERSACIÓN (OPCIONAL CON UN MIEMBRO)"}
            </label>
            <input
              aria-label="Nombre de la conversación"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder={rooms ? "Ponle nombre a tu sala" : "Solo entre…"}
              required={rooms}
            />
            <div className="member-picker">
              {n.profiles
                .filter((p) => p.id !== n.user.id)
                .map((p) => (
                  <label key={p.id}>
                    <Avatar profile={p} size="small" />
                    <span>{p.username}</span>
                    <input
                      type="checkbox"
                      aria-label={`Incluir a ${p.username}`}
                      checked={selected.includes(p.id)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, p.id]
                            : selected.filter((id) => id !== p.id),
                        )
                      }
                    />
                  </label>
                ))}
            </div>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <button className="primary-button" disabled={busy || (!rooms && !selected.length)}>
              {busy ? "CREANDO…" : rooms ? "ABRIR LA SALA" : "INICIAR CONVERSACIÓN"}
              <ArrowUpRight size={16} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
