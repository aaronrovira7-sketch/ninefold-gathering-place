import { useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, ShieldCheck, Lock, LogOut, ImagePlus, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { passwordIssue } from "@/lib/network";
import { useNetwork, SectionTitle, Avatar } from "./shell";
import { uploadImage } from "./wall";
export function SettingsPage() {
  const n = useNetwork();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(me?.display_name ?? "");
  const [bio, setBio] = useState(me?.bio ?? "");
  const [status, setStatus] = useState(me?.status ?? "");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const prefs = me?.preferences;
  const pref = (key: string) =>
    prefs && typeof prefs === "object" && !Array.isArray(prefs) ? prefs[key] !== false : true;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: name.trim(), bio: bio.trim(), status: status.trim() })
      .eq("id", n.user.id);
    if (error) setError(error.message);
    else {
      setMessage("Your identity has been updated.");
      await qc.invalidateQueries({ queryKey: ["network"] });
    }
    setBusy(false);
  }
  async function change(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const issue = passwordIssue(password, confirm);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password, current_password: current });
    if (error) setError(error.message);
    else {
      setMessage("Password changed. Your new password is now the only valid one.");
      setCurrent("");
      setPassword("");
      setConfirm("");
    }
    setBusy(false);
  }
  async function avatar(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const path = await uploadImage(file, "avatars", n.user.id);
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_path: path })
        .eq("id", n.user.id);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["network"] });
      setMessage("Your avatar has been updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to upload avatar.");
    } finally {
      setBusy(false);
    }
  }
  async function toggle(key: string) {
    const existing = prefs && typeof prefs === "object" && !Array.isArray(prefs) ? prefs : {};
    const { error } = await supabase
      .from("profiles")
      .update({ preferences: { ...existing, [key]: !pref(key) } })
      .eq("id", n.user.id);
    if (key === "presence" && pref(key))
      await supabase.from("profiles").update({ last_seen: null }).eq("id", n.user.id);
    if (error) setError(error.message);
    else await qc.invalidateQueries({ queryKey: ["network"] });
  }
  async function logout() {
    await supabase.from("profiles").update({ last_seen: null }).eq("id", n.user.id);
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut({ scope: "global" });
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <>
      <SectionTitle title="YOUR RULES." description="Your identity. Your privacy. Your way in." />
      {error && (
        <div role="alert" className="form-error">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="success-message">
          <Check size={15} />
          {message}
        </div>
      )}
      <div className="settings-grid">
        <form className="panel settings-card" onSubmit={save}>
          <h2>01 / YOUR IDENTITY</h2>
          <div className="avatar-setting">
            <Avatar profile={me} size="large" />
            <div>
              <b>@{me?.username}</b>
              <button
                className="text-button"
                type="button"
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus size={13} /> CHANGE AVATAR
              </button>
              <input
                ref={fileRef}
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => avatar(e.target.files?.[0])}
              />
            </div>
          </div>
          <label htmlFor="display-name">DISPLAY NAME</label>
          <input
            id="display-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
          />
          <label htmlFor="bio">BIOGRAPHY</label>
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Tell the circle a little about yourself."
          />
          <label htmlFor="custom-status">YOUR STATUS</label>
          <input
            id="custom-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            maxLength={100}
            placeholder="What’s your mood?"
          />
          <button className="primary-button compact" disabled={busy}>
            SAVE MY IDENTITY
            <ArrowUpRight size={15} />
          </button>
        </form>
        <div>
          <form className="panel settings-card" onSubmit={change}>
            <h2>02 / SECURITY & PASSWORD</h2>
            <p className="settings-description">
              <ShieldCheck size={15} /> Only you can change your way in.
            </p>
            <label htmlFor="current-password">CURRENT PASSWORD</label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
            />
            <label htmlFor="new-password">NEW PASSWORD</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={128}
              required
            />
            <label htmlFor="confirm-password">CONFIRM NEW PASSWORD</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
            <button className="primary-button compact" disabled={busy}>
              CHANGE PASSWORD
              <Lock size={14} />
            </button>
            <p className="settings-description">
              Username-only accounts have no email recovery. Keep your password safe.
            </p>
          </form>
          <section className="panel settings-card preferences">
            <h2>03 / PRIVACY & PREFERENCES</h2>
            {[
              {
                key: "presence",
                label: "Show my online status",
                detail: "Let the circle know when you’re here.",
              },
              {
                key: "notifications",
                label: "Notification indicators",
                detail: "Show unread activity in your navigation.",
              },
              {
                key: "sound",
                label: "Message sounds",
                detail: "Optional feedback when you send a message.",
              },
            ].map((p) => (
              <label key={p.key}>
                <div>
                  <b>{p.label}</b>
                  <p>{p.detail}</p>
                </div>
                <input type="checkbox" checked={pref(p.key)} onChange={() => toggle(p.key)} />
              </label>
            ))}
            <label htmlFor="appearance">
              <div>
                <b>Appearance</b>
                <p>Dark by design. Choose your contrast.</p>
              </div>
              <select
                id="appearance"
                value={
                  prefs &&
                  typeof prefs === "object" &&
                  !Array.isArray(prefs) &&
                  prefs["theme"] === "contrast"
                    ? "contrast"
                    : "underground"
                }
                disabled={busy}
                onChange={async (e) => {
                  setBusy(true);
                  setMessage("");
                  const existing =
                    prefs && typeof prefs === "object" && !Array.isArray(prefs) ? prefs : {};
                  const { error } = await supabase
                    .from("profiles")
                    .update({ preferences: { ...existing, theme: e.target.value } })
                    .eq("id", n.user.id);
                  if (error) setError(error.message);
                  else {
                    await qc.invalidateQueries({ queryKey: ["network"] });
                    setMessage("Your appearance has been saved.");
                  }
                  setBusy(false);
                }}
              >
                <option value="underground">THE UNDERGROUND</option>
                <option value="contrast">HIGH CONTRAST</option>
              </select>
            </label>
          </section>
          {n.roles.some((r) => r.role === "moderator") && (
            <section className="panel settings-card">
              <h2>MODERATION / PROTECTED ACCESS</h2>
              <p className="settings-description">
                Only your moderator account can see anonymous authors. Private messages remain
                participant-only.
              </p>
              {n.posts.map((p) => (
                <div className="moderation-row" key={p.id}>
                  <p>{p.body}</p>
                  <b>
                    AUTHOR:{" "}
                    {
                      n.profiles.find(
                        (x) => x.id === n.owners.find((o) => o.post_id === p.id)?.user_id,
                      )?.username
                    }
                  </b>
                  <button
                    className="text-button danger"
                    onClick={async () => {
                      await supabase.from("posts").update({ deleted: true }).eq("id", p.id);
                      await qc.invalidateQueries({ queryKey: ["network"] });
                    }}
                  >
                    {p.anonymous ? "REMOVE CONFESSION" : "REMOVE POST"}
                  </button>
                </div>
              ))}
            </section>
          )}
          <section className="panel settings-card">
            <h2>04 / SESSIONS</h2>
            <p className="settings-description">
              Close your sessions on every device. Active tokens may remain valid until their next
              refresh.
            </p>
            <button className="text-button danger" onClick={logout}>
              <LogOut size={14} /> SIGN OUT EVERYWHERE
            </button>
          </section>
        </div>
      </div>
    </>
  );
}
