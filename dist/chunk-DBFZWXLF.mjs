// src/evaluate.ts
import { Script, createContext } from "vm";
var makeSandboxState = async (options) => {
  const globals = Object.entries(options.global).reduce(
    (acc, [key, value]) => {
      acc[value.key] = value.value;
      return acc;
    },
    {}
  );
  const tools = Object.entries(options.tools).reduce(
    (acc, [key, value]) => {
      acc[key] = (args) => value.execute(args, {
        experimental_context: { logger: options.logger }
      });
      return acc;
    },
    {}
  );
  return {
    ...globals,
    ...tools,
    console: options.logger
  };
};
var defaultEvaluator = async (code, options) => {
  const sandbox = await makeSandboxState(options);
  const context = createContext(sandbox);
  const script = new Script(code, { filename: "codable.js" });
  const result = script.runInContext(context);
  await Promise.resolve(result);
  const main = context.main;
  const mainResult = await main();
  return {
    code,
    logs: sandbox.console.toString(),
    output: mainResult.toString()
  };
};
var globalVariableToTypescript = (global) => {
  return Object.entries(global).map(
    ([key, value]) => `- \`${key}\`: ${value.typeDef} // ${value.description}`
  ).join("\n");
};

// src/tools.ts
import { compile as compileJsonSchemaToTs } from "json-schema-to-typescript";
import {
  zodToTs,
  printNode as printNodeZodToTs,
  createTypeAlias
} from "zod-to-ts";
function getToolDescriptions(tools) {
  return Object.entries(tools).map(([_toolName, tool]) => {
    return `
- ${tool.description?.trim()}`;
  }).join("");
}
function toCamelCase(str) {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()).replace(/^[a-z]/, (letter) => letter.toUpperCase());
}
async function toolsToTypescript(tools) {
  let availableTools = "";
  let availableTypes = "";
  for (const [toolName, tool] of Object.entries(tools)) {
    const inputJsonType = tool.inputSchema.jsonSchema ? await compileJsonSchemaToTs(
      // @ts-expect-error TODO: fix this
      tool.inputSchema.jsonSchema,
      `${toCamelCase(toolName)}Input`,
      {
        format: false,
        bannerComment: " "
      }
    ) : printNodeZodToTs(
      createTypeAlias(
        zodToTs(tool.inputSchema, `${toCamelCase(toolName)}Input`).node,
        `${toCamelCase(toolName)}Input`
      )
    );
    const outputJsonType = (
      // @ts-expect-error TODO: fix this
      tool.outputSchema?.jsonSchema ? await compileJsonSchemaToTs(
        // @ts-expect-error TODO: fix this
        tool.outputSchema?.jsonSchema,
        `${toCamelCase(toolName)}Output`,
        {
          format: false,
          bannerComment: " "
        }
      ) : tool.outputSchema ? printNodeZodToTs(
        createTypeAlias(
          zodToTs(tool.outputSchema, `${toCamelCase(toolName)}Output`).node,
          `${toCamelCase(toolName)}Output`
        )
      ) : `interface ${toCamelCase(toolName)}Output { [key: string]: any }`
    );
    const InputType = inputJsonType.trim().replace("export interface", "interface");
    const OutputType = outputJsonType.trim().replace("export interface", "interface");
    availableTypes += `
${InputType}`;
    availableTypes += `
${OutputType}`;
    availableTools += `
	/*
	${tool.description?.trim()}
	*/`;
    availableTools += `
	${toolName}: (input: ${toCamelCase(
      toolName
    )}Input) => Promise<${toCamelCase(toolName)}Output>;`;
    availableTools += "\n";
  }
  availableTools = `
declare {${availableTools}}`;
  return `
  ${availableTypes}
  ${availableTools}
        `;
}

