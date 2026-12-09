import { expect, it, vi } from "vitest";
import { healthResponse, getSettings } from "../../src/features/operations";
import { parseAuditOptions } from "../../src/features/discovery/read-options";
import { encodeCursor } from "../../src/features/paging";
import { logConflict } from "../../src/features/log-conflict";

it.each([true, false, new Error("private credential")])(
  "returns only a bounded readiness body for %s",
  async (result) => {
    const response = await healthResponse(async () => {
      if (result instanceof Error) throw result;
      return result;
    });
    expect(response.status).toBe(result === true ? 200 : 503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      status: result === true ? "ok" : "degraded",
    });
  },
);

it("reports only fixture capabilities and handles unavailable storage", async () => {
  const ready = await getSettings(async () => true, "fixture");
  expect(ready).toEqual({
    providers: [
      { key: "synthetic", state: "configured" },
      { key: "bluesky", state: "disabled" },
      { key: "x", state: "disabled" },
    ],
    draftGeneration: "configured",
  });
  expect(await getSettings(async () => false, "fixture")).toEqual({
    providers: [
      { key: "synthetic", state: "unavailable" },
      { key: "bluesky", state: "disabled" },
      { key: "x", state: "disabled" },
    ],
    draftGeneration: "unavailable",
  });
});

it("reports Bluesky as live only when its switch is on and storage is ready", async () => {
  const live = await getSettings(async () => true, "fixture", true);
  expect(live.providers[1]).toEqual({ key: "bluesky", state: "live" });
  const down = await getSettings(async () => false, "fixture", true);
  expect(down.providers[1]).toEqual({ key: "bluesky", state: "unavailable" });
  expect(live.providers[2]).toEqual({ key: "x", state: "disabled" });
});

it("reports draft generation as disabled when the configuration gate refuses it", async () => {
  await expect(
    getSettings(async () => true, "disabled"),
  ).resolves.toMatchObject({
    draftGeneration: "disabled",
  });
  await expect(
    getSettings(async () => false, "disabled"),
  ).resolves.toMatchObject({
    draftGeneration: "unavailable",
  });
});

it("reports the approved local model and whether its runtime is ready", async () => {
  await expect(getSettings(async () => true, "model")).resolves.toMatchObject({
    draftGeneration: "model",
  });
  await expect(
    getSettings(async () => true, "model_unavailable"),
  ).resolves.toMatchObject({ draftGeneration: "model_unavailable" });
  await expect(getSettings(async () => false, "model")).resolves.toMatchObject({
    draftGeneration: "unavailable",
  });
});

it("binds the audit cursor to an entity filter and rejects a malformed cursor", () => {
  const id = "c8fd7b35-f382-4f17-900d-2ba6456d8323";
  const cursor = encodeCursor({ id, at: "2026-12-05T20:00:00Z", entityId: id });
  expect(parseAuditOptions({ entityId: id, cursor })?.after?.id).toBe(id);
  expect(parseAuditOptions({ cursor })).toBeNull();
  expect(parseAuditOptions({ cursor: "bad" })).toBeNull();
});

it("emits only the operation, closed error code and request reference", () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    logConflict("review", "CONFLICT", "c8fd7b35-f382-4f17-900d-2ba6456d8323");
    logConflict("review", "INVALID_INPUT", "untrusted input");
    expect(info).toHaveBeenCalledTimes(1);
    expect(JSON.parse(info.mock.calls[0][0])).toEqual({
      action: "review.rejected",
      code: "CONFLICT",
      requestId: "c8fd7b35-f382-4f17-900d-2ba6456d8323",
    });
  } finally {
    info.mockRestore();
  }
});
