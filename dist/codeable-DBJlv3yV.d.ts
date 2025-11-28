import { z } from 'zod';
import { LanguageModel } from 'ai';

declare class StringLogger {
    private logs;
    private maxEntries;
    push(args: any[]): void;
    log(...args: any[]): void;
    info(...args: any[]): void;
    warn(...args: any[]): void;
    error(...args: any[]): void;
    debug(...args: any[]): void;
    toString(): string;
}

interface ToolOptions {
    experimental_context?: {
        logger?: StringLogger;
    };
    [key: string]: any;
}
interface ToolDef<TInput extends z.ZodSchema, TOutput extends z.ZodSchema> {
    inputSchema: TInput;
    outputSchema: TOutput;
    description: string;
    execute: (input: z.infer<TInput>, options?: ToolOptions) => Promise<z.infer<TOutput>>;
}
type ToolSet = Record<string, ToolDef<z.ZodSchema, z.ZodSchema>>;
declare function getToolDescriptions(tools: ToolSet): string;
declare function toolsToTypescript(tools: ToolSet): Promise<string>;

type GenerateFunc = (prompt: string) => Promise<{
    code: string;
}>;
declare const makeGenerateFunc: (llm: LanguageModel) => GenerateFunc;

interface GlobalVariable {
    description: string;
    typeDef: string;
    key: string;
    value: any;
}
type CodeableResult = {
    code: string;
    logs: string;
    output: string;
};
interface EvaluatorOptions {
    logger: StringLogger;
    tools: ToolSet;
    global: Record<string, GlobalVariable>;
}
type Evaluator = (code: string, options: EvaluatorOptions) => Promise<CodeableResult>;
interface SandboxState {
    [key: string]: any;
    console: StringLogger;
}
declare const makeSandboxState: (options: EvaluatorOptions) => Promise<SandboxState>;
declare const defaultEvaluator: Evaluator;
declare const globalVariableToTypescript: (global: Record<string, GlobalVariable>) => string;

declare const description = "codeable: a tool that can generate code to achieve a goal. Does not maintain state or context across calls.";
declare const inputSchema: z.ZodObject<{
    functionDefinition: z.ZodString;
}, z.core.$strip>;
declare const outputSchema: z.ZodObject<{
    code: z.ZodString;
    logs: z.ZodString;
    output: z.ZodString;
}, z.core.$strip>;
interface Params {
    systemPrompt: string;
    global: Record<string, GlobalVariable>;
    tools: ToolSet;
    generate: GenerateFunc;
    evaluator: Evaluator;
    logger: StringLogger;
}
declare const makeCodeable: ({ tools, generate, evaluator, global, systemPrompt, logger, }: Params) => {
    system: string;
    tool: {
        description: string;
        inputSchema: z.ZodObject<{
            functionDefinition: z.ZodString;
        }, z.core.$strip>;
        outputSchema: z.ZodObject<{
            code: z.ZodString;
            logs: z.ZodString;
            output: z.ZodString;
        }, z.core.$strip>;
        execute: (input: z.infer<typeof inputSchema>, previousResults: CodeableResult[]) => Promise<CodeableResult>;
    };
};

export { type CodeableResult as C, type EvaluatorOptions as E, type GlobalVariable as G, type Params as P, StringLogger as S, type ToolSet as T, type Evaluator as a, makeSandboxState as b, defaultEvaluator as c, description as d, type GenerateFunc as e, makeGenerateFunc as f, globalVariableToTypescript as g, type ToolDef as h, inputSchema as i, getToolDescriptions as j, makeCodeable as m, outputSchema as o, toolsToTypescript as t };
