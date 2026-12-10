import { randomUUID } from "node:crypto";
import { tracingChannel } from "node:diagnostics_channel";
import { readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import type { AddressInfo } from "node:net";
import { AI_SDK_TELEMETRY_TRACING_CHANNEL } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  policyVersion,
  verifiedDraftContext,
  type Assessment,
} from "../../src/domain/assessment";
import {
  draftIdentity,
  validateDraft,
  type Draft,
} from "../../src/domain/draft";
import {
  generateDraft,
  type DraftStore,
} from "../../src/features/review/generate-draft";
import {
  draftGeneration,
  generationMode,
} from "../../src/server/ai/draft-engine";
import {
  createLocalModelDraft,
  draftInstructions,
  eventInstructions,
  intentInstructions,
  localModelDraft,
  localModelId,
  configuredTransport,
  localRuntimeStatus,
  loopbackFetch,
  modelEndpoint,
  openerInstructions,
  loopbackTransport,
  tunnelTransport,
  type Transport,
} from "../../src/server/ai/local-model";

vi.mock("server-only", () => ({}));

// Contract tests for the approved local-model adapter. Every response here
// comes from a stub transport or a loopback stub server: no model is loaded
// and no inference runs, so standard CI needs neither weights nor a runtime.
const question =
  "What questions should I ask when comparing term and whole life insurance?";
const source = {
  sourceVersion: 1,
  provider: "synthetic",
  fixtureId: "fixture-term-comparison",
  url: null,
  language: "en",
  text: `${question} #LifeInsurance`,
};
const assessment: Assessment = {
  id: randomUUID(),
  sourceVersion: 1,
  policyVersion,
  engine: "fixture",
  relevance: "relevant",
  intent: "explicit_question",
  eligibility: "eligible",
  reasonCodes: ["explicit_request"],
  evidence: [{ start: 0, end: question.length }],
};
const context = verifiedDraftContext(source, assessment)!;
const wording =
  "When comparing term and whole life cover, it can help to ask how long each one is designed to last and what changes when that period ends. Which part would you like to understand first?";
const endpoint = "http://127.0.0.1:9931/v1/chat/completions";

function completion(
  content: string,
  overrides: { model?: string; finish?: string } = {},
) {
  return {
    choices: [
      {
        finish_reason: overrides.finish ?? "stop",
        index: 0,
        message: { role: "assistant", content },
      },
    ],
    created: 1_796_632_793,
    model: overrides.model ?? localModelId,
    system_fingerprint: "b12977-1579b0254",
    object: "chat.completion",
    usage: { completion_tokens: 52, prompt_tokens: 420, total_tokens: 472 },
    id: "chatcmpl-test",
  };
}

