const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 5000;

export function isDmEnabled(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

async function attempt(systemPrompt: string, userPrompt: string, apiKey: string, temperature: number): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "cohere/north-mini-code:free",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 150,
        temperature,
        // Several free-tier models are "reasoning" models that otherwise
        // spend the whole token budget on hidden chain-of-thought and never
        // emit visible content within a short max_tokens. This is ignored
        // harmlessly by models that don't support reasoning.
        reasoning: { enabled: false },
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string") return null;

    const trimmed = text.trim();
    return trimmed.length > 0 ? trimmed : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Returns generated text, or null if both the initial call and one retry
// fail (missing key, timeout, non-200, network error, empty response).
// Callers always have a static fallback ready and use it silently on null —
// the LLM layer is purely additive, never a hard dependency for the game to
// function. The free-tier shared pool this hits is occasionally flaky
// (observed ~30-40% transient failure rate in one quick sample), so a single
// cheap retry meaningfully improves the odds of getting a live response
// without adding much worst-case latency.
//
// `temperature` defaults to 0.9 for atmospheric narration (the original use
// case); callers doing structured classification (like intent parsing)
// should pass something low like 0.2 for more reliable, less creative output.
export async function generateNarration(systemPrompt: string, userPrompt: string, temperature = 0.9): Promise<string | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;

  const first = await attempt(systemPrompt, userPrompt, apiKey, temperature);
  if (first !== null) return first;

  return attempt(systemPrompt, userPrompt, apiKey, temperature);
}
