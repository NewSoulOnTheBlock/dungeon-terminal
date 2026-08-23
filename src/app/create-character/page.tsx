"use client";

import { useState, type FormEvent, type CSSProperties } from "react";
import { CLASS_DEFINITIONS } from "@engine/classes";
import { SPECIES_DEFINITIONS } from "@engine/species";
import { BACKGROUND_DEFINITIONS } from "@engine/backgrounds";
import { FEAT_DEFINITIONS } from "@engine/feats";
import { STANDARD_ARRAY } from "@engine/stats";
import { ALL_SKILLS, SKILL_DISPLAY_NAMES } from "@engine/skills";
import type { AbilityScoreKey, CharacterClass, SkillKey } from "@engine/types";
import { inputStyle, buttonStyle, fieldLabelStyle } from "../_ui/form-styles";

const CLASSES = Object.values(CLASS_DEFINITIONS);
const ABILITY_KEYS: AbilityScoreKey[] = ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];

const sectionStyle: CSSProperties = { display: "flex", flexDirection: "column", gap: "0.75rem", border: "1px solid var(--border)", padding: "1rem" };
const sectionTitleStyle: CSSProperties = { color: "var(--fg-bright)", fontSize: "0.85rem" };
const smallDimStyle: CSSProperties = { color: "var(--fg-dim)", fontSize: "0.8rem" };

