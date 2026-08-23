import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { users } from "../db/schema";
import { hashPassword, verifyPassword } from "./password";

export const credentialsSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(24, "Username must be at most 24 characters.")
    .regex(/^[a-zA-Z0-9_]+$/, "Username may only contain letters, numbers, and underscores."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export type AuthResult =
  | { ok: true; userId: string }
  | { ok: false; error: string };

export async function signup(username: string, password: string): Promise<AuthResult> {
  const parsed = credentialsSchema.safeParse({ username, password });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid credentials." };
  }

  const existing = await db.query.users.findFirst({
    where: eq(users.username, parsed.data.username),
  });
  if (existing) {
    return { ok: false, error: "That name is already taken in this dungeon." };
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const [user] = await db
    .insert(users)
    .values({ username: parsed.data.username, passwordHash })
    .returning({ id: users.id });

  return { ok: true, userId: user.id };
}

export async function login(username: string, password: string): Promise<AuthResult> {
  const user = await db.query.users.findFirst({
    where: eq(users.username, username.trim()),
  });
  if (!user) {
    return { ok: false, error: "No adventurer by that name." };
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return { ok: false, error: "Wrong password." };
  }

  return { ok: true, userId: user.id };
}
