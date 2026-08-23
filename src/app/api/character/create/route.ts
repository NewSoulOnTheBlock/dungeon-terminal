import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@server/db/client";
import { characters, characterStats, users } from "@server/db/schema";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@server/auth/session-token";
import { createNewCharacter } from "@engine/character";
import { getClassDefinition } from "@engine/classes";
import { getSpecies, SPECIES_DEFINITIONS } from "@engine/species";
import { getBackground, BACKGROUND_DEFINITIONS } from "@engine/backgrounds";
import { getFeat, FEAT_DEFINITIONS } from "@engine/feats";
import { STANDARD_ARRAY } from "@engine/stats";
import { ALL_SKILLS } from "@engine/skills";
import type { AbilityScoreKey, AbilityScores, CharacterClass, SkillKey } from "@engine/types";

const ABILITY_KEYS: AbilityScoreKey[] = ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];

const bodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(20, "Name must be at most 20 characters.")
    .regex(/^[a-zA-Z0-9 '_-]+$/, "Name has unsupported characters."),
  class: z.enum(["warrior", "mage", "rogue"]),
  speciesKey: z.enum(SPECIES_DEFINITIONS.map((s) => s.key) as [string, ...string[]]),
  backgroundKey: z.enum(BACKGROUND_DEFINITIONS.map((b) => b.key) as [string, ...string[]]),
  abilityAssignment: z.record(z.enum(ABILITY_KEYS as [string, ...string[]]), z.number()),
  backgroundBonus: z.union([
    z.object({ mode: z.literal("2-1"), plus2: z.string(), plus1: z.string() }),
    z.object({ mode: z.literal("1-1-1") }),
  ]),
  classSkillChoices: z.array(z.enum(ALL_SKILLS as [string, ...string[]])),
  speciesSkillChoice: z.string().optional(),
  featKey: z.enum(FEAT_DEFINITIONS.map((f) => f.key) as [string, ...string[]]),
  skilledFeatChoices: z.array(z.enum(ALL_SKILLS as [string, ...string[]])).optional(),
});

function respondError(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const userId = verifySessionToken(token);
  if (!userId) return respondError("Not logged in.", 401);

  // The session cookie's signature can be valid while the user row it
  // points to is gone (e.g. account deleted, or a dev DB reset) — a stale
  // cookie shouldn't produce a 500 from a foreign-key violation deeper in.
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) return respondError("Your session is no longer valid. Please log in again.", 401);

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return respondError(parsed.error.issues[0]?.message ?? "Invalid input.");
  }
  const data = parsed.data;

  const existing = await db.query.characters.findFirst({ where: eq(characters.userId, userId) });
  if (existing) return respondError("You already have a character.");

  const cls = data.class as CharacterClass;
  const classDef = getClassDefinition(cls);
  const species = getSpecies(data.speciesKey);
  const background = getBackground(data.backgroundKey);
  const feat = getFeat(data.featKey);

  // The ability score assignment must be exactly the Standard Array values,
  // one per ability, with no substitutions — this is server-authoritative
  // validation, not just a client-side nicety.
  const assignedValues = ABILITY_KEYS.map((k) => data.abilityAssignment[k]).sort((a, b) => a - b);
  const expectedValues = [...STANDARD_ARRAY].sort((a, b) => a - b);
  if (assignedValues.length !== 6 || !assignedValues.every((v, i) => v === expectedValues[i])) {
    return respondError("Ability scores must be the Standard Array (15, 14, 13, 12, 10, 8), one per ability.");
  }

  const abilityScores = { ...data.abilityAssignment } as AbilityScores;

  if (data.backgroundBonus.mode === "2-1") {
    const { plus2, plus1 } = data.backgroundBonus;
    if (plus2 === plus1 || !background.abilityScoreOptions.includes(plus2 as AbilityScoreKey) || !background.abilityScoreOptions.includes(plus1 as AbilityScoreKey)) {
      return respondError("Background ability bonus must target two different abilities from the background's list.");
    }
    abilityScores[plus2 as AbilityScoreKey] += 2;
    abilityScores[plus1 as AbilityScoreKey] += 1;
  } else {
    for (const key of background.abilityScoreOptions) abilityScores[key] += 1;
  }

  // Skill proficiencies: class choices (exact count, from the class's list,
  // no duplicates) + background's fixed two + species bonus (if any) +
  // Skilled feat's three (if chosen).
  if (data.classSkillChoices.length !== classDef.skillChoiceCount) {
    return respondError(`Choose exactly ${classDef.skillChoiceCount} class skills.`);
  }
  const classSkills = data.classSkillChoices as SkillKey[];
  if (new Set(classSkills).size !== classSkills.length || !classSkills.every((s) => classDef.skillChoiceOptions.includes(s))) {
    return respondError("Invalid class skill selection.");
  }

  let speciesSkills: SkillKey[] = [];
  if (species.bonusSkillChoice) {
    const choice = data.speciesSkillChoice as SkillKey | undefined;
    if (!choice || !species.bonusSkillChoice.options.includes(choice)) {
      return respondError("Choose a valid species skill.");
    }
    speciesSkills = [choice];
  }

  let featSkills: SkillKey[] = [];
  if (feat.effect === "skilled") {
    const choices = (data.skilledFeatChoices ?? []) as SkillKey[];
    if (choices.length !== 3 || new Set(choices).size !== 3) {
      return respondError("The Skilled feat requires exactly 3 distinct skills.");
    }
    featSkills = choices;
  }

  const skillProficiencies = Array.from(new Set([...classSkills, ...background.skillProficiencies, ...speciesSkills, ...featSkills]));

  const newCharacter = createNewCharacter({
    name: data.name,
    class: cls,
    speciesKey: data.speciesKey,
    backgroundKey: data.backgroundKey,
    abilityScores,
    skillProficiencies,
    featKey: data.featKey,
  });

  const [character] = await db
    .insert(characters)
    .values({
      userId,
      name: newCharacter.name,
      class: newCharacter.class,
      species: newCharacter.species,
      background: newCharacter.background,
      feat: newCharacter.feat,
      skillProficiencies: newCharacter.skillProficiencies,
      level: newCharacter.level,
      xp: newCharacter.xp,
      gold: newCharacter.gold,
    })
    .returning({ id: characters.id });

  await db.insert(characterStats).values({
    characterId: character.id,
    strength: newCharacter.abilityScores.strength,
    dexterity: newCharacter.abilityScores.dexterity,
    constitution: newCharacter.abilityScores.constitution,
    intelligence: newCharacter.abilityScores.intelligence,
    wisdom: newCharacter.abilityScores.wisdom,
    charisma: newCharacter.abilityScores.charisma,
    armor: newCharacter.armor,
    maxHp: newCharacter.maxHp,
    currentHp: newCharacter.currentHp,
    maxMana: newCharacter.maxMana,
    currentMana: newCharacter.currentMana,
  });

  return NextResponse.json({ ok: true, characterId: character.id });
}
