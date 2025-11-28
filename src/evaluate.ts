import { Script, createContext } from "node:vm";
import { ToolSet } from "./tools";
import { StringLogger } from "./logger";

// GlobalVariable is a global variable that is available to the code
// with a decription to be understood by the LLM.
export interface GlobalVariable {
  description: string;
  typeDef: string;
  key: string;
  value: any;
}

export type CodeableResult = { code: string; logs: string; output: string };
export interface EvaluatorOptions {
  logger: StringLogger;
  tools: ToolSet;
  global: Record<string, GlobalVariable>;
}

// Evaluator is a function that evaluates javascript code and returns the code, logs and output.
export type Evaluator = (
  code: string,
  options: EvaluatorOptions
) => Promise<CodeableResult>;

interface SandboxState {
  [key: string]: any;
  console: StringLogger;
}

export const makeSandboxState = async (
  options: EvaluatorOptions
): Promise<SandboxState> => {
  // extract only the key and values from the global variables
  const globals = Object.entries(options.global).reduce(
    (acc, [key, value]) => {
      acc[value.key] = value.value;
      return acc;
    },
    {} as Record<string, any>
  );

  // extract only the key and functions from the tools
  const tools = Object.entries(options.tools).reduce(
    (acc, [key, value]) => {
      // acc[key] = value.execute!;
      acc[key] = (args: any) =>
        (value.execute as any)(args, {
          experimental_context: { logger: options.logger },
        });

      return acc;
    },
    {} as Record<string, CallableFunction>
  );

  return {
    ...globals,
    ...tools,
    console: options.logger,
  };
};

export const defaultEvaluator: Evaluator = async (code, options) => {
  // 1. create a sandbox state and script
  const sandbox = await makeSandboxState(options);
  const context = createContext(sandbox);
  const script = new Script(code, { filename: "codable.js" });
  // 2. run the script and wait for it to complete
  const result = script.runInContext(context);
  await Promise.resolve(result);
  // 3. run the main function
  // run main
  const main = context.main;
  const mainResult = await main();
  // 4. return the code, logs and output
  return {
    code,
    logs: sandbox.console.toString(),
    output: (mainResult ?? "").toString(),
  };
};

export const globalVariableToTypescript = (
  global: Record<string, GlobalVariable>
) => {
  return Object.entries(global)
    .map(
      ([key, value]) => `- \`${key}\`: ${value.typeDef} // ${value.description}`
    )
    .join("\n");
};
