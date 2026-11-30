// Live end-to-end memory test against the REAL OpenAI API.
//
// This costs a few tokens and needs OPENAI_API_KEY in .env, so it is
// NOT part of `npm test`. Run it with: npm run test:live
// Model answers vary, so this checks only that the reply mentions "Cookie".

import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

test("Ella remembers the dog's name (real OpenAI call)", { skip: !process.env.OPENAI_API_KEY && "OPENAI_API_KEY not set", timeout: 120_000 }, async () => {
  const server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  const base = `http://localhost:${server.address().port}`;

  const chat = async (prompt) => {
    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: "live-test", prompt }),
    });
    assert.equal(res.status, 200);
    return (await res.json()).response;
  };

  try {
    await chat("I have a dog named Cookie.");
    const answer = await chat("What is my dog's name? Answer in one short sentence.");
    console.log("Ella answered:", answer);
    assert.match(answer, /cookie/i);
  } finally {
    server.close();
  }
});
