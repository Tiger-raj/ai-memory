export const DEFAULT_GEMINI_MODELS = ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"];

export async function withGeminiFallback<T>(generate: (model: string) => Promise<T>, preferred?: string): Promise<T> {
  const models = [...new Set([preferred?.trim(), ...DEFAULT_GEMINI_MODELS].filter((name): name is string => Boolean(name)))];
  let lastError: unknown;
  for (const model of models) {
    try {
      return await generate(model);
    } catch (error) {
      lastError = error;
      console.warn(`Gemini request failed for ${model}`);
    }
  }
  throw lastError ?? new Error("No Gemini models configured");
}
