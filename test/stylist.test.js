// Automated tests for Ella's special function: the styling tool.
// Offline: no API key, no network. Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestOutfit, stylistTool, OCCASIONS, WEATHERS, wardrobe } from "../src/tools/stylist.js";
import { ellaAgent } from "../src/agent.js";
import { createApp } from "../src/app.js";

test("every occasion × weather combination returns a complete outfit", () => {
  for (const occasion of OCCASIONS) {
    for (const weather of WEATHERS) {
      const result = suggestOutfit({ occasion, weather });
      for (const part of ["top", "bottom", "shoes", "layer", "accessory"]) {
        assert.ok(result.outfit[part], `${occasion}/${weather} is missing ${part}`);
      }
      assert.equal(result.tips.length, 2);
    }
  }
});

test("outfit combines occasion and weather data", () => {
  const result = suggestOutfit({ occasion: "interview", weather: "rainy" });
  assert.equal(result.outfit.top, wardrobe.occasions.interview.top);
  assert.equal(result.outfit.layer, wardrobe.weather.rainy.layer);
});

test("pet_friendly adds pet-owner tips", () => {
  const result = suggestOutfit({ occasion: "casual", weather: "mild", pet_friendly: true });
  assert.equal(result.tips.length, 2 + wardrobe.pet_tips.length);
  assert.ok(result.tips.some((t) => t.includes("lint roller")));
});

test("unknown occasion or weather throws a helpful error", () => {
  assert.throws(() => suggestOutfit({ occasion: "wedding", weather: "mild" }), /Unknown occasion/);
  assert.throws(() => suggestOutfit({ occasion: "work", weather: "snowy" }), /Unknown weather/);
});

test("Ella's Agent has the suggest_outfit tool", () => {
  assert.equal(stylistTool.name, "suggest_outfit");
  assert.ok(ellaAgent.tools.some((t) => t.name === "suggest_outfit"));
});

test("tool schema only allows known occasions and weather", () => {
  const schema = stylistTool.parameters;
  assert.deepEqual(schema.properties.occasion.enum, OCCASIONS);
  assert.deepEqual(schema.properties.weather.enum, WEATHERS);
});

test("/api/chat returns usedTools and keeps them after refresh", async () => {
  // Fake Agent run that pretends Ella called the styling tool.
  const fakeRunAgent = async (input) => ({
    finalOutput: "Wear the navy trousers!",
    history: [...input, { role: "assistant", content: "Wear the navy trousers!" }],
    newItems: [
      { type: "tool_call_item", rawItem: { name: "suggest_outfit" } },
      { type: "tool_call_output_item", rawItem: {} },
      { type: "message_output_item", rawItem: {} },
    ],
  });
  const server = createApp({ runAgent: fakeRunAgent }).listen(0);
  await new Promise((r) => server.once("listening", r));
  const base = `http://localhost:${server.address().port}`;

  try {
    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: "style", prompt: "What should I wear?" }),
    });
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(body.usedTools, ["suggest_outfit"]);

    const history = await (await fetch(`${base}/api/history?sessionId=style`)).json();
    assert.deepEqual(history.messages[1].usedTools, ["suggest_outfit"]);
  } finally {
    server.close();
  }
});
