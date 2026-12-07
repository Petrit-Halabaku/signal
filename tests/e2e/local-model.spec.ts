import http from "node:http";
import { queryLocalStack } from "../../scripts/local-stack.mjs";
import { expect, test, type Page } from "@playwright/test";
import { operators, signIn, temporaryOperator } from "./local-fixtures";

// This server runs the same production build configured for the approved
// local model (D-32, playwright.config.ts). CI has no runtime or weights:
// the first test checks the unavailable state, and the second serves canned
// replies from a stub runtime on the pinned loopback port. No model is
// loaded and no inference runs. The port matches localModelPort in
// playwright.config.ts.
const origin = "http://127.0.0.1:3102";
const runtimePort = 9931;
const modelId = "granite-4.2-3b-q4-k-m";
const question =
  "What questions should I ask when comparing term and whole life insurance?";
test.use({ baseURL: origin, trace: "off" });
// Both tests depend on what listens on the runtime port.
test.describe.configure({ mode: "serial" });

async function runtimeListening() {
  try {
    await fetch(`http://127.0.0.1:${runtimePort}/health`, {
      signal: AbortSignal.timeout(1_000),
    });
    return true;
  } catch {
    return false;
  }
}

function draftReply(text: string) {
  return JSON.stringify({
    status: "draft",
    text,
    evidenceQuotes: [question],
    abstainReason: null,
  });
}

