import { G as GlobalVariable, T as ToolSet, S as StringLogger, i as inputSchema, C as CodeableResult } from '../codeable-DBJlv3yV.mjs';
import * as zod_v4_core from 'zod/v4/core';
import * as zod from 'zod';
import { LanguageModel } from 'ai';

interface CodeableParams {
    systemPrompt: string;
    global?: Record<string, GlobalVariable>;
    tools?: ToolSet;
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
 *   tools: {...tools},
 * });
 *
 * streamText({
 *   llm: openai("gpt-4o"),
 *   systemPrompt: codeable.systemPrompt,
 *   tools: {codeable.tool},
 *   prompt: "What is the weather in Tokyo?",
 * });
 */
declare const codeable: ({ systemPrompt, global, tools, logger, llm, }: CodeableParams) => {
    system: string;
    tool: {
        description: string;
        inputSchema: zod.ZodObject<{
            functionDefinition: zod.ZodString;
        }, zod_v4_core.$strip>;
        outputSchema: zod.ZodObject<{
            code: zod.ZodString;
            logs: zod.ZodString;
            output: zod.ZodString;
        }, zod_v4_core.$strip>;
        execute: (input: zod.infer<typeof inputSchema>, previousResults: CodeableResult[]) => Promise<CodeableResult>;
    };
};

export { codeable };
