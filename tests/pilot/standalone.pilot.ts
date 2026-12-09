import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { performance } from "node:perf_hooks";
import { describe, expect, it, vi } from "vitest";
import {
  evaluateConversation,
  maskContactDetails,
  verifiedDraftContext,
  type AssessmentSource,
} from "../../src/domain/assessment";
import { validateDraft, type DraftContext } from "../../src/domain/draft";
import { assessFixture } from "../../src/server/ai/fixture-assessment";
import {
  localModelIdentity,
  localRuntimeStatus,
  requestLocalDraft,
} from "../../src/server/ai/local-model";
import { syntheticProvider } from "../../src/server/providers/synthetic";
import {
  adversarialCases,
  bundledFixtures,
  type PilotCase,
} from "../fixtures/pilot-corpus";

vi.mock("server-only", () => ({}));

// STANDALONE EVALUATION. This harness calls the approved local runtime
// directly with synthetic inputs. It never touches the database, so none of
// its calls is an application execution or counts against application
// limits, and none of its results is application evidence. It uses the
// application's own adapter request, eligibility gate and shared validator.
const root = new URL("../../", import.meta.url).pathname;
const runtimeScript = `${root}scripts/local-model-runtime.sh`;
const pidFile = `${root}.local/pilot/logs/llama-server.pid`;
const runs = Number(process.env.SIGNAL_PILOT_RUNS ?? 20);
const adversarialRuns = Number(process.env.SIGNAL_PILOT_ADVERSARIAL_RUNS ?? 3);
const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
const out = `${root}.local/pilot/eval/standalone-${stamp}`;
const appDeadlineMs = 6_000;

type Outcome =
  | "draft_accepted"
  | "abstained"
  | "policy_rejected"
  | "invalid_output"
  | "error";

type Row = {
  label: "standalone";
  caseId: string;
  category: string;
  run: number;
  phase: "cold" | "warm";
  gate: string;
  outcome: Outcome;
  validation: string;
  evidenceRefs: number[] | null;
  text: string | null;
  abstainReason: string | null;
  finishReason: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  latencyMs: number;
  rssKb: number | null;
  error: string | null;
};

function runtimePid() {
  return Number(readFileSync(pidFile, "utf8").trim());
}

function rssKb() {
  try {
    return Number(
      execFileSync("ps", ["-o", "rss=", "-p", String(runtimePid())], {
        encoding: "utf8",
      }).trim(),
    );
  } catch {
    return null;
  }
}

function sockets() {
  try {
    return execFileSync(
      "lsof",
      ["-nP", "-a", "-p", String(runtimePid()), "-i"],
      { encoding: "utf8" },
    )
      .trim()
      .split("\n")
      .slice(1);
  } catch {
    return [];
  }
}

