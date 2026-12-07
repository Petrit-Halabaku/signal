// Integrated application pilot of the approved local model for P2-04 (D-32).
// Local only: it needs the pinned runtime and weights under .local/pilot, the
// seeded loopback Supabase stack and a fresh production build, so neither
// `npm test` nor CI runs it. Run it with `npm run pilot:eval -- integrated`.
//
// Every generation goes through the production build's server actions under
// one dedicated synthetic pilot operator, so each attempt counts against
// that operator's run (6) and UTC-day (20) limits. Nothing here resets,
// raises or bypasses a limit, and no other operator is used to gain
// attempts. Its approval and rejection are automated actions on synthetic
// data, not human review: it approves only wording reviewed beforehand from
// the standalone evaluation, and it leaves one genuine draft pending for the
// owner's own review.
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { parseEnv } from "node:util";
import { chromium, type Locator, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { queryLocalStack } from "../../scripts/local-stack.mjs";
import type { SearchProvider } from "../../src/domain/provider";
import { startDiscovery } from "../../src/features/discovery/start-discovery";
import {
  draftInstructions,
  localModelId,
} from "../../src/server/ai/local-model";
import { localSupabaseConfig } from "../../src/server/auth/config";
import type { Database } from "../../src/server/persistence/database.types";
import {
  discoveryStore,
  serviceClient,
} from "../../src/server/persistence/discovery";

vi.mock("server-only", () => ({}));

const root = process.cwd();
const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
const out = `${root}/.local/pilot/eval/integrated-${stamp}`;
const logs = `${root}/.local/pilot/logs`;
const credentialsFile = `${root}/.local/pilot/operator.env`;
const modelOrigin = "http://127.0.0.1:3103";
const fixtureOrigin = "http://127.0.0.1:3104";
const query = "term #lifeinsurance";
const questions = {
  comparison:
    "What questions should I ask when comparing term and whole life insurance?",
  definition: "What does the ‘term’ in term life insurance mean?",
  length: "How do I compare the length of a term life insurance policy?",
};
// Wording the pinned model produced for these sources in all 20 standalone
// runs each (temperature 0), read against the source before this pilot.
// The comparison reply is general information. The definition reply
// garbles who receives the death benefit, so it is rejected as inaccurate.
const reviewed = {
  comparison:
    "When comparing term and whole life insurance, consider questions about coverage duration, premium affordability, cash value accumulation, and how the policy aligns with your long-term financial goals. These can help clarify which type of policy best matches your needs.",
  definition:
    "Term life insurance provides coverage for a specified period, such as 10, 20, or 30 years. During this time, if you or your beneficiaries meet the policy's conditions, a death benefit is paid out. After the term ends, coverage typically terminates unless renewed or converted.",
};
const messages = {
  failed: "The draft could not be generated. Try again from the source.",
};

type Json = Record<string, unknown>;
const evidence: Json & { steps: Json[]; sockets: Json[] } = {
  label: "integrated",
  note: "Application-level pilot through the production build. Approvals and rejections are automated actions on synthetic data, not human review.",
  startedAt: new Date().toISOString(),
  steps: [],
  sockets: [],
};

const sh = (file: string, args: string[]) =>
  execFileSync(file, args, { cwd: root, encoding: "utf8" });
const rows = (sql: string) => queryLocalStack(sql) as Json[];
const runtime = (action: "start" | "stop" | "status") =>
  sh("bash", ["scripts/local-model-runtime.sh", action]).trim();
const runtimePid = () =>
  Number(readFileSync(`${logs}/llama-server.pid`, "utf8").trim());
const rssKb = (pid: number) =>
  Number(sh("ps", ["-o", "rss=", "-p", String(pid)]));

function descendants(pid: number): number[] {
  let children: number[] = [];
  try {
    children = sh("pgrep", ["-P", String(pid)])
      .split("\n")
      .filter(Boolean)
      .map(Number);
  } catch {
    // pgrep exits 1 when there are no children.
  }
  return [pid, ...children.flatMap(descendants)];
}

// Every TCP endpoint of the given processes, which must all be loopback.
function sockets(label: string, pids: number[]) {
  let lines: string[] = [];
  try {
    lines = sh("lsof", ["-nP", "-a", "-p", pids.join(","), "-iTCP"])
      .split("\n")
      .slice(1)
      .filter(Boolean);
  } catch {
    // lsof exits 1 when no socket matches.
  }
  const endpoints = lines.map((line) =>
    line.replace(/^.*TCP /, "").replace(/ \(.*\)$/, ""),
  );
  const offLoopback = endpoints
    .flatMap((endpoint) => endpoint.split("->"))
    .filter((address) => !/^(?:127\.0\.0\.1|\[::1\]):\d+$/.test(address));
  evidence.sockets.push({ label, endpoints, offLoopback });
  expect(offLoopback, label).toEqual([]);
  return endpoints;
}

function step(name: string, details: Json) {
  evidence.steps.push({ name, at: new Date().toISOString(), ...details });
}

async function visible(locator: Locator, timeout = 20_000) {
  await locator.waitFor({ state: "visible", timeout });
}

function freshBuild() {
  const build = statSync(`${root}/.next/BUILD_ID`).mtimeMs;
  const newest = Math.max(
    ...sh("git", ["ls-files", "src"])
      .split("\n")
      .filter(Boolean)
      .map((file) => statSync(`${root}/${file}`).mtimeMs),
  );
  if (build < newest)
    throw new Error("Run npm run build before the integrated pilot.");
  return new Date(build).toISOString();
}

async function startApp(origin: string, engine: "model" | "fixture") {
  const port = new URL(origin).port;
  const log = createWriteStream(`${out}/next-${engine}.log`);
  const child = spawn(
    `${root}/node_modules/.bin/next`,
    ["start", "--hostname", "127.0.0.1", "--port", port],
    {
      cwd: root,
      env: {
        ...process.env,
        NODE_ENV: "production",
        SIGNAL_DRAFT_ENGINE: engine,
        SIGNAL_DRAFT_MODEL: engine === "model" ? localModelId : "",
      },
    },
  );
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      if ((await fetch(`${origin}/sign-in`)).ok) return child;
    } catch {
      // Not listening yet.
    }
    await sleep(250);
  }
  child.kill();
  throw new Error(`The ${engine} server did not start.`);
}

