import { requireAdmin, listAllUsers, logAction } from "../../../lib/adminServer";

const USERNAME_RE = /^[a-z0-9_-]{3,30}$/;
const BAN_FOREVER = "876000h"; // ~100 ans : suspension jusqu'à levée manuelle

function fail(message, status = 400) {
  return Response.json({ error: message }, { status });
}
function must(res) {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/* ------------------------------ LECTURES ------------------------------ */

async function getMembers(sb) {
  const [users, profilesRes, statsRes, adminsRes, reportsRes, piecesRes, commemsRes] = await Promise.all([
    listAllUsers(sb),
    sb.from("profiles").select("user_id, username, is_public, moderation_hidden, created_at").range(0, 4999),
    sb.rpc("admin_member_stats"),
    sb.from("admins").select("user_id"),
    sb.from("reports").select("reported_user_id").eq("status", "open"),
    sb.from("pieces").select("id", { count: "exact", head: true }),
    sb.from("commemorative_coins").select("id", { count: "exact", head: true }),
  ]);
  const profiles = must(profilesRes) ?? [];
  const stats = must(statsRes) ?? [];
  const admins = new Set((must(adminsRes) ?? []).map((a) => a.user_id));
  const openReports = {};
  (must(reportsRes) ?? []).forEach((r) => {
    if (r.reported_user_id) openReports[r.reported_user_id] = (openReports[r.reported_user_id] ?? 0) + 1;
  });
  const profileById = Object.fromEntries(profiles.map((p) => [p.user_id, p]));
  const statById = Object.fromEntries(stats.map((s) => [s.user_id, s]));
  const now = Date.now();

  const members = users.map((u) => {
    const p = profileById[u.id];
    const s = statById[u.id];
    return {
      id: u.id,
      email: u.email ?? null,
      username: p?.username ?? null,
      isPublic: p ? p.is_public : null,
      hidden: p ? p.moderation_hidden : false,
      createdAt: u.created_at,
      lastSignIn: u.last_sign_in_at ?? null,
      suspended: !!u.banned_until && new Date(u.banned_until).getTime() > now,
      emailConfirmed: !!u.email_confirmed_at,
      isAdmin: admins.has(u.id),
      piecesOwned: s?.pieces_owned ?? 0,
      commemsOwned: s?.commems_owned ?? 0,
      identifications24h: s?.identifications_24h ?? 0,
      openReports: openReports[u.id] ?? 0,
    };
  });
  members.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return { members, totals: { pieces: piecesRes.count ?? 0, commems: commemsRes.count ?? 0 } };
}

async function getAdmins(sb) {
  const [rows, users, profiles] = await Promise.all([
    sb.from("admins").select("user_id, created_at, added_by").then(must),
    listAllUsers(sb),
    sb.from("profiles").select("user_id, username").range(0, 4999).then(must),
  ]);
  const emailById = Object.fromEntries(users.map((u) => [u.id, u.email]));
  const nameById = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p.username]));
  return {
    admins: (rows ?? []).map((a) => ({
      id: a.user_id,
      username: nameById[a.user_id] ?? null,
      email: emailById[a.user_id] ?? null,
      createdAt: a.created_at,
      addedBy: a.added_by ? nameById[a.added_by] ?? null : null,
    })),
  };
}

async function getReports(sb) {
  const rows = must(await sb.from("reports").select("*").order("created_at", { ascending: false }).limit(200)) ?? [];
  const ids = [...new Set(rows.flatMap((r) => [r.reporter_id, r.reported_user_id]).filter(Boolean))];
  let names = {};
  if (ids.length) {
    const profs = must(await sb.from("profiles").select("user_id, username").in("user_id", ids)) ?? [];
    names = Object.fromEntries(profs.map((p) => [p.user_id, p.username]));
  }
  return {
    reports: rows.map((r) => ({
      id: r.id,
      reason: r.reason,
      details: r.details,
      status: r.status,
      createdAt: r.created_at,
      reporter: names[r.reporter_id] ?? null,
      reportedId: r.reported_user_id,
      reported: names[r.reported_user_id] ?? r.reported_username ?? null,
    })),
  };
}

export async function GET(request) {
  const ctx = await requireAdmin(request);
  if (ctx.response) return ctx.response;
  const { sb } = ctx;
  const view = new URL(request.url).searchParams.get("view") || "members";
  try {
    if (view === "members") return Response.json(await getMembers(sb));
    if (view === "admins") return Response.json(await getAdmins(sb));
    if (view === "reports") return Response.json(await getReports(sb));
    if (view === "stats") return Response.json({ stats: must(await sb.rpc("admin_site_stats")) });
    if (view === "log") {
      const rows = must(await sb.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(200));
      return Response.json({ log: rows ?? [] });
    }
    return fail("Vue inconnue");
  } catch (e) {
    return fail(String(e?.message ?? e), 500);
  }
}

/* ------------------------------- ACTIONS ------------------------------ */

