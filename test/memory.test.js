// Automated tests for Ella's session memory.
//
// These tests use a FAKE Agent, so they need no API key, no network,
// and cost nothing. They check that the server sends the right
// conversation history to the Agent, which is what "memory" means here.
//
// Run with: npm test

import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

let server;
let baseUrl;
let calls; // every input the fake Agent received, in order
let failNext; // when true, the fake Agent throws once

// A fake runAgent that behaves like the SDK's run():
// it returns the full history (input + reply) and a final text output.
async function fakeRunAgent(input) {
  calls.push(structuredClone(input));
  if (failNext) {
    failNext = false;
    throw new Error("Simulated OpenAI failure");
  }
  const reply = `reply #${calls.length}`;
  return {
    finalOutput: reply,
    history: [...input, { role: "assistant", content: reply }],
  };
}

function startServer() {
  return new Promise((resolve) => {
    const app = createApp({ runAgent: fakeRunAgent });
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
}

function stopServer() {
  return new Promise((resolve) => server.close(resolve));
}

async function chat(sessionId, prompt) {
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, prompt }),
  });
  return { status: res.status, body: await res.json() };
}

async function history(sessionId) {
  const res = await fetch(`${baseUrl}/api/history?sessionId=${encodeURIComponent(sessionId)}`);
  return (await res.json()).messages;
}

// Text of all user messages the Agent received in one call.
const userTexts = (input) => input.filter((i) => i.role === "user").map((i) => i.content);

beforeEach(async () => {
  calls = [];
  failNext = false;
  await startServer();
});

afterEach(stopServer);

test("first message sends only that message to the Agent", async () => {
  const { status, body } = await chat("s1", "Hello Ella");
  assert.equal(status, 200);
  assert.equal(body.response, "reply #1");
  assert.deepEqual(userTexts(calls[0]), ["Hello Ella"]);
});

test("Cookie test: second message includes the first turn", async () => {
  await chat("s1", "I have a dog named Cookie.");
  await chat("s1", "What is my dog's name?");

  const second = calls[1];
  assert.deepEqual(userTexts(second), ["I have a dog named Cookie.", "What is my dog's name?"]);
  // Ella's earlier reply is also part of the context.
  assert.ok(second.some((i) => i.role === "assistant" && i.content === "reply #1"));
});

test("history keeps growing over many turns", async () => {
  for (let i = 1; i <= 5; i++) await chat("s1", `message ${i}`);
  assert.equal(userTexts(calls[4]).length, 5);
  assert.equal(calls[4].filter((i) => i.role === "assistant").length, 4);
});

test("different sessions do not share history", async () => {
  await chat("alice", "I have a dog named Cookie.");
  await chat("bob", "What is my dog's name?");
  assert.deepEqual(userTexts(calls[1]), ["What is my dog's name?"]);
  assert.equal((await history("bob")).length, 2);
});

test("/api/history restores the conversation (page refresh)", async () => {
  await chat("s1", "Hi");
  await chat("s1", "How are you?");
  assert.deepEqual(await history("s1"), [
    { role: "user", text: "Hi" },
    { role: "persona", text: "reply #1", usedTools: [] },
    { role: "user", text: "How are you?" },
    { role: "persona", text: "reply #2", usedTools: [] },
  ]);
});

test("unknown session returns empty history", async () => {
  assert.deepEqual(await history("never-used"), []);
});

test("server restart clears memory", async () => {
  await chat("s1", "Remember me");
  await stopServer();
  await startServer(); // new createApp() = fresh in-memory store
  assert.deepEqual(await history("s1"), []);
  await chat("s1", "Do you remember me?");
  assert.deepEqual(userTexts(calls.at(-1)), ["Do you remember me?"]);
});

test("empty prompt is rejected", async () => {
  const { status } = await chat("s1", "   ");
  assert.equal(status, 400);
  assert.equal(calls.length, 0);
});

test("missing sessionId is rejected", async () => {
  const { status } = await chat(undefined, "Hello");
  assert.equal(status, 400);
  assert.equal(calls.length, 0);
});

test("a failed Agent call does not corrupt history", async (t) => {
  t.mock.method(console, "error", () => {}); // hide the expected error log
  await chat("s1", "first");
  failNext = true;
  const failed = await chat("s1", "this one fails");
  assert.equal(failed.status, 500);

  await chat("s1", "third");
  assert.deepEqual(userTexts(calls.at(-1)), ["first", "third"]);
  assert.equal((await history("s1")).length, 4);
});