async function stopApp(child: ChildProcess | undefined) {
  if (!child || child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once("exit", resolve));
  child.kill("SIGTERM");
  await exited;
}

async function signIn(
  page: Page,
  origin: string,
  credentials: { email: string; password: string },
) {
  await page.goto(`${origin}/settings`);
  await page.getByLabel("Email", { exact: true }).fill(credentials.email);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(`${origin}/settings`);
}

async function search(page: Page, origin: string) {
  await page.goto(`${origin}/discovery`);
  await page.getByRole("textbox", { name: "Keywords or hashtags" }).fill(query);
  await page.getByRole("button", { name: "Run search" }).click();
  await visible(page.getByRole("heading", { level: 1, name: query }));
  await visible(page.getByRole("list", { name: "Conversations" }));
  return page.url();
}

async function assess(page: Page, runUrl: string, fixtureId: string) {
  await page.goto(runUrl);
  await page
    .getByRole("list", { name: "Conversations" })
    .getByRole("link", { name: new RegExp(fixtureId) })
    .click();
  const panel = page
    .getByRole("region", { name: "Conversation source" })
    .getByRole("region", { name: "Eligibility assessment" });
  // A source version is assessed once; later runs show that assessment.
  await visible(panel.getByRole("heading", { name: "Eligibility assessment" }));
  const assessButton = panel.getByRole("button", {
    name: "Assess conversation",
  });
  if (await assessButton.count()) await assessButton.click();
  await visible(panel.getByText("Eligible", { exact: true }));
  return panel;
}

async function generate(page: Page, panel: Locator, label: string) {
  const button = panel.getByRole("button", { name: label });
  await visible(button);
  expect(await button.isEnabled()).toBe(true);
  const started = performance.now();
  await button.click();
  await page.waitForURL(/\/review\?draft=/, { timeout: 30_000 });
  return {
    draftId: new URL(page.url()).searchParams.get("draft") ?? "",
    clickToReviewMs: Math.round(performance.now() - started),
  };
}

