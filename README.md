# AI Persona 2026 — Student Demo

This is the student starter project for the Creative Product Design course. It includes a working AI Persona named **Ella**, an OpenAI Agent, a small Express server, and a browser-based chat interface.

**Learning goal:** design an AI's behavior by changing its surrounding application, instructions, and context — without retraining the underlying language model.

## Class challenges

1. **Clone and run** this project on your own computer.
2. **Publish your own copy** to a new GitHub repository.
3. Use **AI-assisted coding** to give Ella **session memory**, so she can recall earlier messages in the same conversation.
4. **Extend the Persona creatively** and demonstrate how your design changes its behavior.

Start by confirming the original version works. **Do not add memory before testing the original behavior.**

## Before you begin

- Install **Git**, **VS Code**, and a current **Node.js LTS** release (Node.js 22 or later is recommended).
- Have a **GitHub account**. This teacher repository is private: you need access permission to clone it.
- Have an **OpenAI API key** with available API credits and access to the model specified in the project's configuration. ChatGPT subscriptions and API billing are separate.

Check your terminal:

~~~bash
git --version
node --version
npm --version
~~~

## 1. Clone the repository

In VS Code, use **Source Control → Clone Repository**, paste the repository URL, and select a local folder. Or use the terminal:

~~~bash
git clone https://github.com/weichichien/ai-persona-2026-student-demo.git
cd ai-persona-2026-student-demo
~~~

Open the cloned project folder in VS Code. If GitHub reports a permission error, confirm that your GitHub account has access to this private repository.

## 2. Install dependencies and configure the API key

Open the **VS Code Terminal** in the project folder:

~~~bash
npm install
~~~

Make a copy of **.env.example** in the project root and name the copy **.env**. Edit the copy:

~~~dotenv
OPENAI_API_KEY=your_actual_openai_api_key
OPENAI_MODEL=gpt-5.6-luna
~~~

Use a model available to your API project if the configured model is not accessible. Never put your real API key in source files, screenshots, or GitHub commits. **.env is excluded by .gitignore**.

**Use npm install rather than npm ci for this starter repository.** The currently committed package-lock.json may be synchronized with package.json by npm install; keep the lockfile rather than deleting it.

## 3. Run the Persona web app

~~~bash
npm start
~~~

Open **http://localhost:3000** in your browser. You should see Ella and be able to send her messages. The API key remains on the local server, not in the browser code.

Keep the terminal open while using the website. Press **Ctrl+C** in the terminal to stop the server. To run the terminal demos below, use a second terminal or stop the server first.

## 4. Explore the three terminal demos

These scripts are retained as independent teaching demonstrations. Run them from the project root after installing dependencies and configuring .env.

| Command | What it demonstrates |
| --- | --- |
| `node scripts/test-openai.js` | A basic OpenAI Responses API request to verify authentication and connectivity. |
| `node scripts/prompt-openai.js` | A direct prompt/response call without an Agent. Type one question in the terminal. |
| `npm run prompt:agent` | A minimal Agent implemented with the OpenAI Agents SDK. Type one question and compare the behavior with the direct call. |

The minimal Agent in **src/agent.js** is intentionally separate from **ellaAgent**. These scripts do **not** provide session memory. They each make an independent request and require a working network connection, valid API credentials, and model access.

## 5. Make this project your own GitHub repository

Cloning does **not** automatically create a repository under your GitHub account. In the cloned folder, Git's **origin** initially points to the teacher's repository.

1. On GitHub, choose **New repository**. Give it a new name (for example, `my-ai-persona`), choose **Private** unless you have a reason to publish it, and **do not** initialize it with a README, .gitignore, or license.
2. In VS Code's terminal, check the existing remote, replace it with your new repository's URL, and push:

~~~bash
git remote -v
git remote set-url origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
~~~

Replace **YOUR_USERNAME** and **YOUR_REPOSITORY** with your own GitHub information. Check `git remote -v` again: **origin should point to your account, not to the teacher's repository**. Refresh your new GitHub repository page to confirm the files arrived.

These steps publish the **source code** to GitHub; they do not deploy a public website. The application still runs locally with `npm start`.

Before every push, review changed files and confirm that **.env and your API key are not included**.

## 6. Challenge: give Ella session memory

The original app intentionally has **no conversation memory**. The browser displays earlier messages, but the server currently sends **only the newest prompt** to the Agent. Try this before changing any code:

> User: I have a dog named Cookie.
>
> User: What is my dog's name?

Today, the second request does not automatically contain the first one. Your task is to use **Copilot, Codex, or another AI-assisted coding tool** to design and implement **session memory**: Ella should use previous turns in the **same conversation** when responding.

**Minimum acceptance criteria:**

- Ella correctly answers the two-turn Cookie test in one conversation.
- Earlier messages are actually provided to the Agent or otherwise carried through an appropriate conversation mechanism; showing old messages only in the browser does not count.
- Conversations from different users or sessions do not accidentally share one global history.
- The original web chat still works after your changes.

