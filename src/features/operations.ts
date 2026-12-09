type Probe = () => Promise<boolean>;

async function isReady(probe: Probe) {
  try {
    return await probe();
  } catch {
    return false;
  }
}

export async function healthResponse(probe: Probe) {
  const ready = await isReady(probe);
  return Response.json(
    { status: ready ? "ok" : "degraded" },
    { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}

export async function getSettings(
  probe: Probe,
  generation: "fixture" | "model" | "model_unavailable" | "disabled",
  bluesky = false,
) {
  const ready = await isReady(probe);
  return {
    providers: [
      { key: "synthetic", state: ready ? "configured" : "unavailable" },
      {
        key: "bluesky",
        state: !bluesky ? "disabled" : ready ? "live" : "unavailable",
      },
      { key: "x", state: "disabled" },
    ],
    draftGeneration: !ready
      ? "unavailable"
      : generation === "fixture"
        ? "configured"
        : generation,
  } as const;
}
