import { jsonNoStore } from "@/server/http";
import { getSession } from "@/server/session";

/**
 * Who is signed in, for client components on otherwise static pages (the
 * "Edit your kit" pill). Returns only the public username, never the email.
 */
export async function GET() {
  const session = await getSession();
  const creator = session && !session.deletedAt ? session.creator : null;
  return jsonNoStore({ username: creator && !creator.deletedAt ? creator.username : null });
}
