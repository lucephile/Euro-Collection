// Utilitaires SERVEUR uniquement (clé service_role). Ne jamais importer
// depuis un composant client.
import { createClient } from "@supabase/supabase-js";

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Identifie l'appelant via son jeton de session (jamais via un identifiant
// envoyé par le client).
export async function authenticate(request) {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return { response: Response.json({ error: "Configuration serveur manquante (SUPABASE_SERVICE_ROLE_KEY)." }, { status: 500 }) };
  }
  const token = (request.headers.get("authorization") || "").replace("Bearer ", "");
  if (!token) return { response: Response.json({ error: "Non authentifié" }, { status: 401 }) };
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) return { response: Response.json({ error: "Session invalide" }, { status: 401 }) };
  return { sb, user: data.user };
}

export async function isAdminUser(sb, userId) {
  const { data } = await sb.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  return !!data;
}

// Exige un compte administrateur. Renvoie { sb, admin } ou { response }.
export async function requireAdmin(request) {
  const auth = await authenticate(request);
  if (auth.response) return auth;
  const { sb, user } = auth;
  if (!(await isAdminUser(sb, user.id))) {
    return { response: Response.json({ error: "Accès refusé" }, { status: 403 }) };
  }
  const { data: prof } = await sb.from("profiles").select("username").eq("user_id", user.id).maybeSingle();
  return { sb, admin: { id: user.id, email: user.email, username: prof?.username ?? null } };
}

// Toutes les pages d'utilisateurs Auth (l'API les renvoie par lots).
export async function listAllUsers(sb) {
  const all = [];
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    const users = data?.users ?? [];
    all.push(...users);
    if (users.length < 200) break;
  }
  return all;
}

// Journal : les pseudos sont copiés (la cible peut être supprimée ensuite).
export async function logAction(sb, admin, action, target, details) {
  await sb.from("admin_audit_log").insert({
    admin_id: admin.id,
    admin_username: admin.username,
    action,
    target_user_id: target?.id ?? null,
    target_username: target?.username ?? null,
    details: details ?? null,
  });
}