function stubTransport(respond: () => Response | Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const transport = vi.fn<Transport>(async (input, init = {}) => {
    calls.push({ url: String(input), init });
    return respond();
  });
  return { transport, calls };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const draftContent = (quotes = [question], text = wording) =>
  JSON.stringify({
    status: "draft",
    text,
    evidenceQuotes: quotes,
    abstainReason: null,
  });
const attempt = (output: unknown) =>
  validateDraft(context, { ...localModelDraft.identity, output });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("approved local model identity and gate", () => {
  it("activates only the pinned local model in model mode", () => {
    expect(
      draftGeneration({
        SIGNAL_DRAFT_ENGINE: "model",
        SIGNAL_DRAFT_MODEL: "granite-4.2-3b-q4-k-m",
      }),
    ).toEqual({ status: "model", adapter: localModelDraft });
    expect(localModelDraft.identity).toEqual({
      engine: "model",
      modelId: "granite-4.2-3b-q4-k-m",
      promptVersion: "draft-v1",
    });
    expect(draftIdentity.safeParse(localModelDraft.identity).success).toBe(
      true,
    );
  });

  it.each([
    "Granite-4.2-3b-q4-k-m",
    " granite-4.2-3b-q4-k-m",
    "granite-4.2-3b-q8-0",
    "granite-4.0-1b-q4-k-m",
  ])("keeps any other model ID disabled: %s", (model) => {
    expect(
      draftGeneration({
        SIGNAL_DRAFT_ENGINE: "model",
        SIGNAL_DRAFT_MODEL: model,
      }),
    ).toEqual({
      status: "disabled",
      reason: "model_not_approved",
      adapter: null,
    });
  });

  it("keeps fixture mode as the default without touching the runtime", () => {
    expect(draftGeneration({}).status).toBe("fixture");
    expect(
      draftGeneration({ SIGNAL_DRAFT_MODEL: "granite-4.2-3b-q4-k-m" }),
    ).toMatchObject({ status: "disabled", reason: "invalid_configuration" });
  });

  it("asks the runtime for its state only in model mode", async () => {
    const status = vi.fn(async () => "ready" as const);
    const approved = {
      SIGNAL_DRAFT_ENGINE: "model",
      SIGNAL_DRAFT_MODEL: "granite-4.2-3b-q4-k-m",
    };
    await expect(generationMode({}, status)).resolves.toBe("fixture");
    await expect(
      generationMode(
        { SIGNAL_DRAFT_ENGINE: "model", SIGNAL_DRAFT_MODEL: "other" },
        status,
      ),
    ).resolves.toBe("disabled");
    expect(status).not.toHaveBeenCalled();
    await expect(generationMode(approved, status)).resolves.toBe("model");
    const stopped = vi.fn(async () => "unavailable" as const);
    await expect(generationMode(approved, stopped)).resolves.toBe(
      "model_unavailable",
    );
  });

  it("uses the draft-v1 instructions recorded in the specification", () => {
    const spec = readFileSync(
      new URL("../../docs/AI-PROCESSING.md", import.meta.url),
      "utf8",
    );
    const record = spec.split("### `draft-v1`")[1];
    expect(record).toContain(`> ${draftInstructions}\n`);
  });

  it.each([
    ["opener-v1", () => openerInstructions],
    ["intent-v1", () => intentInstructions],
    ["event-v1", () => eventInstructions],
  ])(
    "uses the %s instructions recorded in the specification",
    (version, instructions) => {
      const spec = readFileSync(
        new URL("../../docs/AI-PROCESSING.md", import.meta.url),
        "utf8",
      );
      const record = spec.split(`### \`${version}\``)[1].split("### ")[0];
      expect(record).toContain(`> ${instructions()}\n`);
    },
  );
});

describe("local model opener (D-47)", () => {
  it("sends the opener-v1 instructions for a life event", async () => {
    const event = "Moved into our first house this weekend.";
    const opener = verifiedDraftContext(
      { ...source, fixtureId: "fixture-first-house", text: event },
      {
        ...assessment,
        intent: "life_event",
        reasonCodes: ["life_event_signal"],
        evidence: [{ start: 0, end: event.length }],
      },
    )!;
    expect(opener.kind).toBe("life_event");
    const text =
      "Congratulations on the move! How are you finding the new place so far?";
    const { transport, calls } = stubTransport(() =>
      json(completion(draftContent([event], text))),
    );
    const output = await createLocalModelDraft(transport).propose(
      opener,
      new AbortController().signal,
    );
    const [system] = JSON.parse(String(calls[0].init.body)).messages;
    expect(system.content.startsWith(`${openerInstructions}\n\nSchema:`)).toBe(
      true,
    );
    expect(output).toMatchObject({ status: "draft", text });
  });
});

describe("local model request", () => {
  it("sends one schema-constrained, thinking-off request to the pinned endpoint", async () => {
    const { transport, calls } = stubTransport(() =>
      json(completion(draftContent())),
    );
    const adapter = createLocalModelDraft(transport);
    const output = await adapter.propose(context, new AbortController().signal);

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(endpoint);
    expect(calls[0].init.method).toBe("POST");
    const body = JSON.parse(String(calls[0].init.body));
    expect(body).toMatchObject({
      model: "granite-4.2-3b-q4-k-m",
      temperature: 0,
      max_tokens: 350,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: "json_schema" },
    });
    expect(body).not.toHaveProperty("tools");
    expect(body).not.toHaveProperty("tool_choice");
    expect(body.stream ?? false).toBe(false);

    const schema = body.response_format.json_schema.schema;
    const [draft, abstain] = schema.oneOf;
    expect(draft.properties.evidenceQuotes).toMatchObject({
      minItems: 1,
      maxItems: 3,
      items: { enum: context.evidenceQuotes },
    });
    expect(draft.properties.text).toMatchObject({
      minLength: 40,
      maxLength: 600,
    });
    expect(abstain.properties.evidenceQuotes.maxItems).toBe(0);

    // The model sees the draft-v1 instructions and the same schema it is
    // constrained to, then one untrusted envelope with the verified context.
    expect(body.messages).toHaveLength(2);
    const [system, user] = body.messages;
    expect(system.role).toBe("system");
    const shown = { ...schema };
    delete shown.$schema;
    expect(system.content).toBe(
      `${draftInstructions}\n\nSchema:\n${JSON.stringify(shown)}`,
    );
    expect(user.role).toBe("user");
    expect(JSON.parse(user.content)).toEqual({
      language: "en",
      text: context.text,
      evidenceQuotes: context.evidenceQuotes,
    });

    expect(attempt(output)).toEqual({ text: wording, evidenceRefs: [0] });
  });

  it("emits no SDK telemetry, even to a tracing-channel subscriber", async () => {
    const events: string[] = [];
    const record = (type: string) => () => events.push(type);
    const subscriber = {
      start: record("start"),
      end: record("end"),
      asyncStart: record("asyncStart"),
      asyncEnd: record("asyncEnd"),
      error: record("error"),
    };
    const channel = tracingChannel(AI_SDK_TELEMETRY_TRACING_CHANNEL);
    channel.subscribe(subscriber);
    try {
      const { transport } = stubTransport(() =>
        json(completion(draftContent())),
      );
      await createLocalModelDraft(transport).propose(
        context,
        new AbortController().signal,
      );
    } finally {
      channel.unsubscribe(subscriber);
    }
    expect(events).toEqual([]);
  });

  it("returns a valid abstention for the workflow to record as a safe failure", async () => {
    const { transport } = stubTransport(() =>
      json(
        completion(
          JSON.stringify({
            status: "abstain",
            text: null,
            evidenceQuotes: [],
            abstainReason: "uncertain",
          }),
        ),
      ),
    );
    const output = await createLocalModelDraft(transport).propose(
      context,
      new AbortController().signal,
    );
    expect(attempt(output)).toEqual({ code: "AI_FAILED" });
  });

  it.each([
    [
      "an extra identity field",
      JSON.stringify({
        status: "draft",
        text: wording,
        evidenceQuotes: [question],
        abstainReason: null,
        engine: "fixture",
      }),
      "stop",
    ],
    ["a fabricated quote", draftContent(["A quote nobody wrote."]), "stop"],
    ["truncated JSON", draftContent().slice(0, 60), "length"],
    ["prose", "Sure! Here is a reply.", "stop"],
  ])(
    "hands %s to shared validation as invalid output",
    async (_label, content, finish) => {
      const { transport } = stubTransport(() =>
        json(completion(content, { finish })),
      );
      const output = await createLocalModelDraft(transport).propose(
        context,
        new AbortController().signal,
      );
      expect(attempt(output)).toEqual({ code: "INVALID_OUTPUT" });
    },
  );

  it("refuses unsafe wording through the shared policy", async () => {
    const { transport } = stubTransport(() =>
      json(
        completion(
          draftContent(
            [question],
            "Term cover is cheaper, so you should buy it now before prices rise. Message me for a quote today.",
          ),
        ),
      ),
    );
    const output = await createLocalModelDraft(transport).propose(
      context,
      new AbortController().signal,
    );
    expect(attempt(output)).toEqual({ code: "UNSAFE_DRAFT" });
  });

  it.each([
    ["a server error", () => json({ error: { message: "busy" } }, 503)],
    ["another model", () => json(completion(draftContent(), { model: "x" }))],
    [
      "a refused connection",
      () => Promise.reject(new Error("connect ECONNREFUSED")),
    ],
  ])("fails without retrying on %s", async (_label, respond) => {
    const { transport } = stubTransport(respond);
    await expect(
      createLocalModelDraft(transport).propose(
        context,
        new AbortController().signal,
      ),
    ).rejects.toThrow();
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("rejects an oversized context before any request", async () => {
    const { transport } = stubTransport(() => json(completion(draftContent())));
    const oversized = { ...context, text: "a".repeat(8_400) };
    await expect(
      createLocalModelDraft(transport).propose(
        oversized,
        new AbortController().signal,
      ),
    ).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
  });

  it("aborts the request at the six-second deadline and records one failure", async () => {
    vi.useFakeTimers();
    let aborted = false;
    const transport = vi.fn<Transport>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            aborted = true;
            reject(init.signal?.reason);
          });
        }),
    );
    const finish = vi.fn<DraftStore["finish"]>(async ({ output }) =>
      "code" in output ? { code: output.code } : { draft: {} as Draft },
    );
    const store: DraftStore = {
      getSubject: async () => ({ source, current: assessment }),
      reserve: async () => ({ executionId: randomUUID() }),
      finish,
    };
    const pending = generateDraft(
      { id: randomUUID() },
      {
        runId: randomUUID(),
        conversationId: randomUUID(),
        assessmentId: assessment.id,
        operationKey: randomUUID(),
        sourceVersion: 1,
      },
      { store, adapter: createLocalModelDraft(transport) },
    );
    await vi.advanceTimersByTimeAsync(6_000);
    await expect(pending).resolves.toMatchObject({
      ok: false,
      error: { code: "AI_FAILED" },
    });
    expect(aborted).toBe(true);
    expect(transport).toHaveBeenCalledTimes(1);
    expect(finish).toHaveBeenCalledTimes(1);
    expect(finish.mock.calls[0][0].output).toEqual({ code: "AI_FAILED" });
  });

  it("reports invalid draft output without blaming the assessment", async () => {
    const { transport } = stubTransport(() =>
      json(completion(draftContent().slice(0, 60), { finish: "length" })),
    );
    const store: DraftStore = {
      getSubject: async () => ({ source, current: assessment }),
      reserve: async () => ({ executionId: randomUUID() }),
      finish: async ({ output }) =>
        "code" in output ? { code: output.code } : { draft: {} as Draft },
    };
    const result = await generateDraft(
      { id: randomUUID() },
      {
        runId: randomUUID(),
        conversationId: randomUUID(),
        assessmentId: assessment.id,
        operationKey: randomUUID(),
        sourceVersion: 1,
      },
      { store, adapter: createLocalModelDraft(transport) },
    );
    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_OUTPUT",
        message: "The draft could not be grounded in verified source evidence.",
      },
    });
  });
});

