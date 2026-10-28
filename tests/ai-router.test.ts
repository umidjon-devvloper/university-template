import { describe, it, expect, beforeEach, vi } from "vitest";
import { aiComplete, setProviders } from "../src/lib/ai/router";
import type { AIProvider } from "../src/lib/ai/types";

function mockProvider(name: "anthropic" | "openai", opts: { configured?: boolean; fail?: "quota" | "server" | "rate_limit" | null; text?: string } = {}): AIProvider {
  return {
    name,
    model: `mock-${name}`,
    isConfigured: () => opts.configured ?? true,
    healthCheck: async () => ({ ok: true }),
    complete: vi.fn(async () => {
      if (opts.fail) {
        const err: any = new Error(opts.fail);
        err.type = opts.fail;
        err.provider = name;
        err.retriable = opts.fail !== "quota";
        throw err;
      }
      return {
        text: opts.text || `hi from ${name}`,
        provider: name,
        model: `mock-${name}`,
        durationMs: 1,
        fellBack: false,
      };
    }),
  } as any;
}

describe("AI router fallback", () => {
  beforeEach(() => {
    process.env.AI_PROVIDER_ORDER = "anthropic,openai";
    process.env.AI_FALLBACK_ENABLED = "true";
    process.env.AI_MAX_RETRIES = "0";
  });

  it("uses primary when it works", async () => {
    setProviders({ anthropic: mockProvider("anthropic"), openai: mockProvider("openai") });
    const r = await aiComplete({ taskType: "generic", prompt: "ping" });
    expect(r.provider).toBe("anthropic");
    expect(r.fellBack).toBe(false);
  });

  it("falls back to openai when anthropic quota is exhausted", async () => {
    setProviders({ anthropic: mockProvider("anthropic", { fail: "quota" }), openai: mockProvider("openai") });
    const r = await aiComplete({ taskType: "generic", prompt: "ping" });
    expect(r.provider).toBe("openai");
    expect(r.fellBack).toBe(true);
  });

  it("falls back to anthropic when openai is primary and fails", async () => {
    process.env.AI_PROVIDER_ORDER = "openai,anthropic";
    setProviders({ anthropic: mockProvider("anthropic"), openai: mockProvider("openai", { fail: "server" }) });
    const r = await aiComplete({ taskType: "generic", prompt: "ping" });
    expect(r.provider).toBe("anthropic");
    expect(r.fellBack).toBe(true);
  });

  it("throws when both providers fail", async () => {
    setProviders({ anthropic: mockProvider("anthropic", { fail: "quota" }), openai: mockProvider("openai", { fail: "quota" }) });
    await expect(aiComplete({ taskType: "generic", prompt: "ping" })).rejects.toThrow(/AI unavailable/);
  });

  it("skips providers that are not configured", async () => {
    setProviders({ anthropic: mockProvider("anthropic", { configured: false }), openai: mockProvider("openai") });
    const r = await aiComplete({ taskType: "generic", prompt: "ping" });
    expect(r.provider).toBe("openai");
    expect(r.fellBack).toBe(true);
  });
});
