import { z } from "zod";
import { StringLogger } from "./logger";
import { compile as compileJsonSchemaToTs } from "json-schema-to-typescript";
import {
  zodToTs,
  printNode as printNodeZodToTs,
  createTypeAlias,
} from "zod-to-ts";

interface ToolOptions {
  experimental_context?: { logger?: StringLogger };
  [key: string]: any;
}

export interface ToolDef<
  TInput extends z.ZodSchema,
  TOutput extends z.ZodSchema,
> {
  inputSchema: TInput;
  outputSchema: TOutput;
  description: string;
  execute: (
    input: z.infer<TInput>,
    options?: ToolOptions
  ) => Promise<z.infer<TOutput>>;
}

export type ToolSet = Record<string, ToolDef<z.ZodSchema, z.ZodSchema>>;

export function getToolDescriptions(tools: ToolSet) {
  return Object.entries(tools)
    .map(([_toolName, tool]) => {
      return `\n- ${tool.description?.trim()}`;
    })
    .join("");
}

function toCamelCase(str: string) {
  return str
    .replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
    .replace(/^[a-z]/, (letter) => letter.toUpperCase());
}

export async function toolsToTypescript(tools: ToolSet) {
  let availableTools = "";
  let availableTypes = "";

  for (const [toolName, tool] of Object.entries(tools)) {
    // @ts-expect-error TODO: fix this
    const inputJsonType = tool.inputSchema.jsonSchema
      ? await compileJsonSchemaToTs(
          // @ts-expect-error TODO: fix this
          tool.inputSchema.jsonSchema,
          `${toCamelCase(toolName)}Input`,
          {
            format: false,
            bannerComment: " ",
          }
        )
      : printNodeZodToTs(
          createTypeAlias(
            zodToTs(tool.inputSchema, `${toCamelCase(toolName)}Input`).node,
            `${toCamelCase(toolName)}Input`
          )
        );

    const outputJsonType =
      // @ts-expect-error TODO: fix this
      tool.outputSchema?.jsonSchema
        ? await compileJsonSchemaToTs(
            // @ts-expect-error TODO: fix this
            tool.outputSchema?.jsonSchema,
            `${toCamelCase(toolName)}Output`,
            {
              format: false,
              bannerComment: " ",
            }
          )
        : tool.outputSchema
          ? printNodeZodToTs(
              createTypeAlias(
                zodToTs(tool.outputSchema, `${toCamelCase(toolName)}Output`)
                  .node,
                `${toCamelCase(toolName)}Output`
              )
            )
          : `interface ${toCamelCase(toolName)}Output { [key: string]: any }`;

    const InputType = inputJsonType
      .trim()
      .replace("export interface", "interface");

    const OutputType = outputJsonType
      .trim()
      .replace("export interface", "interface");

    availableTypes += `\n${InputType}`;
    availableTypes += `\n${OutputType}`;
    availableTools += `\n\t/*\n\t${tool.description?.trim()}\n\t*/`;
    availableTools += `\n\t${toolName}: (input: ${toCamelCase(
      toolName
    )}Input) => Promise<${toCamelCase(toolName)}Output>;`;
    availableTools += "\n";
  }

  availableTools = `\ndeclare {${availableTools}}`;

  return `
  ${availableTypes}
  ${availableTools}
        `;
}
