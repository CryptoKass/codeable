import { z } from "zod";
import { generateObject, LanguageModel } from "ai";

// GenerateFunc is a function that generates code using the given prompt.
export type GenerateFunc = (prompt: string) => Promise<{ code: string }>;

// makeGenerateFunc creates a new GenerateFunc using the ai sdk.
export const makeGenerateFunc =
  (llm: LanguageModel): GenerateFunc =>
  async (prompt) => {
    const result = await generateObject({
      model: llm,
      schema: z.object({
        code: z.string(),
      }),
      prompt,
    });

    return result.object;
  };