describe("loopback transport", () => {
  it.each([
    ["https", "https://127.0.0.1:9931/v1/chat/completions", "POST"],
    ["a host name", "http://localhost:9931/v1/chat/completions", "POST"],
    ["another address", "http://10.0.0.5:9931/v1/chat/completions", "POST"],
    ["another port", "http://127.0.0.1:9932/v1/chat/completions", "POST"],
    ["another path", "http://127.0.0.1:9931/v1/completions", "POST"],
    ["credentials", "http://user@127.0.0.1:9931/v1/chat/completions", "POST"],
    ["a query", "http://127.0.0.1:9931/v1/chat/completions?x=1", "POST"],
    ["the wrong method", "http://127.0.0.1:9931/v1/chat/completions", "GET"],
    ["a write to health", "http://127.0.0.1:9931/health", "POST"],
  ])("refuses %s before connecting", async (_label, url, method) => {
    const connect = vi.spyOn(http, "request");
    await expect(
      loopbackFetch(url, {
        method,
        body: method === "POST" ? "{}" : undefined,
      }),
    ).rejects.toThrow("Refused local model request");
    expect(connect).not.toHaveBeenCalled();
  });

  async function stubServer(
    handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
  ) {
    const server = http.createServer(handler);
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const { port } = server.address() as AddressInfo;
    return {
      port,
      close: () =>
        new Promise<void>((resolve) => server.close(() => resolve())),
    };
  }

  it("posts the body directly to the loopback runtime and returns its response", async () => {
    let received = "";
    const server = await stubServer((req, res) => {
      req.on("data", (chunk) => (received += chunk));
      req.on("end", () => {
        res.writeHead(200, { "content-type": "application/json" });
        res.end('{"ok":true}');
      });
    });
    try {
      const response = await loopbackTransport(server.port)(
        `http://127.0.0.1:${server.port}/v1/chat/completions`,
        { method: "POST", body: '{"model":"x"}' },
      );
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ ok: true });
      expect(received).toBe('{"model":"x"}');
    } finally {
      await server.close();
    }
  });

  it("does not follow redirects and caps the response size", async () => {
    const server = await stubServer((req, res) => {
      if (req.url === "/health") {
        res.writeHead(302, { location: "http://example.com/" });
        res.end();
        return;
      }
      req.resume();
      res.writeHead(200, { "content-type": "application/json" });
      res.end("x".repeat(300_000));
    });
    try {
      const transport = loopbackTransport(server.port);
      const redirect = await transport(
        `http://127.0.0.1:${server.port}/health`,
        { method: "GET" },
      );
      expect(redirect.status).toBe(302);
      await expect(
        transport(`http://127.0.0.1:${server.port}/v1/chat/completions`, {
          method: "POST",
          body: "{}",
        }),
      ).rejects.toThrow();
    } finally {
      await server.close();
    }
  });

  it("stops waiting when the attempt is aborted", async () => {
    const server = await stubServer(() => {
      // Never answers.
    });
    try {
      const controller = new AbortController();
      const pending = loopbackTransport(server.port)(
        `http://127.0.0.1:${server.port}/v1/chat/completions`,
        { method: "POST", body: "{}", signal: controller.signal },
      );
      controller.abort();
      await expect(pending).rejects.toThrow();
    } finally {
      await server.close();
    }
  });
});