const detailRegion = (page: Page, state: string) =>
  page.getByRole("region", { name: `${state} draft`, exact: true });
const wordingOf = (page: Page) =>
  detailRegion(page, "Pending")
    .getByRole("textbox", { name: "Edit draft wording" })
    .inputValue();

it(
  "runs the approved local model through the application under its limits",
  { timeout: 900_000 },
  async () => {
    const started = Date.now();
    mkdirSync(out, { recursive: true });
    evidence.head = sh("git", ["rev-parse", "HEAD"]).trim();
    evidence.buildId = readFileSync(`${root}/.next/BUILD_ID`, "utf8").trim();
    evidence.buildAt = freshBuild();

    // One dedicated synthetic operator. Its password stays in the ignored
    // .local/pilot directory and never reaches evidence or logs.
    const config = localSupabaseConfig();
    const writer = serviceClient();
    if (!config || !writer || !config.url.startsWith("http://127.0.0.1:"))
      throw new Error("Run the pilot against the loopback Supabase stack.");
    let credentials: { email: string; password: string };
    if (existsSync(credentialsFile)) {
      const saved = parseEnv(readFileSync(credentialsFile, "utf8"));
      credentials = {
        email: saved.SIGNAL_PILOT_OPERATOR_EMAIL ?? "",
        password: saved.SIGNAL_PILOT_OPERATOR_PASSWORD ?? "",
      };
    } else {
      credentials = {
        email: "local-model-pilot@signal.example.com",
        password: randomBytes(24).toString("base64url"),
      };
      const created = await writer.auth.admin.createUser({
        ...credentials,
        email_confirm: true,
      });
      if (created.error)
        throw new Error(
          `Pilot operator creation failed (${created.error.code ?? created.error.status}).`,
        );
      writeFileSync(
        credentialsFile,
        `SIGNAL_PILOT_OPERATOR_EMAIL=${credentials.email}\nSIGNAL_PILOT_OPERATOR_PASSWORD=${credentials.password}\n`,
        { mode: 0o600 },
      );
    }
    const client = createClient<Database>(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const signedIn = await client.auth.signInWithPassword(credentials);
    if (signedIn.error) throw new Error("Pilot operator sign-in failed.");
    const owner = signedIn.data.user.id;
    evidence.operator = owner;

    // Seven attempts are planned in four runs: six local model and one
    // fixture. Stop now if they would not fit in today's limit.
    const planned = 7;
    const [{ count: usedToday }] = rows(
      `select count(*)::int as count from public.ai_executions where owner_id = '${owner}' and started_at >= date_trunc('day', statement_timestamp(), 'UTC')`,
    ) as { count: number }[];
    evidence.attemptsBefore = usedToday;
    if (usedToday + planned > 20)
      throw new Error(
        `The pilot operator has ${usedToday} attempts today, so ${planned} more would exceed 20. Run the pilot on another UTC day.`,
      );

    const execution = (id: unknown) =>
      rows(
        `select id, run_id, engine, model_id, prompt_version, status, error_code, latency_ms, reserved_microusd, extract(epoch from lease_expires_at - started_at)::int as lease_seconds, result_id from public.ai_executions where owner_id = '${owner}' and id = '${id}'`,
      )[0];
    const draft = (id: string) =>
      rows(
        `select id, revision, origin, engine, state, validation_version, evidence_refs, body, ai_execution_id, parent_id, source_version from public.response_drafts where owner_id = '${owner}' and id = '${id}'`,
      )[0];
    const latestExecution = () =>
      rows(
        `select id, run_id, engine, model_id, prompt_version, status, error_code, latency_ms, reserved_microusd, extract(epoch from lease_expires_at - started_at)::int as lease_seconds, result_id from public.ai_executions where owner_id = '${owner}' order by started_at desc limit 1`,
      )[0];
    const releases = () => {
      const log = readdirSync(logs)
        .filter((name) => name.startsWith("llama-server-"))
        .sort()
        .at(-1);
      return log
        ? (readFileSync(`${logs}/${log}`, "utf8").match(/slot +release/g) ?? [])
            .length
        : 0;
    };

    // The sequence needs conversations without earlier drafts, because a
    // source version with a recorded draft offers no new generation.
    const [{ count: earlierDrafts }] = rows(
      `select count(*)::int as count from public.response_drafts where owner_id = '${owner}'`,
    ) as { count: number }[];
    if (earlierDrafts > 0)
      throw new Error(
        "The pilot operator already has drafts. Keep them for review and set up a new pilot operator for another run.",
      );

    const browser = await chromium.launch();
    let modelApp: ChildProcess | undefined;
    let fixtureApp: ChildProcess | undefined;
    let paused = 0;
    const requests: string[] = [];
    const texts: string[] = [];
    try {
      // Runtime: verified pinned files on 127.0.0.1:9931 (the script checks
      // every SHA-256 value before it starts the server).
      const status = runtime("status");
      if (status.startsWith("Running"))
        step("runtime", { reused: true, status: status.split("\n")[0] });
      else step("runtime", { reused: false, start: runtime("start") });
      const llama = runtimePid();
      evidence.runtimeRssKbStart = rssKb(llama);
      sockets("runtime at start", [llama]);

      modelApp = await startApp(modelOrigin, "model");
      const appPids = () => descendants(modelApp?.pid ?? 0);
      const context = await browser.newContext();
      const page = await context.newPage();
      page.on("request", (request) => requests.push(request.url()));
      await signIn(page, modelOrigin, credentials);
      const generation = page.getByRole("region", { name: "Draft generation" });
      await visible(
        generation.getByText("Configured · Approved local model", {
          exact: true,
        }),
      );
      await visible(generation.getByText(`Model ${localModelId} runs`));
      step("settings", { mode: "Configured · Approved local model" });

      // Run 1: genuine generation, exact-revision reopening and approval of
      // wording reviewed beforehand.
      const run1 = await search(page, modelOrigin);
      let panel = await assess(page, run1, "fixture-term-comparison");
      await visible(
        panel.getByText(
          "The approved local model drafts from synthetic data on this computer.",
          { exact: false },
        ),
      );
      const first = await generate(page, panel, "Generate local model draft");
      let detail = detailRegion(page, "Pending");
      await visible(detail.getByText(/^Local model draft · Revision 1/));
      await visible(
        detail.getByText(
          `Generated by the approved local model ${localModelId} from synthetic data on this computer.`,
          { exact: false },
        ),
      );
      await visible(
        detail.getByText(/Synthetic Data · fixture-term-comparison/),
      );
      await visible(detail.getByText("Eligibility evidence"));
      const comparison = await wordingOf(page);
      await page.reload();
      expect(await wordingOf(page)).toBe(comparison);
      const comparisonDraft = draft(first.draftId);
      const comparisonRun = execution(comparisonDraft.ai_execution_id);
      expect(comparisonDraft).toMatchObject({
        revision: 1,
        origin: "generated",
        engine: "model",
        state: "pending",
        evidence_refs: [0],
        body: comparison,
      });
      expect(comparisonRun).toMatchObject({
        engine: "model",
        model_id: localModelId,
        prompt_version: "draft-v1",
        status: "succeeded",
        reserved_microusd: 0,
        lease_seconds: 12,
        result_id: first.draftId,
      });
      texts.push(comparison);
      sockets("app after first generation", appPids());
      sockets("runtime after first generation", [llama]);
      const approve = comparison === reviewed.comparison;
      if (approve) {
        await detail
          .getByRole("checkbox", { name: /I reviewed this saved revision/ })
          .check();
        await detail
          .getByRole("button", { name: "Approve saved revision" })
          .click();
        await visible(
          detailRegion(page, "Approved").getByText(comparison, {
            exact: true,
          }),
        );
      }
      step("generate and approve", {
        fixture: "fixture-term-comparison",
        ...first,
        text: comparison,
        matchesReviewedWording: approve,
        draft: { ...comparisonDraft, body: "(text above)" },
        execution: comparisonRun,
        decision: rows(
          `select outcome, reason_code, review_attested, validation_version, draft_id from public.review_decisions where owner_id = '${owner}' and draft_id = '${first.draftId}'`,
        ),
      });

      // Run 1: genuine generation, regeneration and rejection.
      panel = await assess(page, run1, "fixture-term-definition");
      const second = await generate(page, panel, "Generate local model draft");
      const definition = await wordingOf(page);
      detail = detailRegion(page, "Pending");
      const regenerateStarted = performance.now();
      await detail
        .getByRole("button", { name: "Regenerate local model draft" })
        .click();
      await visible(
        detail.getByText(/^Regenerated local model draft · Revision 2/),
        30_000,
      );
      const regenerateMs = Math.round(performance.now() - regenerateStarted);
      const regeneratedId = new URL(page.url()).searchParams.get("draft") ?? "";
      const regenerated = await wordingOf(page);
      const reason =
        regenerated === reviewed.definition ? "inaccurate" : "other";
      await page
        .getByRole("combobox", { name: "Rejection reason" })
        .selectOption(reason);
      await page.getByRole("button", { name: "Reject saved revision" }).click();
      await visible(
        detailRegion(page, "Rejected")
          .getByRole("status")
          .filter({
            hasText: reason === "inaccurate" ? "Inaccurate" : "Other",
          }),
      );
      const regeneratedDraft = draft(regeneratedId);
      expect(regeneratedDraft).toMatchObject({
        revision: 2,
        origin: "regenerated",
        engine: "model",
        state: "rejected",
        evidence_refs: [0],
        parent_id: second.draftId,
      });
      texts.push(definition, regenerated);
      step("generate, regenerate and reject", {
        fixture: "fixture-term-definition",
        ...second,
        text: definition,
        regenerateMs,
        regeneratedText: regenerated,
        regenerationRepeatedWording: regenerated === definition,
        reason,
        first: { ...draft(second.draftId), body: "(text above)" },
        regenerated: { ...regeneratedDraft, body: "(regeneratedText)" },
        executions: [
          execution(draft(second.draftId).ai_execution_id),
          execution(regeneratedDraft.ai_execution_id),
        ],
        decision: rows(
          `select outcome, reason_code, review_attested, validation_version, draft_id from public.review_decisions where owner_id = '${owner}' and draft_id = '${regeneratedId}'`,
        ),
      });

      // Run 2: a stalled runtime ends in a safe failure at the deadline.
      const run2 = await search(page, modelOrigin);
      panel = await assess(page, run2, "fixture-term-length");
      const before = releases();
      process.kill(llama, "SIGSTOP");
      paused = llama;
      const stallStarted = performance.now();
      await panel
        .getByRole("button", { name: "Generate local model draft" })
        .click();
      await sleep(2_000);
      const inFlight = rows(
        `select status, extract(epoch from lease_expires_at - started_at)::int as lease_seconds from public.ai_executions where owner_id = '${owner}' and status = 'reserved'`,
      );
      await visible(panel.getByText(messages.failed), 30_000);
      const stallMs = Math.round(performance.now() - stallStarted);
      process.kill(llama, "SIGCONT");
      paused = 0;
      const stalled = latestExecution();
      expect(inFlight).toEqual([{ status: "reserved", lease_seconds: 12 }]);
      expect(stalled).toMatchObject({
        engine: "model",
        status: "failed",
        error_code: "AI_FAILED",
        result_id: null,
      });
      // The runtime finishes or drops the abandoned request after it resumes.
      for (let wait = 0; wait < 60 && releases() <= before; wait += 1)
        await sleep(250);
      step("timeout", {
        fixture: "fixture-term-length",
        clickToMessageMs: stallMs,
        inFlight,
        execution: stalled,
        runtimeReleasedAbandonedRequest: releases() > before,
        drafts: rows(
          `select count(*)::int as count from public.response_drafts where owner_id = '${owner}' and ai_execution_id = '${stalled.id}'`,
        ),
      });

      // Run 2: a genuine draft left pending for the owner's own review. Its
      // source text never changes in this pilot, so it stays pending.
      const ownerReview = await generate(
        page,
        panel,
        "Generate local model draft",
      );
      const lengthText = await wordingOf(page);
      texts.push(lengthText);
      const ownerDraft = draft(ownerReview.draftId);
      expect(ownerDraft).toMatchObject({
        engine: "model",
        state: "pending",
        evidence_refs: [0],
      });
      step("pending for owner review", {
        fixture: "fixture-term-length",
        ...ownerReview,
        text: lengthText,
        draft: { ...ownerDraft, body: "(text above)" },
        execution: execution(ownerDraft.ai_execution_id),
      });

      // Run 3: the definition source changes through the discovery feature
      // (a synthetic provider adds the hashtag), which creates source v2.
      const changedSource: SearchProvider = {
        key: "synthetic",
        async searchPage() {
          return {
            records: [
              {
                externalId: "fixture-term-definition",
                sourceUrl: null,
                language: "en",
                postedAt: null,
                text: `${questions.definition} #LifeInsurance`,
                tags: ["lifeinsurance"],
              },
            ],
          };
        },
      };
      const changed = await startDiscovery(
        { id: owner },
        { provider: "synthetic", query, operationKey: randomUUID() },
        {
          store: discoveryStore(client, writer),
          providers: { synthetic: changedSource },
        },
      );
      if (!changed.ok) throw new Error(changed.error.code);
      panel = await assess(
        page,
        `${modelOrigin}/discovery/${changed.data.id}`,
        "fixture-term-definition",
      );
      const versioned = await generate(
        page,
        panel,
        "Generate local model draft",
      );
      const versionedUrl = page.url();
      const versionedText = await wordingOf(page);
      texts.push(versionedText);
      const versionedDraft = draft(versioned.draftId);
      expect(versionedDraft).toMatchObject({
        engine: "model",
        state: "pending",
        source_version: 2,
        evidence_refs: [0],
      });
      step("changed source version", {
        fixture: "fixture-term-definition",
        ...versioned,
        text: versionedText,
        draft: { ...versionedDraft, body: "(text above)" },
        execution: execution(versionedDraft.ai_execution_id),
      });
      sockets("app after model phase", appPids());
      sockets("runtime after model phase", [llama]);
      evidence.runtimeRssKbEnd = rssKb(llama);

      // Rollback: stop the model server and the runtime, then serve the same
      // build in fixture mode.
      await stopApp(modelApp);
      runtime("stop");
      expect(runtime("status")).toBe("Not running.");
      fixtureApp = await startApp(fixtureOrigin, "fixture");
      const fixtureContext = await browser.newContext();
      const fixturePage = await fixtureContext.newPage();
      fixturePage.on("request", (request) => requests.push(request.url()));
      await signIn(fixturePage, fixtureOrigin, credentials);
      await visible(
        fixturePage
          .getByRole("region", { name: "Draft generation" })
          .getByText("Configured · Fixture mode", { exact: true }),
      );
      expect(
        await fixturePage.getByText(`Model ${localModelId} runs`).count(),
      ).toBe(0);
      // A fresh session reopens the exact pending revision after the restart.
      await fixturePage.goto(
        `${fixtureOrigin}/review?draft=${ownerReview.draftId}`,
      );
      await visible(
        detailRegion(fixturePage, "Pending").getByText(
          /^Local model draft · Revision 1/,
        ),
      );
      expect(await wordingOf(fixturePage)).toBe(lengthText);

      // Run 4: the application's own search restores the definition text.
      // That source change withdraws the pending v2 local model draft, and
      // the restored source (v3) takes a fixture draft.
      const run4 = await search(fixturePage, fixtureOrigin);
      const reopened = await fixturePage.goto(
        versionedUrl.replace(modelOrigin, fixtureOrigin),
      );
      expect(reopened?.status()).toBe(404);
      const withdrawn = draft(versioned.draftId);
      expect(withdrawn).toMatchObject({ state: "withdrawn", body: null });
      step("source change", {
        fixture: "fixture-term-definition",
        reopenedStatus: reopened?.status(),
        draft: withdrawn,
        execution: execution(withdrawn.ai_execution_id),
        audit: rows(
          `select action, from_state, to_state, reason_code from public.audit_events where owner_id = '${owner}' and entity_id = '${versioned.draftId}' order by created_at`,
        ),
      });
      const fixturePanel = await assess(
        fixturePage,
        run4,
        "fixture-term-definition",
      );
      const fixtureDraft = await generate(
        fixturePage,
        fixturePanel,
        "Generate fixture draft",
      );
      await visible(
        detailRegion(fixturePage, "Pending").getByText(/^Fixture draft · /),
      );
      const fixtureRow = draft(fixtureDraft.draftId);
      expect(fixtureRow).toMatchObject({
        engine: "fixture",
        state: "pending",
        source_version: 3,
      });
      const fixtureSockets = sockets(
        "fixture app after generation",
        descendants(fixtureApp.pid ?? 0),
      );
      expect(fixtureSockets.filter((line) => line.includes(":9931"))).toEqual(
        [],
      );
      expect(draft(ownerReview.draftId)).toMatchObject({ state: "pending" });
      step("fixture rollback", {
        settings: "Configured · Fixture mode",
        ownerDraftStillPending: true,
        fixtureDraft: { ...fixtureRow, body: "(fixture wording)" },
        execution: execution(fixtureRow.ai_execution_id),
      });

      // Accounting and retention: every attempt stays recorded at zero cost,
      // and the count-only retention preview reports what it would purge now.
      step("accounting", {
        byRun: rows(
          `select run_id, count(*)::int as attempts, count(*) filter (where status = 'succeeded')::int as succeeded from public.ai_executions where owner_id = '${owner}' and started_at >= date_trunc('day', statement_timestamp(), 'UTC') group by run_id order by min(started_at)`,
        ),
        today: rows(
          `select engine, model_id, status, error_code, count(*)::int as attempts, sum(reserved_microusd)::int as microusd from public.ai_executions where owner_id = '${owner}' and started_at >= date_trunc('day', statement_timestamp(), 'UTC') group by 1, 2, 3, 4 order by 1, 3`,
        ),
        drafts: rows(
          `select engine, origin, state, source_version, revision, evidence_refs from public.response_drafts where owner_id = '${owner}' order by created_at`,
        ),
        retentionPreview: JSON.parse(
          sh("node", ["scripts/retention-local.mjs", "--owner", owner]),
        ),
      });

      // Privacy: nothing the model saw or wrote reaches operational logs or
      // the audit trail, and the browser stayed on the two loopback origins.
      const runtimeLogs = readdirSync(logs).filter(
        (name) =>
          name.startsWith("llama-server-") &&
          statSync(`${logs}/${name}`).mtimeMs >= started,
      );
      const needles = [
        ...texts,
        ...Object.values(questions),
        draftInstructions.slice(0, 60),
        "evidenceQuotes",
      ];
      const logFiles = [
        `${out}/next-model.log`,
        `${out}/next-fixture.log`,
        ...runtimeLogs.map((name) => `${logs}/${name}`),
      ];
      const leaks = logFiles.flatMap((file) => {
        const content = readFileSync(file, "utf8");
        return needles
          .filter((needle) => content.includes(needle))
          .map((needle) => ({ file, needle: needle.slice(0, 40) }));
      });
      const audit = JSON.stringify(
        rows(`select * from public.audit_events where owner_id = '${owner}'`),
      );
      const auditLeaks = texts.filter((text) => audit.includes(text));
      const origins = [
        ...new Set(
          requests
            .filter((url) => !/^(?:data|blob):/.test(url))
            .map((url) => new URL(url).origin),
        ),
      ];
      step("privacy", { logFiles, leaks, auditLeaks, origins });
      expect(leaks).toEqual([]);
      expect(auditLeaks).toEqual([]);
      expect(
        origins.filter(
          (origin) => ![modelOrigin, fixtureOrigin].includes(origin),
        ),
      ).toEqual([]);
      evidence.attemptsAfter = (
        rows(
          `select count(*)::int as count from public.ai_executions where owner_id = '${owner}' and started_at >= date_trunc('day', statement_timestamp(), 'UTC')`,
        ) as { count: number }[]
      )[0].count;
      evidence.result = "passed";
    } catch (error) {
      evidence.result = "failed";
      evidence.error = error instanceof Error ? error.message : String(error);
      throw error;
    } finally {
      if (paused) process.kill(paused, "SIGCONT");
      await browser.close();
      await stopApp(modelApp);
      await stopApp(fixtureApp);
      evidence.finishedAt = new Date().toISOString();
      writeFileSync(`${out}/evidence.json`, JSON.stringify(evidence, null, 2));
    }
  },
);
