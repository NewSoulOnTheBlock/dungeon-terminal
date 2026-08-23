import { describe, it, expect } from "vitest";
import { parseCommand } from "./parser";

describe("parseCommand", () => {
  it("returns empty for blank input", () => {
    expect(parseCommand("").kind).toBe("empty");
    expect(parseCommand("   ").kind).toBe("empty");
  });

  it("strips a leading > prompt marker", () => {
    const result = parseCommand("> look");
    expect(result.kind).toBe("command");
    if (result.kind === "command") expect(result.command.verb).toBe("look");
  });

  it("resolves aliases to their canonical verb", () => {
    // "i" is deliberately not an alias for inventory — it collides with the
    // pronoun "I" that starts a huge share of natural-language sentences
    // ("I attack the goblin", "I want to..."), which would hijack them via
    // the fast parser before natural-language fallback ever runs.
    const result = parseCommand("inv");
    expect(result.kind).toBe("command");
    if (result.kind === "command") expect(result.command.verb).toBe("inventory");
  });

  it("is case-insensitive on the verb", () => {
    const result = parseCommand("ATTACK goblin");
    expect(result.kind).toBe("command");
    if (result.kind === "command") {
      expect(result.command.verb).toBe("attack");
      expect(result.target).toBe("goblin");
    }
  });

  it("preserves multi-word targets", () => {
    const result = parseCommand("take rusty key");
    expect(result.kind).toBe("command");
    if (result.kind === "command") expect(result.target).toBe("rusty key");
  });

  it("flags an unknown verb", () => {
    const result = parseCommand("frobnicate goblin");
    expect(result.kind).toBe("unknown");
  });

  it("flags a missing target for verbs that require one", () => {
    const result = parseCommand("inspect");
    expect(result.kind).toBe("missing_target");
  });

  it("does not require a target for verbs that don't need one", () => {
    const result = parseCommand("look");
    expect(result.kind).toBe("command");
  });

  it("does not treat a bare 'i' as a command, since it's the pronoun most natural sentences start with", () => {
    expect(parseCommand("i").kind).toBe("unknown");
    expect(parseCommand("I attack the goblin").kind).toBe("unknown");
  });
});