Start by asking your coding assistant to **inspect `src/index.js` and `public/app.js`, propose an implementation plan, then make changes**. Test the result rather than assuming generated code is correct. Persistent memory across browser sessions is an **optional extension**, not a requirement for the first challenge.

### Implementation in this copy

Session memory is now implemented. Every new message is sent to the Agent **together with the full conversation history** of the current session.

#### How it works

- **Browser (`public/app.js`)** — each tab creates a `sessionId` with `crypto.randomUUID()` and stores it in `sessionStorage`. The id is sent with every `/api/chat` request. On page load, the app calls `/api/history` and redraws earlier messages.
- **Server (`src/app.js`)** — an in-memory `Map` stores one conversation per `sessionId`:
  - `history`: the full Agent input items. On each turn the server runs `run(ellaAgent, [...history, newUserMessage])`, then saves `result.history`.
  - `messages`: a simple `{ role, text }` list used only to restore the UI.

#### API

| Endpoint | Purpose |
| --- | --- |
| `POST /api/chat` | Body `{ prompt, sessionId }`. Runs the Agent with all previous turns of this session and returns `{ response }`. |
| `GET /api/history?sessionId=...` | Returns `{ messages }` for the session so the page can be restored after a refresh. |

#### Lifetime of the memory

| Action | Conversation history |
| --- | --- |
| Refresh the page | Kept (same `sessionId` in `sessionStorage`, history still in server memory) |
| Restart the server (`npm start` again) | Cleared (history only lives in server memory) |
| Close the tab or open a new tab | New conversation (new `sessionId`) |

Different tabs or users get different `sessionId`s, so they never share one history.

**Known limitation:** history length is unlimited, so very long conversations make every request larger (more tokens). Keeping only the most recent N turns would be a possible improvement.

#### Automated tests

The routes live in `createApp()` in `src/app.js`, and `src/index.js` only starts the server. Because of this split, tests can create the app with a **fake Agent** and run without an API key.

~~~bash
npm test           # offline memory tests: fake Agent, no API key, no cost
npm run test:live  # one real OpenAI call: the Cookie test (needs .env)
~~~

`test/memory.test.js` (built-in `node:test`, no extra packages) checks:

| Test | What it proves |
| --- | --- |
| First message | Only the new message is sent on the first turn. |
| Cookie test | The second turn's Agent input contains the first question **and** Ella's first reply. |
| Many turns | History keeps growing correctly over 5 turns. |
| Session isolation | Two `sessionId`s never see each other's messages. |
| Page refresh | `/api/history` returns the full conversation in order. |
| Unknown session | Returns an empty history. |
| Server restart | A new `createApp()` starts with empty memory. |
| Validation | Empty prompt or missing `sessionId` gives `400` and never calls the Agent. |
| Agent failure | A failed OpenAI call returns `500` and does not add anything to the history. |

`test/memory.live.test.js` runs the real Cookie test: "I have a dog named Cookie." → "What is my dog's name?" and checks that the answer contains "Cookie". It is skipped when `OPENAI_API_KEY` is missing.

Latest result: `npm test` 10/10 passed; `npm run test:live` passed (Ella answered "Your dog’s name is Cookie.").

Commit and push your working result:

~~~bash
git status
git add .
git commit -m "Add session memory to AI Persona"
git push
~~~

Review `git status` and staged files before committing. If `git add .` staged anything sensitive, unstage it first.

## 7. Creative extension

Once session memory works, develop at least one idea of your own. For example: redesign Ella's personality or role, introduce multiple Personas, add a visible memory/reset control, improve the interview interface, or let the Persona use a tool.

Explain what you changed, why you chose it, and how you verified the behavior. Commit and push this iteration separately so your Git history shows the development process.

### Variation in this copy: Ella the Stylist

#### Plan

**Idea:** Ella is a fashion designer, so her special function is **styling advice backed by a real Agent tool**. When the user asks what to wear, Ella calls a `suggest_outfit` tool, gets a concrete outfit from a local wardrobe data file, and then explains it in her own cheerful, practical voice. Her personality stays the same: she prefers practical, durable choices over trends and loves pets.

**Why a tool?** Ella's normal answers come only from the language model. With a tool, part of her answer comes from **data we designed and control**. This shows how an Agent's behavior can change without retraining the model.

**Steps**

1. **Wardrobe data:** `src/data/wardrobe.json` stores outfits for 6 occasions (`work`, `interview`, `date`, `casual`, `party`, `outdoor`), extra layers for 4 kinds of weather (`hot`, `mild`, `cold`, `rainy`), and pet-owner tips.
2. **Tool:** `src/tools/stylist.js` has two parts:
   - `suggestOutfit({ occasion, weather, pet_friendly })`, a plain function that builds the outfit from the data. It is easy to test.
   - `stylistTool`, which wraps that function with `tool()` from the Agents SDK and a Zod schema, so the model can only send valid values.
