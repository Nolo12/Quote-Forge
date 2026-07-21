import type { AiProvider } from "./types";

export async function runWithFallback<T>(
  providers: AiProvider[],
  operation: keyof Omit<AiProvider, "name">,
  input: unknown
): Promise<{ provider: string; data: T }> {
  const errors: string[] = [];

  for (const provider of providers) {
    const handler = provider[operation] as ((value: unknown) => Promise<T>) | undefined;
    if (!handler) {
      continue;
    }
    try {
      return { provider: provider.name, data: await handler(input) };
    } catch (error) {
      errors.push(`${provider.name}: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  throw new Error(`All AI providers failed. Use the manual workflow. ${errors.join(" | ")}`);
}