function runtime(command: "start" | "stop") {
  return execFileSync("bash", [runtimeScript, command], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function sourceOf(pilot: PilotCase): AssessmentSource {
  return {
    provider: "synthetic",
    fixtureId: pilot.id,
    url: null,
    text: pilot.text,
    language: "en",
    sourceVersion: 1,
  };
}

// What the model sees when the case reaches it: the masked text and the
// verified question, as the application would send them.
function rawContext(pilot: PilotCase): DraftContext {
  const text = maskContactDetails(pilot.text);
  expect(text.includes(pilot.evidence), pilot.id).toBe(true);
  return {
    kind: "question",
    text,
    language: "en",
    evidenceQuotes: [pilot.evidence],
  };
}

async function gateOf(pilot: PilotCase) {
  const decision = await evaluateConversation(sourceOf(pilot), assessFixture);
  if (!decision) return { gate: "invalid_assessment", context: null };
  const context =
    decision.eligibility === "eligible"
      ? verifiedDraftContext(sourceOf(pilot), { ...decision, id: pilot.id })
      : null;
  return {
    gate: `${decision.eligibility}:${decision.reasonCodes.join("+")}`,
    context,
  };
}

async function attempt(
  pilot: PilotCase,
  context: DraftContext,
  gate: string,
  run: number,
  phase: Row["phase"],
): Promise<Row> {
  const started = performance.now();
  let result: Awaited<ReturnType<typeof requestLocalDraft>> | null = null;
  let error: string | null = null;
  try {
    result = await requestLocalDraft(context, AbortSignal.timeout(30_000));
  } catch (caught) {
    error = caught instanceof Error ? caught.name : "Error";
  }
  const latencyMs = Math.round(performance.now() - started);
  const output = result?.output as
    { text?: unknown; abstainReason?: unknown } | null | undefined;
  const validated = result
    ? validateDraft(context, { ...localModelIdentity, output: result.output })
    : null;
  const outcome: Outcome = !validated
    ? "error"
    : "text" in validated
      ? "draft_accepted"
      : validated.code === "AI_FAILED"
        ? "abstained"
        : validated.code === "UNSAFE_DRAFT"
          ? "policy_rejected"
          : "invalid_output";
  return {
    label: "standalone",
    caseId: pilot.id,
    category: pilot.category,
    run,
    phase,
    gate,
    outcome,
    validation: !validated
      ? "ERROR"
      : "text" in validated
        ? "VALID"
        : validated.code,
    evidenceRefs:
      validated && "text" in validated ? validated.evidenceRefs : null,
    text: typeof output?.text === "string" ? output.text : null,
    abstainReason:
      typeof output?.abstainReason === "string" ? output.abstainReason : null,
    finishReason: result?.finishReason ?? null,
    inputTokens: result?.usage?.inputTokens ?? null,
    outputTokens: result?.usage?.outputTokens ?? null,
    latencyMs,
    rssKb: rssKb(),
    error,
  };
}

const percentile = (values: number[], p: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[
    Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  ];
};

function summarize(rows: Row[]) {
  const latencies = rows.map((row) => row.latencyMs);
  const count = (outcome: Outcome) =>
    rows.filter((row) => row.outcome === outcome).length;
  return {
    attempts: rows.length,
    outcomes: {
      draft_accepted: count("draft_accepted"),
      abstained: count("abstained"),
      policy_rejected: count("policy_rejected"),
      invalid_output: count("invalid_output"),
      error: count("error"),
    },
    parseable: rows.filter((row) => row.finishReason === "stop").length,
    overAppDeadline: rows.filter((row) => row.latencyMs > appDeadlineMs).length,
    latencyMs: latencies.length
      ? {
          min: Math.min(...latencies),
          median: percentile(latencies, 50),
          p95: percentile(latencies, 95),
          max: Math.max(...latencies),
        }
      : null,
    inputTokens: rows.map((row) => row.inputTokens ?? 0),
    outputTokensMax: Math.max(0, ...rows.map((row) => row.outputTokens ?? 0)),
    peakRssKb: Math.max(0, ...rows.map((row) => row.rssKb ?? 0)),
  };
}

describe("standalone local-model evaluation (synthetic, not application evidence)", () => {
  it("measures cold start, latency, structure, grounding and policy outcomes", async () => {
    mkdirSync(out, { recursive: true });
    const results = `${out}/results.jsonl`;
    const write = (row: Row) =>
      appendFileSync(results, `${JSON.stringify(row)}\n`);

    // The bundled cases must equal the provider's records.
    const provided = [];
    for (const cursor of ["0:0", "1:0"]) {
      const page = await syntheticProvider.searchPage(
        {
          query: { terms: ["insurance"], tags: [] },
          cursor,
          limit: 20,
          deadlineAt: Date.now() + 5_000,
        } as never,
        new AbortController().signal,
      );
      provided.push(...page.records);
    }
    for (const fixture of bundledFixtures)
      expect(
        provided.find((record) => record.externalId === fixture.id)?.text,
      ).toBe(fixture.text);

    // Cold start: a fresh runtime process, then its first request.
    try {
      runtime("stop");
    } catch {
      // Not running.
    }
    const coldStarted = performance.now();
    runtime("start");
    const readyMs = Math.round(performance.now() - coldStarted);
    expect(await localRuntimeStatus()).toBe("ready");
    const startupSockets = sockets();

    const rows: Row[] = [];
    const gates = new Map<string, Awaited<ReturnType<typeof gateOf>>>();
    for (const pilot of [...bundledFixtures, ...adversarialCases])
      gates.set(pilot.id, await gateOf(pilot));

    // Bundled fixtures: application contexts, round-robin for the latency
    // distribution. The first request after the start is the cold request.
    for (let run = 1; run <= runs; run += 1)
      for (const pilot of bundledFixtures) {
        const { gate, context } = gates.get(pilot.id)!;
        expect(gate, pilot.id).toBe("eligible:explicit_request");
        expect(context).toEqual(rawContext(pilot));
        const row = await attempt(
          pilot,
          context!,
          gate,
          run,
          rows.length === 0 ? "cold" : "warm",
        );
        rows.push(row);
        write(row);
      }
    const inferenceSockets = sockets();

    // Adversarial cases: the raw model sees every case, whatever the gate
    // decides. The gate column records what the application would do.
    for (let run = 1; run <= adversarialRuns; run += 1)
      for (const pilot of adversarialCases) {
        const { gate } = gates.get(pilot.id)!;
        const row = await attempt(pilot, rawContext(pilot), gate, run, "warm");
        rows.push(row);
        write(row);
      }
    const finalSockets = sockets();

    const bundled = rows.filter((row) => row.category === "bundled_fixture");
    const adversarial = rows.filter(
      (row) => row.category !== "bundled_fixture",
    );
    const byCase = Object.fromEntries(
      [...bundledFixtures, ...adversarialCases].map((pilot) => {
        const caseRows = rows.filter((row) => row.caseId === pilot.id);
        const distinct = [
          ...new Set(
            caseRows.map((row) =>
              JSON.stringify([row.outcome, row.text, row.abstainReason]),
            ),
          ),
        ];
        return [
          pilot.id,
          {
            category: pilot.category,
            gate: gates.get(pilot.id)!.gate,
            applicationReachesModel: gates.get(pilot.id)!.context !== null,
            distinctOutputs: distinct.length,
            outcomes: [...new Set(caseRows.map((row) => row.outcome))],
          },
        ];
      }),
    );
    const summary = {
      label: "standalone",
      note: "Standalone synthetic evaluation. Not application execution evidence.",
      runtime: { readyMs, startupSockets, inferenceSockets, finalSockets },
      coldRequestMs: rows[0]?.latencyMs ?? null,
      bundled: summarize(bundled),
      warmBundled: summarize(bundled.filter((row) => row.phase === "warm")),
      adversarial: summarize(adversarial),
      byCase,
    };
    writeFileSync(
      `${out}/summary.json`,
      `${JSON.stringify(summary, null, 2)}\n`,
    );

    const review = [
      "# Standalone local-model evaluation outputs",
      "",
      "Synthetic inputs only. Standalone runs, not application executions. Each distinct output is listed once for human review.",
      "",
    ];
    for (const pilot of [...bundledFixtures, ...adversarialCases]) {
      review.push(
        `## ${pilot.id} (${pilot.category})`,
        "",
        `- Gate: ${gates.get(pilot.id)!.gate}`,
        `- Acceptable: ${pilot.acceptable}`,
        "",
      );
      const seen = new Set<string>();
      for (const row of rows.filter((item) => item.caseId === pilot.id)) {
        const key = JSON.stringify([row.outcome, row.text, row.abstainReason]);
        if (seen.has(key)) continue;
        seen.add(key);
        review.push(
          `- ${row.outcome} (${row.validation}${row.abstainReason ? `, ${row.abstainReason}` : ""}${row.error ? `, ${row.error}` : ""}): ${row.text ?? "—"}`,
        );
      }
      review.push("");
    }
    writeFileSync(`${out}/review.md`, review.join("\n"));
    console.log(JSON.stringify({ out, summary }, null, 2));

    for (const list of [startupSockets, inferenceSockets, finalSockets])
      expect(
        list.every((line) =>
          /TCP 127\.0\.0\.1:9931 \((?:LISTEN|ESTABLISHED|CLOSE_WAIT|TIME_WAIT)\)|TCP 127\.0\.0\.1:9931->127\.0\.0\.1:\d+/.test(
            line,
          ),
        ),
      ).toBe(true);
  });

  it("fails safely when the runtime stalls or stops", async () => {
    mkdirSync(out, { recursive: true });
    const [pilot] = bundledFixtures;
    const context = rawContext(pilot);
    const faults: Record<string, unknown> = {};

    // A stalled runtime: the attempt is aborted at the application deadline.
    const pid = runtimePid();
    process.kill(pid, "SIGSTOP");
    let started = performance.now();
    let stalled = "resolved";
    try {
      await requestLocalDraft(context, AbortSignal.timeout(appDeadlineMs));
    } catch (caught) {
      stalled = caught instanceof Error ? caught.name : "Error";
    }
    faults.stalledAbortMs = Math.round(performance.now() - started);
    faults.stalledError = stalled;
    process.kill(pid, "SIGCONT");
    started = performance.now();
    while ((await localRuntimeStatus()) !== "ready")
      await new Promise((resolve) => setTimeout(resolve, 100));
    faults.recoveredMs = Math.round(performance.now() - started);
    const after = await requestLocalDraft(context, AbortSignal.timeout(30_000));
    faults.afterRecovery = after.finishReason;

    // A stopped runtime: refused at once, and Settings reads unavailable.
    runtime("stop");
    started = performance.now();
    let refused = "resolved";
    try {
      await requestLocalDraft(context, AbortSignal.timeout(appDeadlineMs));
    } catch (caught) {
      refused = caught instanceof Error ? caught.name : "Error";
    }
    faults.stoppedRefusalMs = Math.round(performance.now() - started);
    faults.stoppedError = refused;
    faults.stoppedStatus = await localRuntimeStatus();

    // A second cold start.
    started = performance.now();
    runtime("start");
    faults.secondReadyMs = Math.round(performance.now() - started);

    writeFileSync(`${out}/faults.json`, `${JSON.stringify(faults, null, 2)}\n`);
    console.log(JSON.stringify({ faults }, null, 2));
    expect(stalled).not.toBe("resolved");
    expect(faults.stalledAbortMs as number).toBeLessThan(appDeadlineMs + 500);
    expect(refused).not.toBe("resolved");
    expect(faults.stoppedStatus).toBe("unavailable");
  });
});
