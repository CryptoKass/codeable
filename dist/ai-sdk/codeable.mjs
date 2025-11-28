import {
  StringLogger,
  defaultEvaluator,
  makeCodeable
} from "../chunk-CMLAIZBL.mjs";

// src/generate.ts
import { z } from "zod";
import { generateObject } from "ai";
var makeGenerateFunc = (llm) => async (prompt) => {
  const result = await generateObject({
    model: llm,
    schema: z.object({
      code: z.string()
    }),
    prompt
  });
  return result.object;
};

// src/ai-sdk/codeable.ts
var codeable = ({
  systemPrompt = "You are a helpful assistant.",
  global = {},
  tools = {},
  logger = new StringLogger(),
  llm
}) => {
  const generate = makeGenerateFunc(llm);
  return makeCodeable({
    systemPrompt,
    generate,
    evaluator: defaultEvaluator,
    global,
    tools,
    logger
  });
};
export {
  codeable
};
