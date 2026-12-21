"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabaseClient";
import { getProfileByUsername } from "../lib/collectionData";

const REASONS = ["Pseudo offensant", "Contenu ou comportement inapproprié", "Autre"];

// Lien "Signaler ce profil" des pages publiques de collection.
export default function ReportButton({ username }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function start() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return router.push("/login");
    setOpen(true);
  }

  async function submit() {
    setBusy(true);
    setMsg(null);
    const { data: { user } } = await supabase.auth.getUser();
    const profile = await getProfileByUsername(username);
    if (!user || !profile) { setBusy(false); return setMsg("Profil introuvable."); }
    if (profile.user_id === user.id) { setBusy(false); return setMsg("Vous ne pouvez pas signaler votre propre profil."); }

    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id,
      reported_user_id: profile.user_id,
      reported_username: username,
      reason,
      details: details.trim() || null,
    });
    setBusy(false);
    if (error) {
      return setMsg(error.code === "23505"
        ? "Vous avez déjà signalé ce profil : il est en cours d'examen."
        : "Impossible d'envoyer le signalement pour le moment.");
    }
    setMsg("Merci, votre signalement a été transmis à l'administrateur.");
    setOpen(false);
  }

  return (
    <div style={{ fontSize: 13, margin: "4px 0 12px" }}>
      {!open && (
        <button onClick={start} style={{ background: "none", border: "none", padding: 0, color: "var(--text-muted)", textDecoration: "underline", cursor: "pointer", fontSize: 13 }}>
          Signaler ce profil
        </button>
      )}
      {open && (
        <div style={{ background: "var(--bg-card)", borderRadius: "var(--radius)", padding: 12, maxWidth: 420 }}>
          <label>Motif :{" "}
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <textarea
            placeholder="Précisions (facultatif)"
            value={details}
            maxLength={500}
            onChange={(e) => setDetails(e.target.value)}
            style={{ display: "block", width: "100%", marginTop: 8, minHeight: 60 }}
          />
          <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
            <button onClick={submit} disabled={busy}>{busy ? "Envoi…" : "Envoyer le signalement"}</button>
            <button onClick={() => setOpen(false)}>Annuler</button>
          </div>
        </div>
      )}
      {msg && <p style={{ margin: "6px 0 0" }}>{msg}</p>}
    </div>
  );
}