3. **Agent:** in `src/agent.js`, `ellaAgent` gets `tools: [stylistTool]` plus an instruction: "when someone asks what to wear, call the tool first, then answer in your own words. Don't just read out the list."
4. **Server:** `POST /api/chat` also returns `usedTools`, the names of the tools Ella called. These are saved in the session messages so they come back after a page refresh.
5. **UI:** when Ella used the tool, her message shows a small 👗 *Used styling tool* tag.
6. **Tests:**
   - unit tests for `suggestOutfit`, covering every occasion and weather plus invalid input
   - a server test that `usedTools` is passed through and saved in history
   - a live test where a real outfit question must make Ella call the tool

**Out of scope:** real weather data and images. Ella asks the user about the weather rather than looking it up.

#### Result

Implemented as planned:

| File | Change |
| --- | --- |
| `src/data/wardrobe.json` | New. Outfits for 6 occasions, layers for 4 kinds of weather, pet-owner tips. |
| `src/tools/stylist.js` | New. `suggestOutfit()` plus the `suggest_outfit` Agent tool, with a Zod schema. |
| `src/agent.js` | `ellaAgent` now has `tools: [stylistTool]` and styling instructions. |
| `src/app.js` | `/api/chat` returns `usedTools`; they are saved in the session messages. |
| `public/app.js`, `public/style.css` | 👗 *Used styling tool* tag under Ella's message (also restored after refresh). New greeting mentions styling. |

**Try it:** run `npm start` and ask something like *"I have a job interview tomorrow and it's going to rain. I have a cat. What should I wear?"*

#### Tests

- `npm test` now runs 17 offline tests. The 7 new ones in `test/stylist.test.js` check:
  - all 24 occasion × weather combinations give a complete outfit
  - occasion and weather data are combined correctly
  - pet tips are added only when `pet_friendly` is true
  - unknown values give a helpful error
  - the tool is attached to Ella and its schema only allows known values
  - `usedTools` is returned by `/api/chat` and saved in `/api/history`
- `npm run test:live` adds `test/stylist.live.test.js`, which asks a real outfit question and checks that Ella called `suggest_outfit`.

**Debugging note:** after the change, the old page-refresh memory test failed because Ella's saved messages now include `usedTools: []`. The test expectation was updated; the behavior itself was correct.

**Latest result:** 17/17 offline tests passed; both live tests passed. In the live outfit test, Ella called `suggest_outfit` and answered: *"I'd wear a crisp cream blouse with tailored navy trousers, polished loafers or low heels, and a smart hooded trench… the mid-tone fabrics will hide cat hair better than black wool or velvet."* A normal question ("What is your favorite movie?") did **not** call the tool.

## Project structure

~~~text
public/
  index.html             Browser page
  style.css              Visual design
  app.js                 Front-end chat interaction
  assets/                Persona images
src/
  index.js               Server entry point (API key check, listen)
  app.js                 createApp(): Express routes and session memory
  agent.js               Minimal Agent and Persona Agent instructions
  personas/001.json      Ella's profile and behavior guidance
  data/wardrobe.json     Styling data used by Ella's tool
  tools/stylist.js       suggest_outfit Agent tool
test/
  memory.test.js         Offline memory tests (fake Agent)
  memory.live.test.js    Real OpenAI Cookie test (npm run test:live)
  stylist.test.js        Offline styling tool tests
  stylist.live.test.js   Real OpenAI styling tool test (npm run test:live)
scripts/
  test-openai.js         API connectivity demo
  prompt-openai.js       Direct Responses API demo
  prompt-agent.js        Minimal Agent demo
.env.example             Safe example of local environment variables
.gitignore               Excludes secrets and local dependencies
package.json             Dependencies and npm scripts
package-lock.json        Dependency lockfile
~~~

Persona identity, interests, and behavior guidelines live in **src/personas/001.json**. **src/agent.js** turns this data into Agent instructions. The back end in **src/app.js** handles requests to OpenAI and keeps per-session conversation history in memory; **public/app.js** controls the browser conversation and restores it after a page refresh.

## Troubleshooting

- **Clone fails:** confirm GitHub login and permission to access the private teacher repository.
- **npm install fails:** check Node.js and npm versions, internet access, and package-manager error output.
- **Missing OPENAI_API_KEY:** check that a real **.env** file exists in the project root.
- **Authentication, quota, or model error:** confirm your API key, billing/credits, and access to the configured model.
- **Cannot open the page:** make sure `npm start` is still running and check the URL and port shown in the terminal.
- **Memory seems to work only in the interface:** inspect the requests to `/api/chat` and confirm earlier turns reach the Agent.

Do not publish API keys, personal interview data, or material you do not have permission to distribute.
