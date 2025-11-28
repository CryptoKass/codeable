import { z } from "zod";
import { ToolSet } from "./tools";
import { GenerateFunc } from "./generate";
import { CodeableResult, Evaluator, GlobalVariable } from "./evaluate";
import { createSystemPrompt, createToolPrompt } from "./prompts";
import { StringLogger } from "./logger";

export const description = `codeable: a tool that can generate code to achieve a goal. Does not maintain state or context across calls.`;

export const inputSchema = z.object({
  functionDefinition: z
    .string()
    .describe("describe what you want codeable to do for you"),
});

export const outputSchema = z.object({
  code: z.string(),
  logs: z.string(),
  output: z.string(),
});

export interface Params {
  systemPrompt: string;
  global: Record<string, GlobalVariable>;
  tools: ToolSet;
  generate: GenerateFunc;
  evaluator: Evaluator;
  logger: StringLogger;
}

const createCodeableTool = (params: {
  tools: ToolSet;
  global: Record<string, GlobalVariable>;
  generate: GenerateFunc;
  evaluator: Evaluator;
  logger: StringLogger;
}) => {
  return {
    description,
    inputSchema,
    outputSchema,
    execute: async (
      input: z.infer<typeof inputSchema>,
      previousResults: CodeableResult[]
    ) => {
      const prompt = await createToolPrompt(
        input.functionDefinition,
        previousResults,
        params
      );

      const result = await params.generate(prompt);

      try {
        console.log("Evaluating code", result.code);
        const evaluatedResult = await params.evaluator(result.code, {
          logger: params.logger,
          global: params.global,
          tools: params.tools,
        });

        return evaluatedResult;
      } catch (error) {
        console.error("Error evaluating code", error);
        return {
          code: result.code,
          logs: `Error evaluating code: ${error}`,
          output: "Error",
        };
      }
    },
  };
};

export const makeCodeable = ({
  tools,
  generate,
  evaluator,
  global = {},
  systemPrompt = "",
  logger = new StringLogger(),
}: Params) => {
  return {
    system: createSystemPrompt({ tools, systemPrompt }),
    tool: createCodeableTool({
      tools,
      generate,
      evaluator,
      global,
      logger,
    }),
  };
};
