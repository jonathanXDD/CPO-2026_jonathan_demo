// Ella's special function: a styling tool.
//
// suggestOutfit() is a plain function that builds an outfit from our own
// wardrobe data. stylistTool wraps it so the Agent can call it.
// The model decides WHEN to use the tool; our data decides WHAT it returns.

import { readFileSync } from "node:fs";
import { tool } from "@openai/agents";
import { z } from "zod";

export const wardrobe = JSON.parse(
  readFileSync(new URL("../data/wardrobe.json", import.meta.url), "utf8")
);

export const OCCASIONS = Object.keys(wardrobe.occasions);
export const WEATHERS = Object.keys(wardrobe.weather);

// Build one outfit suggestion. Throws on unknown values so mistakes are visible.
export function suggestOutfit({ occasion, weather, pet_friendly = false }) {
  const base = wardrobe.occasions[occasion];
  const climate = wardrobe.weather[weather];
  if (!base) throw new Error(`Unknown occasion "${occasion}". Use one of: ${OCCASIONS.join(", ")}`);
  if (!climate) throw new Error(`Unknown weather "${weather}". Use one of: ${WEATHERS.join(", ")}`);

  return {
    occasion,
    weather,
    outfit: {
      top: base.top,
      bottom: base.bottom,
      shoes: base.shoes,
      layer: climate.layer,
      accessory: base.accessory,
    },
    tips: [base.tip, climate.tip, ...(pet_friendly ? wardrobe.pet_tips : [])],
  };
}

// The Agent tool. The Zod schema limits the model to valid values.
export const stylistTool = tool({
  name: "suggest_outfit",
  description:
    "Get an outfit suggestion from Ella's wardrobe notes for a given occasion and weather. " +
    "Use this whenever the user asks what to wear.",
  parameters: z.object({
    occasion: z.enum(OCCASIONS).describe("The closest matching occasion."),
    weather: z.enum(WEATHERS).describe("The expected weather. Use 'mild' if unknown."),
    pet_friendly: z.boolean().describe("True if the user mentioned having a pet that sheds."),
  }),
  execute: async (input) => suggestOutfit(input),
});
