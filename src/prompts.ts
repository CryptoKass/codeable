import {
  CodeableResult,
  GlobalVariable,
  globalVariableToTypescript,
} from "./evaluate";
import { ToolSet, getToolDescriptions, toolsToTypescript } from "./tools";

// createSystemPrompt creates a system prompt to be passed to the main agent that will be using
// the codeable tool.
export const createSystemPrompt = (options: {
  systemPrompt?: string;
  tools: ToolSet;
}) => {
  return `
${options.systemPrompt ?? ""}
You have access to the "codeable" tool that can do different things: 
  
${getToolDescriptions(options.tools)} 
    
If the user asks to do anything that be achieveable by the codeable tool, then simply pass over control to it by giving it a simple function description and providing any necessary details or values it might need. Don't be too verbose.
`;
};
function truncate(str: string, maxLength: number) {
  return str.length > maxLength ? str.slice(0, maxLength) + "..." : str;
}

// createToolPrompt creates a prompt use by the codeable tool to generate code.
export const createToolPrompt = async (
  functionDescription: string,
  previousResults: CodeableResult[],
  options: { tools: ToolSet; global: Record<string, GlobalVariable> }
) => {
  const previousCodeableToolCallsSnippets = previousResults
    .map((call) => {
      const snippet = JSON.stringify({
        logs: truncate(call.logs, 512),
        output: truncate(call.output, 1024),
        code: truncate(call.code, 800),
      });
      return `- Previous Output: \`${snippet}\``;
    })
    .join("\n");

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
