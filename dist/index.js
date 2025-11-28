"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  StringLogger: () => StringLogger,
  createSystemPrompt: () => createSystemPrompt,
  createToolPrompt: () => createToolPrompt,
  defaultEvaluator: () => defaultEvaluator,
  description: () => description,
  getToolDescriptions: () => getToolDescriptions,
  globalVariableToTypescript: () => globalVariableToTypescript,
  inputSchema: () => inputSchema,
  makeCodeable: () => makeCodeable,
  makeGenerateFunc: () => makeGenerateFunc,
  makeSandboxState: () => makeSandboxState,
  outputSchema: () => outputSchema,
  toolsToTypescript: () => toolsToTypescript
});
module.exports = __toCommonJS(index_exports);

// src/codeable.ts
var import_zod = require("zod");

// src/evaluate.ts
var import_node_vm = require("vm");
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
  const context = (0, import_node_vm.createContext)(sandbox);
  const script = new import_node_vm.Script(code, { filename: "codable.js" });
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
var import_json_schema_to_typescript = require("json-schema-to-typescript");
var import_zod_to_ts = require("zod-to-ts");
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
    const inputJsonType = tool.inputSchema.jsonSchema ? await (0, import_json_schema_to_typescript.compile)(
      // @ts-expect-error TODO: fix this
      tool.inputSchema.jsonSchema,
      `${toCamelCase(toolName)}Input`,
      {
        format: false,
        bannerComment: " "
      }
    ) : (0, import_zod_to_ts.printNode)(
      (0, import_zod_to_ts.createTypeAlias)(
        (0, import_zod_to_ts.zodToTs)(tool.inputSchema, `${toCamelCase(toolName)}Input`).node,
        `${toCamelCase(toolName)}Input`
      )
    );
    const outputJsonType = (
      // @ts-expect-error TODO: fix this
      tool.outputSchema?.jsonSchema ? await (0, import_json_schema_to_typescript.compile)(
        // @ts-expect-error TODO: fix this
        tool.outputSchema?.jsonSchema,
        `${toCamelCase(toolName)}Output`,
        {
          format: false,
          bannerComment: " "
        }
      ) : tool.outputSchema ? (0, import_zod_to_ts.printNode)(
        (0, import_zod_to_ts.createTypeAlias)(
          (0, import_zod_to_ts.zodToTs)(tool.outputSchema, `${toCamelCase(toolName)}Output`).node,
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
var import_node_util = __toESM(require("util"));
var StringLogger = class {
  constructor() {
    this.logs = [];
    this.maxEntries = 1e3;
  }
  push(args) {
    const message = import_node_util.default.format(...args);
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
var description = `codeable: a tool that can generate code to achieve a goal. Does not maintain state or context across calls.`;
var inputSchema = import_zod.z.object({
  functionDefinition: import_zod.z.string()
});
var outputSchema = import_zod.z.object({
  code: import_zod.z.string(),
  logs: import_zod.z.string(),
  output: import_zod.z.string()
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
var import_zod2 = require("zod");
var import_ai = require("ai");
var makeGenerateFunc = (llm) => async (prompt) => {
  const result = await (0, import_ai.generateObject)({
    model: llm,
    schema: import_zod2.z.object({
      code: import_zod2.z.string()
    }),
    prompt
  });
  return result.object;
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  StringLogger,
  createSystemPrompt,
  createToolPrompt,
  defaultEvaluator,
  description,
  getToolDescriptions,
  globalVariableToTypescript,
  inputSchema,
  makeCodeable,
  makeGenerateFunc,
  makeSandboxState,
  outputSchema,
  toolsToTypescript
});
