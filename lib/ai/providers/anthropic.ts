import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import {
  AIProviderError,
  type AIGenerateRequest,
  type AIGenerateResult,
  type AIProvider,
} from '../types';

/**
 * Anthropic Messages API adapter.
 *
 * The API key is read from server environment only; this module is never
 * reachable from a Client Component (`server-only`).
 */
export class AnthropicProvider implements AIProvider {
  readonly name = 'anthropic';
  readonly model: string;
  readonly isConfigured: boolean;

  private client: Anthropic | null;

  constructor(params: { apiKey: string; model: string }) {
    this.model = params.model;
    this.isConfigured = Boolean(params.apiKey);
    this.client = params.apiKey ? new Anthropic({ apiKey: params.apiKey }) : null;
  }

  async generate(request: AIGenerateRequest, signal: AbortSignal): Promise<AIGenerateResult> {
    if (!this.client) {
      throw new AIProviderError('NOT_CONFIGURED', 'Anthropic API key is not set.', this.name);
    }

    try {
      const response = await this.client.messages.create(
        {
          model: this.model,
          max_tokens: request.maxOutputTokens,
          system: request.system,
          messages: request.messages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
          ...(request.outputSchema
            ? {
                output_config: {
                  format: { type: 'json_schema' as const, schema: request.outputSchema },
                },
              }
            : {}),
        },
        { signal },
      );

      // A safety decline is a normal HTTP 200 — check before reading content.
      if (response.stop_reason === 'refusal') {
        throw new AIProviderError(
          'REFUSED',
          'The assistant declined to answer that request.',
          this.name,
        );
      }

      const text = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === 'text')
        .map((block) => block.text)
        .join('')
        .trim();

      if (!text) {
        throw new AIProviderError('INVALID_OUTPUT', 'The model returned no text.', this.name);
      }

      return {
        text,
        usage: {
          promptTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        },
        model: response.model,
        provider: this.name,
      };
    } catch (error) {
      throw normaliseAnthropicError(error, this.name);
    }
  }
}

function normaliseAnthropicError(error: unknown, provider: string): AIProviderError {
  if (error instanceof AIProviderError) return error;

  if (error instanceof Anthropic.RateLimitError) {
    return new AIProviderError('RATE_LIMITED', 'The AI service is busy.', provider);
  }
  if (error instanceof Anthropic.AuthenticationError) {
    return new AIProviderError('NOT_CONFIGURED', 'The AI credentials were rejected.', provider);
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new AIProviderError('TIMEOUT', 'The AI service took too long to respond.', provider);
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new AIProviderError('UNAVAILABLE', 'Could not reach the AI service.', provider);
  }
  if (error instanceof Anthropic.APIError) {
    return new AIProviderError('UNAVAILABLE', `AI service error (${error.status}).`, provider);
  }
  if (error instanceof Error && error.name === 'AbortError') {
    return new AIProviderError('TIMEOUT', 'The AI request timed out.', provider);
  }

  return new AIProviderError('UNAVAILABLE', 'The AI service is unavailable.', provider);
}
