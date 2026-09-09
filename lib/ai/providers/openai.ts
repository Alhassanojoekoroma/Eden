import 'server-only';
import {
  AIProviderError,
  type AIGenerateRequest,
  type AIGenerateResult,
  type AIProvider,
} from '../types';

/**
 * OpenAI-compatible chat-completions adapter.
 *
 * Implemented over `fetch` rather than the OpenAI SDK so the project keeps a
 * single AI dependency. It also works with any OpenAI-compatible gateway via
 * OPENAI_BASE_URL, which matters for a project that may need a regional or
 * lower-cost provider later.
 */
export class OpenAIProvider implements AIProvider {
  readonly name = 'openai';
  readonly model: string;
  readonly isConfigured: boolean;

  private apiKey: string;
  private baseUrl: string;

  constructor(params: { apiKey: string; model: string; baseUrl: string }) {
    this.model = params.model;
    this.apiKey = params.apiKey;
    this.baseUrl = params.baseUrl.replace(/\/$/, '');
    this.isConfigured = Boolean(params.apiKey);
  }

  async generate(request: AIGenerateRequest, signal: AbortSignal): Promise<AIGenerateResult> {
    if (!this.apiKey) {
      throw new AIProviderError('NOT_CONFIGURED', 'OpenAI API key is not set.', this.name);
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: request.maxOutputTokens,
          messages: [
            { role: 'system', content: request.system },
            ...request.messages.map((m) => ({ role: m.role, content: m.content })),
          ],
          ...(request.outputSchema
            ? {
                response_format: {
                  type: 'json_schema',
                  json_schema: {
                    name: 'response',
                    strict: true,
                    schema: request.outputSchema,
                  },
                },
              }
            : {}),
        }),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AIProviderError('TIMEOUT', 'The AI request timed out.', this.name);
      }
      throw new AIProviderError('UNAVAILABLE', 'Could not reach the AI service.', this.name);
    }

    if (response.status === 429) {
      throw new AIProviderError('RATE_LIMITED', 'The AI service is busy.', this.name);
    }
    if (response.status === 401 || response.status === 403) {
      throw new AIProviderError('NOT_CONFIGURED', 'The AI credentials were rejected.', this.name);
    }
    if (!response.ok) {
      throw new AIProviderError(
        'UNAVAILABLE',
        `AI service error (${response.status}).`,
        this.name,
      );
    }

    let payload: OpenAIChatResponse;
    try {
      payload = (await response.json()) as OpenAIChatResponse;
    } catch {
      throw new AIProviderError('INVALID_OUTPUT', 'The AI service sent a bad response.', this.name);
    }

    const text = payload.choices?.[0]?.message?.content?.trim() ?? '';
    if (!text) {
      throw new AIProviderError('INVALID_OUTPUT', 'The model returned no text.', this.name);
    }

    return {
      text,
      usage: {
        promptTokens: payload.usage?.prompt_tokens ?? 0,
        outputTokens: payload.usage?.completion_tokens ?? 0,
      },
      model: payload.model ?? this.model,
      provider: this.name,
    };
  }
}

interface OpenAIChatResponse {
  model?: string;
  choices?: Array<{ message?: { content?: string } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}
