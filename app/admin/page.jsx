"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";

const TABS = [
  { id: "members", label: "Membres" },
  { id: "reports", label: "Signalements" },
  { id: "stats", label: "Statistiques" },
  { id: "log", label: "Journal" },
  { id: "admins", label: "Administrateurs" },
];

const btn = {
  padding: "3px 8px", fontSize: 12, cursor: "pointer", borderRadius: 4,
  border: "1px solid #c9bd96", background: "#fff",
};
const btnDanger = { ...btn, borderColor: "#c0392b", color: "#c0392b" };
const badge = (bg, color) => ({
  display: "inline-block", padding: "1px 6px", marginLeft: 4, borderRadius: 8,
  fontSize: 11, background: bg, color,
});
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");
const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "jamais";

export default function AdminPage() {
  const router = useRouter();
  const [state, setState] = useState("loading"); // loading | forbidden | ok
  const [tab, setTab] = useState("members");
  const [notice, setNotice] = useState(null); // { type: "ok" | "error", text }
  const [busy, setBusy] = useState(false);
  const [resetLink, setResetLink] = useState(null); // { username, link }
  const [filter, setFilter] = useState("");
  const [newAdmin, setNewAdmin] = useState("");

  const [members, setMembers] = useState([]);
  const [totals, setTotals] = useState({ pieces: 0, commems: 0 });
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState(null);
  const [log, setLog] = useState([]);
  const [admins, setAdmins] = useState([]);

  const call = useCallback(async (method, pathOrBody) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push("/login");
      return { res: null, data: null };
    }
    const headers = { Authorization: `Bearer ${session.access_token}` };
    const init = { method, headers };
    let url = "/api/admin";
    if (method === "GET") url += `?view=${pathOrBody}`;
    else {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(pathOrBody);
    }
    const res = await fetch(url, init);
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }, [router]);

  const load = useCallback(async (view) => {
    const { res, data } = await call("GET", view);
    if (!res) return;
    if (res.status === 403) { setState("forbidden"); return; }
    if (!res.ok) { setNotice({ type: "error", text: data.error ?? "Erreur de chargement" }); return; }
    setState("ok");
    if (view === "members") { setMembers(data.members); setTotals(data.totals); }
    if (view === "reports") setReports(data.reports);
    if (view === "stats") setStats(data.stats);
    if (view === "log") setLog(data.log);
    if (view === "admins") setAdmins(data.admins);
  }, [call]);

  useEffect(() => { load("members"); }, [load]);
  useEffect(() => { if (state === "ok") load(tab); }, [tab, state, load]);

  async function act(payload, { confirmText, okText } = {}) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setNotice(null);
    const { res, data } = await call("POST", payload);
    setBusy(false);
    if (!res) return;
    if (!res.ok) { setNotice({ type: "error", text: data.error ?? "Erreur" }); return; }
    setNotice({ type: "ok", text: okText ?? "Fait." });
    if (data.link) setResetLink({ username: payload.username ?? "", link: data.link });
    load(tab);
    if (tab !== "members") load("members");
  }

  function rename(m) {
    const suggestion = `membre-${m.id.slice(0, 4)}`;
    const value = window.prompt(
      `Nouveau pseudo pour « ${m.username} » (lettres minuscules, chiffres, - ou _, 3 à 30 caractères).\n` +
      `⚠ Ses liens de partage actuels cesseront de fonctionner.`,
      suggestion
    );
    if (value) act({ action: "rename", userId: m.id, username: value }, { okText: `Pseudo changé en « ${value.trim().toLowerCase()} ».` });
  }

  function remove(m) {
    const typed = window.prompt(
      `Suppression DÉFINITIVE du compte « ${m.username ?? m.email} » : profil et collection effacés, irréversible.\n\n` +
      `Pour confirmer, retapez exactement : ${m.username ?? m.email}`
    );
    if (typed === null) return;
    if (typed !== (m.username ?? m.email)) { setNotice({ type: "error", text: "Confirmation incorrecte : rien n'a été supprimé." }); return; }
    act({ action: "delete", userId: m.id }, { okText: "Compte supprimé." });
  }

  if (state === "loading") return <p>Chargement…</p>;
  if (state === "forbidden") return <p>Accès refusé : cette page est réservée aux administrateurs.</p>;

  const q = filter.trim().toLowerCase();
  const shown = members.filter(
    (m) => !q || (m.username ?? "").includes(q) || (m.email ?? "").toLowerCase().includes(q)
  );
  const openReports = reports.filter((r) => r.status === "open").length;

  return (
    <div>
      <h1>Administration</h1>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{ ...btn, padding: "6px 12px", fontSize: 14, fontWeight: tab === t.id ? 700 : 400,
                     background: tab === t.id ? "var(--bg-header)" : "#fff" }}
          >
            {t.label}{t.id === "reports" && openReports > 0 ? ` (${openReports})` : ""}
          </button>
        ))}
      </div>

      {notice && (
        <p style={{ padding: 8, borderRadius: 6, background: notice.type === "ok" ? "#d9eadb" : "#f3d9d6" }}>
          {notice.text}
        </p>
      )}

      {resetLink && (
        <div style={{ padding: 12, borderRadius: 6, background: "var(--bg-card)", margin: "12px 0" }}>
          <strong>Lien de réinitialisation{resetLink.username ? ` — ${resetLink.username}` : ""}</strong>
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "4px 0" }}>
            À transmettre au membre (à usage unique, durée limitée). Il lui permettra de choisir un nouveau mot de passe.
          </p>
          <input readOnly value={resetLink.link} style={{ width: "100%", fontSize: 12 }} onFocus={(e) => e.target.select()} />
          <div style={{ marginTop: 6, display: "flex", gap: 8 }}>
            <button style={btn} onClick={() => navigator.clipboard?.writeText(resetLink.link)}>Copier</button>
            <button style={btn} onClick={() => setResetLink(null)}>Fermer</button>
          </div>
        </div>
      )}

      {/* ------------------------------ MEMBRES ------------------------------ */}
      {tab === "members" && (
        <>
          <input
            placeholder="Rechercher un pseudo ou un email…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            style={{ padding: 6, width: 280, marginBottom: 8 }}
          />
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "4px 0 8px" }}>
            {shown.length} membre{shown.length > 1 ? "s" : ""}
            {q ? ` (sur ${members.length})` : ""}
          </p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: "left" }}>
                  {["Pseudo", "Email", "Inscrit le", "Dernière connexion", "Sets", "2€ commém.", "Photos 24h", "Actions"].map((h) => (
                    <th key={h} style={{ padding: "6px 10px", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.id} style={{ borderTop: "1px solid #e8dfc0", verticalAlign: "top" }}>
                    <td style={{ padding: "6px 10px", whiteSpace: "nowrap" }}>
                      <strong>{m.username ?? "— (pas de pseudo)"}</strong>
                      {m.isAdmin && <span style={badge("#d6e4f5", "#1d4f8c")}>admin</span>}
                      {m.suspended && <span style={badge("#f3d9d6", "#a33")}>suspendu</span>}
                      {m.hidden && <span style={badge("#eee", "#555")}>masqué</span>}
                      {m.openReports > 0 && <span style={badge("#fde7c4", "#8a5a00")}>{m.openReports} signalement{m.openReports > 1 ? "s" : ""}</span>}
                      {!m.emailConfirmed && <span style={badge("#eee", "#555")}>email non confirmé</span>}
                    </td>
                    <td style={{ padding: "6px 10px" }}>{m.email ?? "—"}</td>
                    <td style={{ padding: "6px 10px", whiteSpace: "nowrap" }}>{fmtDate(m.createdAt)}</td>
                    <td style={{ padding: "6px 10px", whiteSpace: "nowrap" }}>{fmtDateTime(m.lastSignIn)}</td>
                    <td style={{ padding: "6px 10px", whiteSpace: "nowrap" }}>{m.piecesOwned}/{totals.pieces}</td>
                    <td style={{ padding: "6px 10px", whiteSpace: "nowrap" }}>{m.commemsOwned}/{totals.commems}</td>
                    <td style={{ padding: "6px 10px" }}>{m.identifications24h}</td>
                    <td style={{ padding: "6px 10px" }}>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", maxWidth: 360 }}>
                        {!m.isAdmin && m.username && <button disabled={busy} style={btn} onClick={() => rename(m)}>Renommer</button>}
                        {!m.isAdmin && m.username && (
                          <button disabled={busy} style={btn}
                            onClick={() => act({ action: m.hidden ? "unhide" : "hide", userId: m.id },
                              { okText: m.hidden ? "Profil de nouveau visible." : "Profil masqué (pseudo et collection cachés au public)." })}>
                            {m.hidden ? "Réafficher" : "Masquer"}
                          </button>
                        )}
                        {!m.isAdmin && (
                          <button disabled={busy} style={btn}
                            onClick={() => act({ action: m.suspended ? "unsuspend" : "suspend", userId: m.id },
                              { confirmText: m.suspended ? null : `Suspendre « ${m.username ?? m.email} » ? Il ne pourra plus se connecter (réversible).`,
                                okText: m.suspended ? "Compte réactivé." : "Compte suspendu." })}>
                            {m.suspended ? "Réactiver" : "Suspendre"}
                          </button>
                        )}
                        <button disabled={busy} style={btn}
                          onClick={() => act({ action: "reset_link", userId: m.id, username: m.username ?? m.email },
                            { okText: "Lien généré (voir en haut de page)." })}>
                          Lien MDP
                        </button>
                        {!m.isAdmin && <button disabled={busy} style={btnDanger} onClick={() => remove(m)}>Supprimer</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ---------------------------- SIGNALEMENTS ---------------------------- */}
      {tab === "reports" && (
        reports.length === 0 ? <p>Aucun signalement.</p> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {reports.map((r) => (
              <div key={r.id} style={{ background: "var(--bg-card)", borderRadius: "var(--radius)", padding: 12, opacity: r.status === "open" ? 1 : 0.65 }}>
                <div>
                  <strong>{r.reported ?? "membre supprimé"}</strong> — {r.reason}
                  <span style={badge(r.status === "open" ? "#fde7c4" : "#eee", r.status === "open" ? "#8a5a00" : "#555")}>
                    {r.status === "open" ? "ouvert" : r.status === "handled" ? "traité" : "classé sans suite"}
                  </span>
                </div>
                {r.details && <p style={{ margin: "6px 0", fontSize: 14 }}>« {r.details} »</p>}
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  Signalé par {r.reporter ?? "un membre supprimé"} le {fmtDateTime(r.createdAt)}
                </div>
                <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {r.reported && <button style={btn} onClick={() => { setFilter(r.reported); setTab("members"); }}>Voir le membre</button>}
                  {r.status === "open" && (
                    <>
                      <button disabled={busy} style={btn} onClick={() => act({ action: "resolve_report", reportId: r.id, status: "handled" }, { okText: "Signalement marqué comme traité." })}>Traité</button>
                      <button disabled={busy} style={btn} onClick={() => act({ action: "resolve_report", reportId: r.id, status: "dismissed" }, { okText: "Signalement classé sans suite." })}>Sans suite</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* ---------------------------- STATISTIQUES ---------------------------- */}
      {tab === "stats" && stats && (
        <>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {[
              ["Membres", stats.members],
              ["Visibles publiquement", stats.members_visible],
              ["Inscrits (7 jours)", stats.members_7d],
              ["Inscrits (30 jours)", stats.members_30d],
              ["Membres avec au moins 1 pièce", stats.active_collectors],
              ["Coches — sets", stats.ticks_pieces],
              ["Coches — 2€ commémoratives", stats.ticks_commems],
              ["Identifications photo (24 h)", stats.identifications_24h],
              ["Identifications photo (7 j)", stats.identifications_7d],
              ["Photos à relire", stats.identifications_pending],
              ["Signalements ouverts", stats.reports_open],
              ["Commémoratives que personne n'a", stats.coins_nobody_has],
            ].map(([label, value]) => (
              <div key={label} style={{ background: "var(--bg-card)", borderRadius: "var(--radius)", padding: 12, minWidth: 170 }}>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{label}</div>
                <div style={{ fontSize: 24, fontWeight: 700 }}>{value}</div>
              </div>
            ))}
          </div>
          <h2 style={{ marginTop: 24 }}>Commémoratives les plus possédées</h2>
          {stats.top_commemoratives?.length ? (
            <ol>
              {stats.top_commemoratives.map((c) => (
                <li key={c.id}>{c.pays} {c.year} — {c.name} <em>({c.membres} membre{c.membres > 1 ? "s" : ""})</em></li>
              ))}
            </ol>
          ) : <p>Aucune pièce cochée pour l'instant.</p>}
        </>
      )}

      {/* ------------------------------ JOURNAL ------------------------------- */}
      {tab === "log" && (
        log.length === 0 ? <p>Aucune action enregistrée.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: "left" }}>
                  {["Date", "Administrateur", "Action", "Membre concerné", "Détail"].map((h) => (
                    <th key={h} style={{ padding: "6px 10px" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {log.map((l) => (
                  <tr key={l.id} style={{ borderTop: "1px solid #e8dfc0" }}>
                    <td style={{ padding: "6px 10px", whiteSpace: "nowrap" }}>{fmtDateTime(l.created_at)}</td>
                    <td style={{ padding: "6px 10px" }}>{l.admin_username ?? "—"}</td>
                    <td style={{ padding: "6px 10px" }}>{l.action}</td>
                    <td style={{ padding: "6px 10px" }}>{l.target_username ?? "—"}</td>
                    <td style={{ padding: "6px 10px", fontSize: 12 }}>{l.details ? JSON.stringify(l.details) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* --------------------------- ADMINISTRATEURS -------------------------- */}
      {tab === "admins" && (
        <>
          <ul>
            {admins.map((a) => (
              <li key={a.id} style={{ margin: "6px 0" }}>
                <strong>{a.username ?? a.email}</strong> <span style={{ color: "var(--text-muted)", fontSize: 13 }}>
                  — depuis le {fmtDate(a.createdAt)}{a.addedBy ? `, ajouté par ${a.addedBy}` : ""}
                </span>{" "}
                <button disabled={busy} style={btnDanger}
                  onClick={() => act({ action: "remove_admin", userId: a.id },
                    { confirmText: `Retirer les droits administrateur de « ${a.username ?? a.email} » ?`, okText: "Droits retirés." })}>
                  Retirer
                </button>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newAdmin.trim()) return;
              act({ action: "add_admin", username: newAdmin },
                { confirmText: `Donner les droits administrateur à « ${newAdmin.trim()} » ? Il pourra supprimer des comptes.`, okText: "Administrateur ajouté." });
              setNewAdmin("");
            }}
            style={{ display: "flex", gap: 8, marginTop: 12 }}
          >
            <input placeholder="Pseudo du membre à promouvoir" value={newAdmin} onChange={(e) => setNewAdmin(e.target.value)} style={{ padding: 6, width: 260 }} />
            <button type="submit" disabled={busy} style={{ ...btn, padding: "6px 12px", fontSize: 14 }}>Ajouter</button>
          </form>
        </>
      )}
    </div>
  );
}
