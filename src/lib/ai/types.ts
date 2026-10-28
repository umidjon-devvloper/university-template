export type AIProviderName = "anthropic" | "openai";

export type AITaskType =
  | "extract_fields"
  | "map_template_fields"
  | "analyze_submission"
  | "summarize"
  | "generic";

export type AIRequest = {
  taskType: AITaskType;
  system?: string;
  prompt: string;
  jsonSchema?: Record<string, any>;
  maxTokens?: number;
  jobRef?: string;
};

export type AIResponse = {
  text: string;
  json?: any;
  provider: AIProviderName;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  durationMs: number;
  fellBack: boolean;
};

export type AIError = {
  type:
    | "auth"
    | "rate_limit"
    | "quota"
    | "timeout"
    | "server"
    | "bad_request"
    | "parse"
    | "unknown";
  message: string;
  provider: AIProviderName;
  retriable: boolean;
};

export interface AIProvider {
  readonly name: AIProviderName;
  readonly model: string;
  isConfigured(): boolean;
  healthCheck(): Promise<{ ok: boolean; error?: string }>;
  complete(req: AIRequest): Promise<AIResponse>;
}