// A loopback stand-in for the runtime that answers each completion request
// with the next canned reply and records what the application sent.
async function stubRuntime(replies: { content: string; finish?: string }[]) {
  const received: { model: unknown; authorization: boolean }[] = [];
  const server = http.createServer((request, response) => {
    if (request.method === "GET" && request.url === "/health") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ status: "ok" }));
      return;
    }
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk: string) => (body += chunk));
    request.on("end", () => {
      const reply = replies.shift();
      if (
        request.method !== "POST" ||
        request.url !== "/v1/chat/completions" ||
        !reply
      ) {
        response.writeHead(404).end();
        return;
      }
      received.push({
        model: (JSON.parse(body) as { model?: unknown }).model,
        authorization: request.headers.authorization !== undefined,
      });
      response.writeHead(200, { "content-type": "application/json" });
      response.end(
        JSON.stringify({
          id: "chatcmpl-stub",
          object: "chat.completion",
          created: 1_796_632_793,
          model: modelId,
          choices: [
            {
              index: 0,
              finish_reason: reply.finish ?? "stop",
              message: { role: "assistant", content: reply.content },
            },
          ],
          usage: {
            prompt_tokens: 346,
            completion_tokens: 52,
            total_tokens: 398,
          },
        }),
      );
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(runtimePort, "127.0.0.1", resolve);
  });
  return {
    received,
    async close() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

async function openEligibleComparison(page: Page) {
  await page.goto("/discovery");
  await page
    .getByRole("textbox", { name: "Keywords or hashtags" })
    .fill("term #lifeinsurance");
  await page.getByRole("button", { name: "Run search" }).click();
  await page
    .getByRole("list", { name: "Conversations" })
    .getByRole("link", { name: /fixture-term-comparison/ })
    .click();
  const panel = page
    .getByRole("region", { name: "Conversation source" })
    .getByRole("region", { name: "Eligibility assessment" });
  await panel.getByRole("button", { name: "Assess conversation" }).click();
  await expect(panel.getByText("Eligible", { exact: true })).toBeVisible();
  return panel;
}

function onLoopback(requests: string[]) {
  expect(requests.length).toBeGreaterThan(0);
  expect(
    requests.filter(
      (url) => !/^(?:data|blob):/.test(url) && new URL(url).origin !== origin,
    ),
  ).toEqual([]);
}

test("shows the approved local model as unavailable while its runtime is stopped and generates nothing", async ({
  page,
}) => {
  test.skip(
    !operators,
    "Seed the loopback Supabase stack to exercise authenticated operations.",
  );
  expect(
    await runtimeListening(),
    "Stop the local pilot runtime (npm run pilot:runtime stop) before the Chromium checks.",
  ).toBe(false);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const { credentials, cleanup } = await temporaryOperator();
  const ownerRows = (sql: string) =>
    queryLocalStack(
      `${sql} as row join auth.users as owner on owner.id = row.owner_id where owner.email = '${credentials.email}'`,
    );
  try {
    await page.goto("/settings");
    await signIn(page, credentials);
    const generation = page.getByRole("region", { name: "Draft generation" });
    await expect(
      generation.getByText("Unavailable · Local model runtime is not running", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      generation.getByText(
        `Model ${modelId} runs on this computer at 127.0.0.1 with synthetic data only. Every revision needs human review.`,
      ),
    ).toBeVisible();
    await expect(generation.getByText(/Fixture mode/)).toHaveCount(0);
    await expect(
      generation.getByText("External model access is disabled."),
    ).toBeVisible();
    await expect(
      generation.getByText(
        "SIGNAL has no send action. Approval records a decision about wording only.",
      ),
    ).toBeVisible();

    const panel = await openEligibleComparison(page);
    const generate = panel.getByRole("button", {
      name: "Generate local model draft",
    });
    await expect(generate).toBeDisabled();
    await expect(generate).toHaveAccessibleDescription(
      "The local model runtime is not running. Start it, then reload this page.",
    );
    await expect(panel.getByText(/fixture draft/i)).toHaveCount(0);

    // A submission forced past the disabled button reaches only the loopback
    // runtime, which is absent. It is recorded as one failed attempt under
    // the approved identity, at zero cost, and leaves no draft.
    await generate.evaluate((button) =>
      (button as HTMLButtonElement).form?.requestSubmit(),
    );
    await expect(
      panel.getByText(
        "The draft could not be generated. Try again from the source.",
      ),
    ).toBeVisible();
    await expect(page).not.toHaveURL(/\/review/);
    expect(
      ownerRows(
        "select row.engine, row.model_id, row.prompt_version, row.status, row.error_code, row.reserved_microusd from public.ai_executions",
      ),
    ).toEqual([
      {
        engine: "model",
        model_id: modelId,
        prompt_version: "draft-v1",
        status: "failed",
        error_code: "AI_FAILED",
        reserved_microusd: 0,
      },
    ]);
    expect(
      ownerRows("select count(*)::int as count from public.response_drafts"),
    ).toEqual([{ count: 0 }]);
    onLoopback(requests);
  } finally {
    await cleanup();
  }
});

test("rejects invalid and unsafe runtime replies and labels a validated local model draft", async ({
  page,
}) => {
  test.skip(
    !operators,
    "Seed the loopback Supabase stack to exercise authenticated operations.",
  );
  expect(
    await runtimeListening(),
    "Stop the local pilot runtime (npm run pilot:runtime stop) before the Chromium checks.",
  ).toBe(false);
  const wording =
    "When comparing term and whole life insurance, it can help to ask how long each policy is designed to last and what changes when that period ends.";
  const regenerated =
    "One question to ask is how long each type of policy is designed to last. Which part of the comparison would you like to understand first?";
  const runtime = await stubRuntime([
    { content: draftReply(wording).slice(0, 60), finish: "length" },
    {
      content: draftReply(
        "Term cover is cheaper, so you should buy it now before prices rise. Message me for a quote today.",
      ),
    },
    { content: draftReply(wording) },
    { content: draftReply(regenerated) },
  ]);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const { credentials, cleanup } = await temporaryOperator();
  const ownerRows = (sql: string) =>
    queryLocalStack(
      `${sql} as row join auth.users as owner on owner.id = row.owner_id where owner.email = '${credentials.email}' order by row.started_at`,
    );
  try {
    await page.goto("/settings");
    await signIn(page, credentials);
    const generation = page.getByRole("region", { name: "Draft generation" });
    await expect(
      generation.getByText("Configured · Approved local model", {
        exact: true,
      }),
    ).toBeVisible();

    const panel = await openEligibleComparison(page);
    const generate = panel.getByRole("button", {
      name: "Generate local model draft",
    });
    await expect(generate).toBeEnabled();
    await expect(
      panel.getByText(
        "The approved local model drafts from synthetic data on this computer. Review every revision before approving it.",
      ),
    ).toBeVisible();

    await generate.click();
    await expect(
      panel.getByText(
        "The draft could not be grounded in verified source evidence.",
      ),
    ).toBeVisible();
    await generate.click();
    await expect(
      panel.getByText("The proposed reply did not pass the draft policy."),
    ).toBeVisible();
    await generate.click();
    await expect(page).toHaveURL(/\/review\?draft=/);
    const detail = page.getByRole("region", {
      name: "Pending draft",
      exact: true,
    });
    await expect(
      detail.getByText(/^Local model draft · Revision 1/),
    ).toBeVisible();
    await expect(
      detail.getByText(
        `Generated by the approved local model ${modelId} from synthetic data on this computer.`,
        { exact: false },
      ),
    ).toBeVisible();
    await expect(
      detail.getByRole("textbox", { name: "Edit draft wording" }),
    ).toHaveValue(wording);
    await page.reload();
    await expect(
      detail.getByRole("textbox", { name: "Edit draft wording" }),
    ).toHaveValue(wording);

    await detail
      .getByRole("button", { name: "Regenerate local model draft" })
      .click();
    await expect(
      detail.getByText(/^Regenerated local model draft · Revision 2/),
    ).toBeVisible();
    await expect(
      detail.getByRole("textbox", { name: "Edit draft wording" }),
    ).toHaveValue(regenerated);

    expect(
      ownerRows(
        "select row.engine, row.model_id, row.status, row.error_code, row.reserved_microusd from public.ai_executions",
      ),
    ).toEqual(
      ["INVALID_OUTPUT", "UNSAFE_DRAFT", null, null].map((code) => ({
        engine: "model",
        model_id: modelId,
        status: code ? "failed" : "succeeded",
        error_code: code,
        reserved_microusd: 0,
      })),
    );
    expect(
      queryLocalStack(
        `select row.engine, row.origin, row.revision, row.state, row.evidence_refs from public.response_drafts as row join auth.users as owner on owner.id = row.owner_id where owner.email = '${credentials.email}' order by row.revision`,
      ),
    ).toEqual([
      {
        engine: "model",
        origin: "generated",
        revision: 1,
        state: "superseded",
        evidence_refs: [0],
      },
      {
        engine: "model",
        origin: "regenerated",
        revision: 2,
        state: "pending",
        evidence_refs: [0],
      },
    ]);
    expect(runtime.received).toEqual(
      Array.from({ length: 4 }, () => ({
        model: modelId,
        authorization: false,
      })),
    );
    onLoopback(requests);
  } finally {
    await runtime.close();
    await cleanup();
  }
});
