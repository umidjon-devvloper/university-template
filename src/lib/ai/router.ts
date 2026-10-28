import { prisma } from "../db";
import { AnthropicProvider } from "./anthropic";
import { OpenAIProvider } from "./openai";
import type { AIProvider, AIProviderName, AIRequest, AIResponse, AIError } from "./types";

// Simple registry — swappable for tests via `setProviders`.
let providers: Record<AIProviderName, AIProvider> = {
  anthropic: new AnthropicProvider(),
  openai: new OpenAIProvider(),
};

export function setProviders(next: Partial<Record<AIProviderName, AIProvider>>) {
  providers = { ...providers, ...next } as any;
}

export function getProviders() {
  return providers;
}

function providerOrder(): AIProviderName[] {
  const raw = process.env.AI_PROVIDER_ORDER || `${process.env.AI_PRIMARY_PROVIDER || "anthropic"},openai`;
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is AIProviderName => s === "anthropic" || s === "openai");
}

async function logUsage(entry: {
  provider: string;
  model: string;
  taskType: string;
  inputTokens?: number;
  outputTokens?: number;
  durationMs?: number;
  success: boolean;
  fellBack?: boolean;
  errorType?: string;
  jobRef?: string;
}) {
  try {
    await prisma.aIUsage.create({ data: { ...entry, fellBack: !!entry.fellBack } });
  } catch {
    // Logging failures must not break the request
  }
}

export async function aiComplete(req: AIRequest): Promise<AIResponse> {
  const fallbackEnabled = (process.env.AI_FALLBACK_ENABLED || "true").toLowerCase() === "true";
  const maxRetries = Math.max(0, Number(process.env.AI_MAX_RETRIES || 2));
  const order = providerOrder();

  let lastError: AIError | null = null;
  let fellBack = false;

  for (let i = 0; i < order.length; i++) {
    const name = order[i];
    const p = providers[name];
    if (!p?.isConfigured()) {
      lastError = { type: "auth", provider: name, message: "not configured", retriable: false };
      if (i < order.length - 1) fellBack = true;
      continue;
    }

    let attempt = 0;
    while (attempt <= maxRetries) {
      const started = Date.now();
      try {
        const resp = await p.complete(req);
        resp.fellBack = fellBack;
        await logUsage({
          provider: p.name,
          model: p.model,
          taskType: req.taskType,
          inputTokens: resp.inputTokens,
          outputTokens: resp.outputTokens,
          durationMs: resp.durationMs,
          success: true,
          fellBack,
          jobRef: req.jobRef,
        });
        return resp;
      } catch (e: any) {
        const err = (e?.type && e?.provider ? e : { type: "unknown", provider: name, message: e?.message || String(e), retriable: true }) as AIError;
        lastError = err;
        await logUsage({
          provider: p.name,
          model: p.model,
          taskType: req.taskType,
          durationMs: Date.now() - started,
          success: false,
          fellBack,
          errorType: err.type,
          jobRef: req.jobRef,
        });
        if (err.retriable && attempt < maxRetries) {
          const backoff = 300 * Math.pow(2, attempt);
          await new Promise((r) => setTimeout(r, backoff));
          attempt++;
          continue;
        }
        break; // move on to next provider (if allowed)
      }
    }

    if (!fallbackEnabled) break;
    fellBack = true;
  }

  const err: any = new Error(`AI unavailable: ${lastError?.type} — ${lastError?.message}`);
  err.aiError = lastError;
  throw err;
}

export async function healthCheckAll() {
  const results: Record<string, any> = {};
  for (const name of Object.keys(providers) as AIProviderName[]) {
    const p = providers[name];
    results[name] = {
      configured: p.isConfigured(),
      model: p.model,
      ...(p.isConfigured() ? await p.healthCheck() : { ok: false, error: "not configured" }),
    };
  }
  return results;
}
