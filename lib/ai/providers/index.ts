import 'server-only';
import { env } from '@/lib/env';
import { AIProviderError, type AIGenerateRequest, type AIGenerateResult, type AIProvider } from '../types';
import { AnthropicProvider } from './anthropic';
import { OpenAIProvider } from './openai';

/**
 * Provider selection.
 *
 * When AI_PROVIDER is "disabled" the app uses the NotConfiguredProvider, which
 * fails loudly and honestly. It never returns invented study content — an
 * unconfigured deployment shows students an "AI study is not available" state
 * rather than fabricated examination help.
 */
class NotConfiguredProvider implements AIProvider {
  readonly name = 'none';
  readonly model = 'none';
  readonly isConfigured = false;

  async generate(_request: AIGenerateRequest, _signal: AbortSignal): Promise<AIGenerateResult> {
    throw new AIProviderError(
      'NOT_CONFIGURED',
      'AI study features are not configured on this deployment.',
      this.name,
    );
  }
}

let cached: AIProvider | null = null;

export function getAIProvider(): AIProvider {
  if (cached) return cached;

  const config = env();
  switch (config.AI_PROVIDER) {
    case 'anthropic':
      cached = new AnthropicProvider({
        apiKey: config.ANTHROPIC_API_KEY,
        model: config.AI_MODEL,
      });
      break;
    case 'openai':
      cached = new OpenAIProvider({
        apiKey: config.OPENAI_API_KEY,
        model: config.AI_MODEL,
        baseUrl: config.OPENAI_BASE_URL,
      });
      break;
    default:
      cached = new NotConfiguredProvider();
  }

  return cached;
}

/** Test seam. */
export function setAIProviderForTests(provider: AIProvider | null) {
  cached = provider;
}

export { NotConfiguredProvider };