async function loadTarget(sb, userId) {
  if (!userId) return null;
  const [{ data: prof }, { data: adminRow }] = await Promise.all([
    sb.from("profiles").select("username").eq("user_id", userId).maybeSingle(),
    sb.from("admins").select("user_id").eq("user_id", userId).maybeSingle(),
  ]);
  return { id: userId, username: prof?.username ?? null, isAdmin: !!adminRow };
}

export async function POST(request) {
  const ctx = await requireAdmin(request);
  if (ctx.response) return ctx.response;
  const { sb, admin } = ctx;

  let body;
  try { body = await request.json(); } catch { return fail("Requête invalide"); }
  const { action } = body ?? {};

  try {
    /* ---- Signalements & administrateurs : pas de membre ciblé ---- */
    if (action === "resolve_report") {
      const status = body.status === "dismissed" ? "dismissed" : "handled";
      const { data, error } = await sb.from("reports")
        .update({ status, handled_by: admin.id, handled_at: new Date().toISOString() })
        .eq("id", body.reportId).select("reported_username");
      if (error) return fail(error.message, 500);
      if (!data?.length) return fail("Signalement introuvable", 404);
      await logAction(sb, admin, `report_${status}`, { id: null, username: data[0].reported_username }, { reportId: body.reportId });
      return Response.json({ ok: true });
    }

    if (action === "add_admin") {
      const username = String(body.username ?? "").trim().toLowerCase();
      const { data: prof } = await sb.from("profiles").select("user_id, username").eq("username", username).maybeSingle();
      if (!prof) return fail(`Aucun membre avec le pseudo « ${username} »`, 404);
      const { error } = await sb.from("admins").upsert({ user_id: prof.user_id, added_by: admin.id });
      if (error) return fail(error.message, 500);
      await logAction(sb, admin, "add_admin", { id: prof.user_id, username: prof.username });
      return Response.json({ ok: true });
    }

    if (action === "remove_admin") {
      const target = await loadTarget(sb, body.userId);
      if (!target?.isAdmin) return fail("Ce compte n'est pas administrateur", 404);
      const { count } = await sb.from("admins").select("user_id", { count: "exact", head: true });
      if ((count ?? 0) <= 1) return fail("Impossible : il doit rester au moins un administrateur.");
      const { error } = await sb.from("admins").delete().eq("user_id", target.id);
      if (error) return fail(error.message, 500);
      await logAction(sb, admin, "remove_admin", target);
      return Response.json({ ok: true });
    }

    /* ---- Actions sur un membre ---- */
    const target = await loadTarget(sb, body.userId);
    if (!target) return fail("Membre manquant");

    const needsNonAdminTarget = ["delete", "rename", "suspend", "hide"];
    if (needsNonAdminTarget.includes(action) && target.isAdmin) {
      return fail("Ce compte est administrateur : retirez d'abord ses droits (onglet Administrateurs).");
    }

    if (action === "rename") {
      const username = String(body.username ?? "").trim().toLowerCase();
      if (!USERNAME_RE.test(username)) return fail("Pseudo invalide : lettres minuscules, chiffres, - ou _, 3 à 30 caractères.");
      const { data, error } = await sb.from("profiles").update({ username }).eq("user_id", target.id).select("username");
      if (error) return fail(error.code === "23505" ? "Ce pseudo est déjà pris." : error.message, error.code === "23505" ? 409 : 500);
      if (!data?.length) return fail("Ce membre n'a pas de profil (pas de pseudo à modifier).", 404);
      await logAction(sb, admin, "rename", target, { from: target.username, to: username });
      return Response.json({ ok: true });
    }

    if (action === "hide" || action === "unhide") {
      const { error } = await sb.from("profiles").update({ moderation_hidden: action === "hide" }).eq("user_id", target.id);
      if (error) return fail(error.message, 500);
      await logAction(sb, admin, action, target);
      return Response.json({ ok: true });
    }

    if (action === "suspend" || action === "unsuspend") {
      const { error } = await sb.auth.admin.updateUserById(target.id, {
        ban_duration: action === "suspend" ? BAN_FOREVER : "none",
      });
      if (error) return fail(error.message, 500);
      await logAction(sb, admin, action, target);
      return Response.json({ ok: true });
    }

    if (action === "reset_link") {
      const { data: u, error: uerr } = await sb.auth.admin.getUserById(target.id);
      if (uerr || !u?.user?.email) return fail("Email du membre introuvable.", 404);
      const redirectTo = `${new URL(request.url).origin}/reset-password`;
      const { data, error } = await sb.auth.admin.generateLink({
        type: "recovery",
        email: u.user.email,
        options: { redirectTo },
      });
      if (error) return fail(error.message, 500);
      await logAction(sb, admin, "reset_link", target);
      return Response.json({ ok: true, link: data?.properties?.action_link ?? null });
    }

    if (action === "delete") {
      if (target.id === admin.id) return fail("Vous ne pouvez pas supprimer votre propre compte ici.");
      const { error } = await sb.auth.admin.deleteUser(target.id);
      if (error) return fail(error.message, 500);
      await logAction(sb, admin, "delete", target);
      return Response.json({ ok: true });
    }

    return fail("Action inconnue");
  } catch (e) {
    return fail(String(e?.message ?? e), 500);
  }
}

export const dynamic = "force-dynamic";
