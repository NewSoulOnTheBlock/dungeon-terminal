import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@server/db/client";
import { characters, users } from "@server/db/schema";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@server/auth/session-token";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const userId = verifySessionToken(token);

  if (!userId) {
    return NextResponse.json({ ok: false, loggedIn: false });
  }

  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) {
    return NextResponse.json({ ok: false, loggedIn: false });
  }

  const character = await db.query.characters.findFirst({ where: eq(characters.userId, userId) });

  return NextResponse.json({
    ok: true,
    loggedIn: true,
    username: user.username,
    character: character ? { id: character.id, name: character.name, class: character.class } : null,
  });
}
