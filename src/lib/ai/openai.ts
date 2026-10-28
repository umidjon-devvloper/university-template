import OpenAI from "openai";
import type { AIProvider, AIRequest, AIResponse, AIError } from "./types";

export class OpenAIProvider implements AIProvider {
  readonly name = "openai" as const;
  readonly model: string;
  private client: OpenAI | null;

  constructor() {
    this.model = process.env.OPENAI_MODEL || "gpt-4o-mini";
    const key = process.env.OPENAI_API_KEY;
    this.client = key ? new OpenAI({ apiKey: key }) : null;
  }

  isConfigured() {
    return !!this.client;
  }

  async healthCheck() {
    if (!this.client) return { ok: false, error: "API key not configured" };
    try {
      await this.client.chat.completions.create({
        model: this.model,
        max_tokens: 8,
        messages: [{ role: "user", content: "ping" }],
      });
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || String(e) };
    }
  }

  async complete(req: AIRequest): Promise<AIResponse> {
    if (!this.client) throw this.makeErr("auth", "OpenAI API key not configured", false);
    const timeout = Number(process.env.AI_REQUEST_TIMEOUT_MS || 60000);
    const started = Date.now();
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), timeout);
    try {
      const resp = await this.client.chat.completions.create(
        {
          model: this.model,
          max_tokens: req.maxTokens || 2048,
          response_format: req.jsonSchema ? { type: "json_object" } : undefined,
          messages: [
            ...(req.system ? [{ role: "system" as const, content: req.system }] : []),
            { role: "user" as const, content: req.prompt },
          ],
        },
        { signal: controller.signal as any }
      );
      const text = resp.choices?.[0]?.message?.content || "";
      let json: any = undefined;
      if (req.jsonSchema) {
        try {
          json = JSON.parse(text);
        } catch {
          throw this.makeErr("parse", "Model response was not valid JSON", false);
        }
      }
      return {
        text,
        json,
        provider: this.name,
        model: this.model,
        inputTokens: resp.usage?.prompt_tokens,
        outputTokens: resp.usage?.completion_tokens,
        durationMs: Date.now() - started,
        fellBack: false,
      };
    } catch (e: any) {
      if (e?.type && e?.provider) throw e;
      throw this.classifyError(e);
    } finally {
      clearTimeout(t);
    }
  }

  private classifyError(e: any): AIError {
    const msg = e?.message || String(e);
    const status = e?.status;
    if (e?.name === "AbortError") return this.makeErr("timeout", "Request timed out", true);
    if (status === 401 || status === 403) return this.makeErr("auth", msg, false);
    if (status === 429) {
      if (/insufficient_quota|billing|credit/i.test(msg)) return this.makeErr("quota", msg, false);
      return this.makeErr("rate_limit", msg, true);
    }
    if (status >= 500) return this.makeErr("server", msg, true);
    if (status === 400) return this.makeErr("bad_request", msg, false);
    return this.makeErr("unknown", msg, true);
  }

  private makeErr(type: AIError["type"], message: string, retriable: boolean): AIError {
    return { type, message, provider: this.name, retriable };
  }
}