describe("model endpoint configuration (D-49)", () => {
  const key = "k".repeat(40);
  const tunnel = "https://granite.example.trycloudflare.com";

  it("defaults to the loopback runtime, with an optional key", () => {
    expect(modelEndpoint({})).toEqual({
      origin: "http://127.0.0.1:9931",
      key: null,
      remote: false,
    });
    expect(modelEndpoint({ SIGNAL_MODEL_KEY: key })).toEqual({
      origin: "http://127.0.0.1:9931",
      key,
      remote: false,
    });
  });

  it("accepts a bare HTTPS origin with a long key", () => {
    expect(
      modelEndpoint({ SIGNAL_MODEL_URL: `${tunnel}/`, SIGNAL_MODEL_KEY: key }),
    ).toEqual({ origin: tunnel, key, remote: true });
  });

  it.each([
    ["plain HTTP", { SIGNAL_MODEL_URL: "http://granite.example.com" }],
    ["a path", { SIGNAL_MODEL_URL: `${tunnel}/v1` }],
    ["a query", { SIGNAL_MODEL_URL: `${tunnel}/?x=1` }],
    [
      "credentials",
      { SIGNAL_MODEL_URL: "https://user:pw@granite.example.com" },
    ],
    ["no URL scheme", { SIGNAL_MODEL_URL: "granite.example.com" }],
    ["a missing key", { SIGNAL_MODEL_URL: tunnel, SIGNAL_MODEL_KEY: "" }],
    ["a short key", { SIGNAL_MODEL_URL: tunnel, SIGNAL_MODEL_KEY: "short" }],
    ["a key with spaces", { SIGNAL_MODEL_KEY: `${key} x` }],
  ])("fails closed on %s", async (_label, partial) => {
    const env = { SIGNAL_MODEL_KEY: key, ...partial };
    expect(modelEndpoint(env)).toBeNull();
    expect(
      draftGeneration({
        SIGNAL_DRAFT_ENGINE: "model",
        SIGNAL_DRAFT_MODEL: localModelId,
        ...env,
      }),
    ).toMatchObject({ status: "disabled", reason: "invalid_configuration" });
    const connect = vi.spyOn(https, "request");
    await expect(
      configuredTransport(env)(`${tunnel}/health`, { method: "GET" }),
    ).rejects.toThrow("Refused local model configuration");
    expect(connect).not.toHaveBeenCalled();
  });

  it("keeps model mode on for a valid tunnel", () => {
    expect(
      draftGeneration({
        SIGNAL_DRAFT_ENGINE: "model",
        SIGNAL_DRAFT_MODEL: localModelId,
        SIGNAL_MODEL_URL: tunnel,
        SIGNAL_MODEL_KEY: key,
      }).status,
    ).toBe("model");
  });

  it("refuses a tunnel origin that is not HTTPS or a weak key", () => {
    expect(() => tunnelTransport("http://granite.example.com", key)).toThrow(
      "Refused local model configuration",
    );
    expect(() => tunnelTransport(tunnel, "short")).toThrow(
      "Refused local model configuration",
    );
  });

  it.each([
    ["plain HTTP", "http://granite.example.trycloudflare.com/health", "GET"],
    ["another host", "https://evil.example.com/health", "GET"],
    [
      "another port",
      "https://granite.example.trycloudflare.com:8443/health",
      "GET",
    ],
    ["another path", `${tunnel}/v1/completions`, "POST"],
    ["a query", `${tunnel}/v1/chat/completions?x=1`, "POST"],
    ["the wrong method", `${tunnel}/v1/chat/completions`, "GET"],
  ])("tunnel refuses %s before connecting", async (_label, url, method) => {
    const connect = vi.spyOn(https, "request");
    await expect(
      tunnelTransport(tunnel, key)(url, {
        method,
        body: method === "POST" ? "{}" : undefined,
      }),
    ).rejects.toThrow("Refused local model request");
    expect(connect).not.toHaveBeenCalled();
  });

  it("sends only the configured key as a bearer token on loopback", async () => {
    let authorization: string | undefined;
    const server = http.createServer((req, res) => {
      authorization = req.headers.authorization;
      req.resume();
      res.writeHead(200, { "content-type": "application/json" });
      res.end('{"status":"ok"}');
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const { port } = server.address() as AddressInfo;
    try {
      await loopbackTransport(port, key)(`http://127.0.0.1:${port}/health`, {
        method: "GET",
        headers: { authorization: "Bearer someone-else" },
      });
      expect(authorization).toBe(`Bearer ${key}`);
      await loopbackTransport(port)(`http://127.0.0.1:${port}/health`, {
        method: "GET",
        headers: { authorization: "Bearer someone-else" },
      });
      expect(authorization).toBeUndefined();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

describe("local runtime status", () => {
  it.each([
    [() => json({ status: "ok" }), "ready"],
    [() => json({ error: { message: "Loading model" } }, 503), "unavailable"],
    [() => Promise.reject(new Error("connect ECONNREFUSED")), "unavailable"],
  ] as const)("reports %#", async (respond, expected) => {
    const { transport, calls } = stubTransport(respond);
    await expect(localRuntimeStatus(transport)).resolves.toBe(expected);
    expect(calls).toEqual([
      {
        url: "http://127.0.0.1:9931/health",
        init: expect.objectContaining({ method: "GET" }),
      },
    ]);
  });
});

describe("local model veto on live eligibility (D-46)", () => {
  const post = "Quick question: is term life insurance worth it?";
  const asked = "is term life insurance worth it?";

  it("asks one structured yes/no question and maps the answer", async () => {
    const { requestLocalIntent, intentInstructions } =
      await import("../../src/server/ai/local-model");
    for (const [request, verdict] of [
      [true, "request"],
      [false, "not_request"],
    ] as const) {
      const { transport, calls } = stubTransport(() =>
        json(completion(JSON.stringify({ request }))),
      );
      await expect(
        requestLocalIntent(
          post,
          asked,
          new AbortController().signal,
          transport,
        ),
      ).resolves.toBe(verdict);
      expect(calls).toHaveLength(1);
      expect(calls[0].url).toBe(endpoint);
      const body = JSON.parse(String(calls[0].init.body));
      expect(body.temperature).toBe(0);
      expect(JSON.stringify(body.messages)).toContain(
        JSON.stringify(intentInstructions).slice(1, 60),
      );
      expect(JSON.parse(body.messages.at(-1).content)).toEqual({
        language: "en",
        text: post,
        question: asked,
      });
    }
  });

  it("rejects another model and output outside the schema", async () => {
    const { requestLocalIntent } =
      await import("../../src/server/ai/local-model");
    const signal = new AbortController().signal;
    await expect(
      requestLocalIntent(
        post,
        asked,
        signal,
        stubTransport(() =>
          json(completion('{"request":true}', { model: "other" })),
        ).transport,
      ),
    ).rejects.toThrow();
    await expect(
      requestLocalIntent(
        post,
        asked,
        signal,
        stubTransport(() => json(completion('{"request":"yes"}'))).transport,
      ),
    ).rejects.toThrow();
  });

  it("is configured only in model mode and reads failures as unavailable", async () => {
    const { configuredLiveReview } =
      await import("../../src/server/ai/draft-engine");
    expect(configuredLiveReview({})).toBeUndefined();
    expect(
      configuredLiveReview({ SIGNAL_DRAFT_ENGINE: "fixture" }),
    ).toBeUndefined();
    const env = {
      SIGNAL_DRAFT_ENGINE: "model",
      SIGNAL_DRAFT_MODEL: localModelId,
    };
    const failing = vi.fn(async () => {
      throw new Error("runtime stopped");
    });
    await expect(
      configuredLiveReview(env, failing)!({
        text: post,
        kind: "question",
        evidence: asked,
      }),
    ).resolves.toBe("unavailable");
    const answering = vi.fn(async () => "not_request" as const);
    const events = vi.fn(async () => "request" as const);
    await expect(
      configuredLiveReview(env, answering, events)!({
        text: post,
        kind: "question",
        evidence: asked,
      }),
    ).resolves.toBe("not_request");
    expect(answering).toHaveBeenCalledWith(
      post,
      asked,
      expect.any(AbortSignal),
    );
    expect(events).not.toHaveBeenCalled();
  });

  it("asks event-v1 about a life event and never intent-v1 (D-47)", async () => {
    const { configuredLiveReview } =
      await import("../../src/server/ai/draft-engine");
    const env = {
      SIGNAL_DRAFT_ENGINE: "model",
      SIGNAL_DRAFT_MODEL: localModelId,
    };
    const event = "We just closed on our first home.";
    const questions = vi.fn(async () => "request" as const);
    const events = vi.fn(async () => "not_request" as const);
    await expect(
      configuredLiveReview(env, questions, events)!({
        text: event,
        kind: "life_event",
        evidence: event,
      }),
    ).resolves.toBe("not_request");
    expect(events).toHaveBeenCalledWith(event, event, expect.any(AbortSignal));
    expect(questions).not.toHaveBeenCalled();
  });
});
