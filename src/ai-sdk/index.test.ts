import { describe, it, expect } from "vitest";
import { z } from "zod";
import { generateText, stepCountIs, tool } from "ai";
import { codeable } from "./index";
import { openai } from "@ai-sdk/openai";

describe("codeable ai-sdk integration", () => {
  it("should execute generated code and return expected result", async () => {
    // 1. Define the tool we want to use
    const weatherTool = tool({
      description: "Get the weather for a specified location",
      inputSchema: z.object({
        location: z
          .string()
          .describe(
            "The location to get the weather for e.g. Tokyo, New York, etc."
          ),
      }),
      outputSchema: z.object({
        temperature: z.number(),
        condition: z.string(),
      }),
      execute: async ({ location }: { location: string }) => {
        console.log(`Executing weather tool for ${location}`);
        return { temperature: 25, condition: "Sunny" };
      },
    });

    // 2. Define the model we want to use
    const llm = openai("gpt-4o");

    // 3. Initialize codeable with the model and tools
    const myCodeable = codeable({
      systemPrompt: "You are a helpful assistant.",
      llm: llm,
      tools: { weather: weatherTool },
    });

    // 5. Run the text generation
    console.log("Running text generation", myCodeable.system);
    const result = await generateText({
      model: llm,
      system: myCodeable.system,
      tools: { codeable: myCodeable.tool },
      stopWhen: stepCountIs(5),
      prompt: "Check the weather in Tokyo. Short answer.",
    });

    //   console.log(result.usage);
    result.steps.forEach((step) => {
      console.log(step.content);
    });

    // 6. Assert
    expect(result.text).include("25");
  });
}, 100_000);
