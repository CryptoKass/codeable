import { LanguageModel } from "ai";
import { description, makeCodeable } from "../codeable";
import { defaultEvaluator, GlobalVariable } from "../evaluate";
import { makeGenerateFunc } from "../generate";
import { StringLogger } from "../logger";
import { ToolSet as CodeableToolSet, ToolDef } from "../tools";
import { ToolSet as AiSdkToolSet, tool as aiSdkTool } from "ai";
import { z } from "zod";

interface CodeableParams {
  systemPrompt: string;
  global?: Record<string, GlobalVariable>;
  tools?: AiSdkToolSet;
  logger?: StringLogger;
  llm: LanguageModel;
}

/**
 * Creates a codeable tool using the given parameters.
 * @param params - The parameters for the codeable tool.
 * @param params.llm - The language model to use for the codeable tool.
 * @param params.systemPrompt - (optional) The system prompt to use for the codeable tool.
 * @param params.global - (optional) The global variables that will be available code the tool creates.
 * @param params.tools - (optional) The ai-sdk tools that the codeable will have access to.
 * @param params.logger - (optional) logger used to write codeable output to the console.
 * @returns The codeable tool and system prompt.
 *
 * @example
 * const codeable = codeable({
 *   llm: openai("gpt-4o"),
 *   systemPrompt: "You are a codeable tool that can generate code to achieve a goal.",
 *   tools: []...tools],
 * });
 *
 * streamText({
 *   llm: openai("gpt-4o"),
 *   systemPrompt: codeable.system,
 *   tools: [codeable.tool],
 *   prompt: "What is the weather in Tokyo?",
 * });
 */
export const codeable = ({
  systemPrompt = "You are a helpful assistant.",
  global = {},
  tools = {},
  logger = new StringLogger(),
  llm,
}: CodeableParams) => {
  const generate = makeGenerateFunc(llm);

  const { system, tool } = makeCodeable({
    systemPrompt,
    generate,
    evaluator: defaultEvaluator,
    global,
    tools: tools as CodeableToolSet,
    logger,
  });

  return {
    system,
    tool: aiSdkTool({
      description: tool.description,
      inputSchema: tool.inputSchema as z.ZodType,
      execute: async (input) => {
        const result = await tool.execute(
          input as z.infer<typeof tool.inputSchema>,
          []
        );

        return JSON.stringify(result);
      },
    }),
  };
};
