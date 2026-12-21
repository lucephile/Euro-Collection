import { authenticate, isAdminUser } from "../../../../lib/adminServer";

// Indique seulement si l'appelant est admin (sert à afficher le lien "Admin"
// dans le menu). Ne renvoie jamais d'erreur 403 : un simple false.
export async function GET(request) {
  const auth = await authenticate(request);
  if (auth.response) return Response.json({ isAdmin: false });
  return Response.json({ isAdmin: await isAdminUser(auth.sb, auth.user.id) });
}

// Réponse propre à chaque appelant : ne jamais la figer à la compilation.
export const dynamic = "force-dynamic";
