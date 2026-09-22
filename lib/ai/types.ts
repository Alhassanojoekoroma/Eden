/**
 * Provider-agnostic AI contract (AI/RAG spec section 4).
 *
 * Feature code depends only on this interface, so swapping or adding a model
 * provider never reaches the UI or the route handlers.
 */

export interface AIMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface AIGenerateRequest {
  /** Server-owned system instruction. Never assembled from user input. */
  system: string;
  messages: AIMessageInput[];
  maxOutputTokens: number;
  /** JSON Schema. When present the provider is asked for schema-conforming JSON. */
  outputSchema?: Record<string, unknown>;
}

export interface AIUsageStats {
  promptTokens: number;
  outputTokens: number;
}

export interface AIGenerateResult {
  text: string;
  usage: AIUsageStats;
  model: string;
  provider: string;
}

export type AIFailureKind =
  | 'NOT_CONFIGURED'
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'REFUSED'
  | 'INVALID_OUTPUT';

/** Provider failures are normalised to this shape so callers never branch on SDK types. */
export class AIProviderError extends Error {
  readonly kind: AIFailureKind;
  readonly provider: string;

  constructor(kind: AIFailureKind, message: string, provider: string) {
    super(message);
    this.name = 'AIProviderError';
    this.kind = kind;
    this.provider = provider;
  }
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  /** True when credentials are present and the provider can actually be called. */
  readonly isConfigured: boolean;
  generate(request: AIGenerateRequest, signal: AbortSignal): Promise<AIGenerateResult>;
}
