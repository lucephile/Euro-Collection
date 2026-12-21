"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";

// Page d'arrivée du lien de réinitialisation généré par l'administrateur :
// Supabase ouvre une session de récupération, on propose alors de choisir
// un nouveau mot de passe.
export default function ResetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    // Laisse le temps au client de lire le jeton dans l'URL avant de conclure
    const t = setTimeout(async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session && window.location.hash.includes("type=recovery")) setReady(true);
      setChecked(true);
    }, 1200);
    return () => { listener.subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);
    if (password.length < 8) return setMessage("Le mot de passe doit contenir au moins 8 caractères.");
    if (password !== confirm) return setMessage("Les deux mots de passe ne correspondent pas.");
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) return setMessage(error.message);
    setMessage("Mot de passe modifié. Redirection…");
    setTimeout(() => router.push("/"), 1500);
  }

  if (!ready) {
    return (
      <div style={{ maxWidth: 420 }}>
        <h1>Nouveau mot de passe</h1>
        <p>{checked ? "Lien invalide ou expiré. Demandez-en un nouveau à l'administrateur." : "Vérification du lien…"}</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 420 }}>
      <h1>Nouveau mot de passe</h1>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <input type="password" placeholder="Nouveau mot de passe (8 caractères min.)" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <input type="password" placeholder="Confirmer le mot de passe" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <button type="submit" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</button>
      </form>
      {message && <p style={{ marginTop: 12 }}>{message}</p>}
    </div>
  );
}