// src/prompts.ts
var createSystemPrompt = (options) => {
  return `
    ${options.systemPrompt ?? ""}

    You have access to the "codable" tool that can do different things: 
  
    ${getToolDescriptions(options.tools)} 
    
    If the user asks to do anything that be achieveable by the codable tool, then simply pass over control to it by giving it a simple function description and providing any necessary details or values it might need. Don't be too verbose.
    `;
};
function truncate(str, maxLength) {
  return str.length > maxLength ? str.slice(0, maxLength) + "..." : str;
}
var createToolPrompt = async (functionDescription, previousResults, options) => {
  const previousCodeableToolCallsSnippets = previousResults.map((call) => {
    const snippet = JSON.stringify({
      logs: truncate(call.logs, 512),
      output: truncate(call.output, 1024),
      code: truncate(call.code, 800)
    });
    return `- Previous Output: \`${snippet}\``;
  }).join("\n");
  return `You are a code generating machine.

  In addition to regular javascript, you can also use the following functions:

  ${await toolsToTypescript(options.tools)}    
  
  As well as access to the following global variables:
  
  ${globalVariableToTypescript(options.global)}

  Respond only with the code, nothing else. Output javascript code.

  Generate an async function called 'main' that achieves the goal. This async function doesn't accept any arguments.
  
  The function must either use console.log to log messages to the user, or return a value.

  ${previousResults.length > 0 ? "Here are previous runs:" : ""}
  ${previousCodeableToolCallsSnippets}

  Here is user input: ${functionDescription}`;
};

// src/logger.ts
import util from "util";
var StringLogger = class {
  constructor() {
    this.logs = [];
    this.maxEntries = 1e3;
  }
  push(args) {
    const message = util.format(...args);
    this.logs.push(message);
    if (this.logs.length > this.maxEntries) this.logs.shift();
  }
  log(...args) {
    this.push(args);
  }
  info(...args) {
    this.push(args);
  }
  warn(...args) {
    this.push(["[warn]", ...args]);
  }
  error(...args) {
    this.push(["[error]", ...args]);
  }
  debug(...args) {
    this.push(["[debug]", ...args]);
  }
  toString() {
    return this.logs.join("\n");
  }
};

// src/codeable.ts
import { z } from "zod";
var description = `codeable: a tool that can generate code to achieve a goal. Does not maintain state or context across calls.`;
var inputSchema = z.object({
  functionDefinition: z.string()
});
var outputSchema = z.object({
  code: z.string(),
  logs: z.string(),
  output: z.string()
});
var createCodeableTool = (params) => {
  return {
    description,
    inputSchema,
    outputSchema,
    execute: async (input, previousResults) => {
      const prompt = await createToolPrompt(
        input.functionDefinition,
        previousResults,
        params
      );
      const result = await params.generate(prompt);
      try {
        const evaluatedResult = await params.evaluator(result.code, {
          logger: params.logger,
          global: params.global,
          tools: params.tools
        });
        return evaluatedResult;
      } catch (error) {
        return {
          code: result.code,
          logs: `Error evaluating code: ${error}`,
          output: "Error"
        };
      }
    }
  };
};
var makeCodeable = ({
  tools,
  generate,
  evaluator,
  global = {},
  systemPrompt = "",
  logger = new StringLogger()
}) => {
  return {
    system: createSystemPrompt({ tools, systemPrompt }),
    tool: createCodeableTool({
      tools,
      generate,
      evaluator,
      global,
      logger
    })
  };
};

// src/generate.ts
import { z as z2 } from "zod";
import { generateObject } from "ai";
var makeGenerateFunc = (llm) => async (prompt) => {
  const result = await generateObject({
    model: llm,
    schema: z2.object({
      code: z2.string()
    }),
    prompt
  });
  return result.object;
};

export {
  makeSandboxState,
  defaultEvaluator,
  globalVariableToTypescript,
  getToolDescriptions,
  toolsToTypescript,
  createSystemPrompt,
  createToolPrompt,
  StringLogger,
  description,
  inputSchema,
  outputSchema,
  makeCodeable,
  makeGenerateFunc
};
