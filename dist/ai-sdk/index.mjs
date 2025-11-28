import {
  StringLogger,
  defaultEvaluator,
  makeCodeable,
  makeGenerateFunc
} from "../chunk-DBFZWXLF.mjs";

// src/ai-sdk/index.ts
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
