import { T as ToolSet, C as CodeableResult, G as GlobalVariable } from './codeable-DBJlv3yV.mjs';
export { a as Evaluator, E as EvaluatorOptions, e as GenerateFunc, P as Params, S as StringLogger, h as ToolDef, c as defaultEvaluator, d as description, j as getToolDescriptions, g as globalVariableToTypescript, i as inputSchema, m as makeCodeable, f as makeGenerateFunc, b as makeSandboxState, o as outputSchema, t as toolsToTypescript } from './codeable-DBJlv3yV.mjs';
import 'zod';
import 'ai';

declare const createSystemPrompt: (options: {
    systemPrompt?: string;
    tools: ToolSet;
}) => string;
declare const createToolPrompt: (functionDescription: string, previousResults: CodeableResult[], options: {
    tools: ToolSet;
    global: Record<string, GlobalVariable>;
}) => Promise<string>;

export { CodeableResult, GlobalVariable, ToolSet, createSystemPrompt, createToolPrompt };
