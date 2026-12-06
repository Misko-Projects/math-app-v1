import { AnthropicProvider } from './anthropic';
import type { FeatureConfig } from './config';
import { MockProvider } from './mock';
import type { ModelStatus } from './model-status';
import { OpenAIProvider } from './openai';
import type { TextProvider, VisionProvider } from './types';

// Builds the provider a feature's configuration names. Tests replace the factory to inject a
// MockProvider with fixtures, or a real provider with a stub fetch.

export type Provider = TextProvider & Partial<VisionProvider>;
export type ProviderFactory = (config: FeatureConfig, status: ModelStatus) => Provider;

export const defaultProviderFactory: ProviderFactory = (config, status) => {
  switch (config.provider) {
    case 'openai':
      return new OpenAIProvider({
        apiKey: config.apiKey ?? '',
        model: config.model,
        fallbackModel: config.fallbackModel,
        modelStatus: status,
      });
    case 'anthropic':
      return new AnthropicProvider({ apiKey: config.apiKey ?? '', model: config.model });
    case 'mock':
      return new MockProvider();
  }
};

let factory: ProviderFactory = defaultProviderFactory;

export function providerFor(config: FeatureConfig, status: ModelStatus): Provider {
  return factory(config, status);
}

/** Tests only: replace the factory; call with no argument to restore the default. */
export function setProviderFactoryForTests(next?: ProviderFactory): void {
  factory = next ?? defaultProviderFactory;
}
