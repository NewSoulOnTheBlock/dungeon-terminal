import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@server/db/client";
import { characters } from "@server/db/schema";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@server/auth/session-token";
import { Terminal } from "./Terminal";

export default async function PlayPage() {
  const cookieStore = await cookies();
  const userId = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!userId) redirect("/login");

  const character = await db.query.characters.findFirst({ where: eq(characters.userId, userId) });
  if (!character) redirect("/create-character");

  return <Terminal />;
}