export default function CreateCharacterPage() {
  const [name, setName] = useState("");
  const [selectedClass, setSelectedClass] = useState<CharacterClass>("warrior");
  const [selectedSpecies, setSelectedSpecies] = useState(SPECIES_DEFINITIONS[0].key);
  const [selectedBackground, setSelectedBackground] = useState(BACKGROUND_DEFINITIONS[0].key);

  const [abilityAssignment, setAbilityAssignment] = useState<Partial<Record<AbilityScoreKey, number>>>({});
  const [bonusMode, setBonusMode] = useState<"2-1" | "1-1-1">("2-1");
  const [plus2Ability, setPlus2Ability] = useState<string>("");
  const [plus1Ability, setPlus1Ability] = useState<string>("");

  const [classSkillChoices, setClassSkillChoices] = useState<SkillKey[]>([]);
  const [speciesSkillChoice, setSpeciesSkillChoice] = useState<string>("");
  const [featKey, setFeatKey] = useState(FEAT_DEFINITIONS[0].key);
  const [skilledFeatChoices, setSkilledFeatChoices] = useState<SkillKey[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const classDef = CLASS_DEFINITIONS[selectedClass];
  const species = SPECIES_DEFINITIONS.find((s) => s.key === selectedSpecies)!;
  const background = BACKGROUND_DEFINITIONS.find((b) => b.key === selectedBackground)!;

  const usedValues = new Set(Object.values(abilityAssignment));

  function setAbilityValue(ability: AbilityScoreKey, value: number) {
    setAbilityAssignment((prev) => {
      const next = { ...prev };
      for (const key of ABILITY_KEYS) {
        if (next[key] === value && key !== ability) delete next[key];
      }
      next[ability] = value;
      return next;
    });
  }

  function toggleClassSkill(skill: SkillKey) {
    setClassSkillChoices((prev) => {
      if (prev.includes(skill)) return prev.filter((s) => s !== skill);
      if (prev.length >= classDef.skillChoiceCount) return prev;
      return [...prev, skill];
    });
  }

  function toggleSkilledFeatSkill(skill: SkillKey) {
    setSkilledFeatChoices((prev) => {
      if (prev.includes(skill)) return prev.filter((s) => s !== skill);
      if (prev.length >= 3) return prev;
      return [...prev, skill];
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (Object.keys(abilityAssignment).length !== 6) {
      setError("Assign all six Standard Array values to your abilities.");
      return;
    }
    if (bonusMode === "2-1" && (!plus2Ability || !plus1Ability || plus2Ability === plus1Ability)) {
      setError("Choose two different abilities for the background's +2/+1 bonus.");
      return;
    }
    if (classSkillChoices.length !== classDef.skillChoiceCount) {
      setError(`Choose exactly ${classDef.skillChoiceCount} class skills.`);
      return;
    }
    if (species.bonusSkillChoice && !speciesSkillChoice) {
      setError("Choose your species skill bonus.");
      return;
    }
    if (featKey === "skilled" && skilledFeatChoices.length !== 3) {
      setError("The Skilled feat needs exactly 3 skills.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/character/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          class: selectedClass,
          speciesKey: selectedSpecies,
          backgroundKey: selectedBackground,
          abilityAssignment,
          backgroundBonus: bonusMode === "2-1" ? { mode: "2-1", plus2: plus2Ability, plus1: plus1Ability } : { mode: "1-1-1" },
          classSkillChoices,
          speciesSkillChoice: species.bonusSkillChoice ? speciesSkillChoice : undefined,
          featKey,
          skilledFeatChoices: featKey === "skilled" ? skilledFeatChoices : undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!data || !data.ok) {
        setError(data?.error ?? "Could not create character. Try again.");
        return;
      }
      window.location.href = "/play";
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="crt" style={{ flex: 1, display: "flex", justifyContent: "center", padding: "2rem" }}>
      <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem", width: 640, marginBottom: "3rem" }}>
        <h1 style={{ color: "var(--fg-bright)", fontSize: "1rem", fontWeight: "normal" }}>&gt; WHO ENTERS THE DARK?</h1>

        <label style={fieldLabelStyle}>
          name
          <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={20} style={inputStyle} />
        </label>

        <div style={sectionStyle}>
          <span style={sectionTitleStyle}>CLASS</span>
          {CLASSES.map((cls) => (
            <label key={cls.class} style={{ display: "flex", gap: "0.75rem", cursor: "pointer" }}>
              <input
                type="radio"
                name="class"
                checked={selectedClass === cls.class}
                onChange={() => { setSelectedClass(cls.class); setClassSkillChoices([]); }}
                style={{ marginTop: "0.2rem" }}
              />
              <span>
                <strong style={{ color: "var(--fg-bright)" }}>{cls.displayName.toUpperCase()}</strong> <span style={smallDimStyle}>({cls.fiveEName})</span>
                <br />
                <span style={smallDimStyle}>{cls.description}</span>
              </span>
            </label>
          ))}
        </div>

        <div style={sectionStyle}>
          <span style={sectionTitleStyle}>SPECIES</span>
          <select value={selectedSpecies} onChange={(e) => { setSelectedSpecies(e.target.value); setSpeciesSkillChoice(""); }} style={inputStyle}>
            {SPECIES_DEFINITIONS.map((s) => (
              <option key={s.key} value={s.key}>{s.name}</option>
            ))}
          </select>
          <span style={smallDimStyle}>
            {species.creatureType} · {species.size} · Speed {species.speed} ft{species.darkvisionFt ? ` · Darkvision ${species.darkvisionFt} ft` : ""}
          </span>
          <ul style={{ ...smallDimStyle, paddingLeft: "1.2rem" }}>
            {species.flavorTraits.map((t) => <li key={t}>{t}</li>)}
          </ul>
          {species.bonusSkillChoice && (
            <label style={fieldLabelStyle}>
              species skill bonus
              <select value={speciesSkillChoice} onChange={(e) => setSpeciesSkillChoice(e.target.value)} style={inputStyle}>
                <option value="">— choose —</option>
                {species.bonusSkillChoice.options.map((s) => (
                  <option key={s} value={s}>{SKILL_DISPLAY_NAMES[s]}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div style={sectionStyle}>
          <span style={sectionTitleStyle}>BACKGROUND</span>
          <select
            value={selectedBackground}
            onChange={(e) => { setSelectedBackground(e.target.value); setPlus2Ability(""); setPlus1Ability(""); }}
            style={inputStyle}
          >
            {BACKGROUND_DEFINITIONS.map((b) => (
              <option key={b.key} value={b.key}>{b.name}</option>
            ))}
          </select>
          <span style={smallDimStyle}>
            Skills: {background.skillProficiencies.map((s) => SKILL_DISPLAY_NAMES[s]).join(", ")} · Tools: {background.toolProficiencyFlavor}
          </span>
          <span style={smallDimStyle}>{background.equipmentFlavor}</span>

          <span style={{ ...sectionTitleStyle, marginTop: "0.5rem" }}>Ability Bonus</span>
          <label style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input type="radio" checked={bonusMode === "2-1"} onChange={() => setBonusMode("2-1")} /> +2 to one, +1 to another
          </label>
          {bonusMode === "2-1" && (
            <div style={{ display: "flex", gap: "1rem", paddingLeft: "1.5rem" }}>
              <label style={fieldLabelStyle}>
                +2
                <select value={plus2Ability} onChange={(e) => setPlus2Ability(e.target.value)} style={inputStyle}>
                  <option value="">—</option>
                  {background.abilityScoreOptions.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </label>
              <label style={fieldLabelStyle}>
                +1
                <select value={plus1Ability} onChange={(e) => setPlus1Ability(e.target.value)} style={inputStyle}>
                  <option value="">—</option>
                  {background.abilityScoreOptions.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </label>
            </div>
          )}
          <label style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input type="radio" checked={bonusMode === "1-1-1"} onChange={() => setBonusMode("1-1-1")} /> +1 to all three ({background.abilityScoreOptions.join(", ")})
          </label>
        </div>

        <div style={sectionStyle}>
          <span style={sectionTitleStyle}>ABILITY SCORES (Standard Array: {STANDARD_ARRAY.join(", ")})</span>
          {ABILITY_KEYS.map((ability) => {
            const currentValue = abilityAssignment[ability];
            const available = STANDARD_ARRAY.filter((v) => !usedValues.has(v) || v === currentValue);
            return (
              <label key={ability} style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
                <span style={{ width: 110, textTransform: "capitalize" }}>{ability}</span>
                <select value={currentValue ?? ""} onChange={(e) => setAbilityValue(ability, Number(e.target.value))} style={inputStyle}>
                  <option value="">—</option>
                  {available.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </label>
            );
          })}
        </div>

        <div style={sectionStyle}>
          <span style={sectionTitleStyle}>SKILLS — choose {classDef.skillChoiceCount} ({classSkillChoices.length}/{classDef.skillChoiceCount})</span>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.4rem" }}>
            {classDef.skillChoiceOptions.map((skill) => (
              <label key={skill} style={{ display: "flex", gap: "0.5rem", alignItems: "center", fontSize: "0.85rem" }}>
                <input type="checkbox" checked={classSkillChoices.includes(skill)} onChange={() => toggleClassSkill(skill)} />
                {SKILL_DISPLAY_NAMES[skill]}
              </label>
            ))}
          </div>
        </div>

        <div style={sectionStyle}>
          <span style={sectionTitleStyle}>FEAT</span>
          {FEAT_DEFINITIONS.map((f) => (
            <label key={f.key} style={{ display: "flex", gap: "0.75rem", cursor: "pointer" }}>
              <input type="radio" name="feat" checked={featKey === f.key} onChange={() => setFeatKey(f.key)} style={{ marginTop: "0.2rem" }} />
              <span>
                <strong style={{ color: "var(--fg-bright)" }}>{f.name}</strong>
                <br />
                <span style={smallDimStyle}>{f.description}</span>
              </span>
            </label>
          ))}
          {featKey === "skilled" && (
            <div>
              <span style={smallDimStyle}>Choose 3 ({skilledFeatChoices.length}/3):</span>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.3rem", marginTop: "0.4rem" }}>
                {ALL_SKILLS.map((skill) => (
                  <label key={skill} style={{ display: "flex", gap: "0.4rem", alignItems: "center", fontSize: "0.8rem" }}>
                    <input type="checkbox" checked={skilledFeatChoices.includes(skill)} onChange={() => toggleSkilledFeatSkill(skill)} />
                    {SKILL_DISPLAY_NAMES[skill]}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {error && <p style={{ color: "var(--red)" }}>{error}</p>}
        <button type="submit" disabled={busy} style={buttonStyle}>
          {busy ? "..." : "descend"}
        </button>
      </form>
    </main>
  );
}
