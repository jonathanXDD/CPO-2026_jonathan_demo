// Live test: a real outfit question should make Ella call her styling tool.
// Needs OPENAI_API_KEY in .env and costs a few tokens. Run with: npm run test:live

import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

test("Ella uses the styling tool for an outfit question (real OpenAI call)", { skip: !process.env.OPENAI_API_KEY && "OPENAI_API_KEY not set", timeout: 120_000 }, async () => {
  const server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  const base = `http://localhost:${server.address().port}`;

  try {
    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: "live-stylist",
        prompt: "I have a job interview tomorrow and it's going to rain. I also have a cat that sheds a lot. What should I wear?",
      }),
    });
    const body = await res.json();
    console.log("usedTools:", body.usedTools);
    console.log("Ella answered:", body.response);
    assert.equal(res.status, 200);
    assert.ok(body.usedTools.includes("suggest_outfit"), "Ella did not call the styling tool");
  } finally {
    server.close();
  }
});
