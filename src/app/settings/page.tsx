import type { Metadata } from "next";
import { getSettings } from "../../features/operations";
import { requireOperator } from "../../server/auth/session";
import { probeReadiness } from "../../server/persistence/readiness";
import { Unavailable } from "../_components/feedback";
import { Workspace } from "../_components/workspace";

export const metadata: Metadata = {
  title: "Settings | SIGNAL",
  robots: { index: false, follow: false },
};

const providerLabels = {
  synthetic: "Synthetic Data",
  bluesky: "Bluesky",
  x: "X",
};

export default async function SettingsPage() {
  const session = await requireOperator("/settings");
  const settings =
    session.status === "ready" ? await getSettings(probeReadiness) : null;
  return (
    <Workspace current="/settings">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
      {settings ? (
        <>
          <section
            aria-labelledby="sources-heading"
            className="space-y-3 rounded-lg border border-border bg-surface p-5"
          >
            <h2 id="sources-heading" className="text-lg font-semibold">
              Discovery sources
            </h2>
            <dl className="space-y-2">
              {settings.providers.map(({ key, state }) => (
                <div key={key} className="flex flex-wrap justify-between gap-2">
                  <dt>{providerLabels[key]}</dt>
                  <dd>
                    {state === "ready" ? "Ready · Synthetic" : "Disabled"}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <section
            aria-labelledby="ai-heading"
            className="space-y-2 rounded-lg border border-border bg-surface p-5"
          >
            <h2 id="ai-heading" className="text-lg font-semibold">
              Draft generation
            </h2>
            <p>
              {settings.aiMode === "fixture"
                ? "Ready · Fixture mode"
                : "Unavailable · Fixture mode"}
            </p>
            {settings.aiMode === "disabled" && (
              <p role="status" className="text-muted">
                Local storage is unavailable. Try again shortly.
              </p>
            )}
          </section>
        </>
      ) : (
        <Unavailable />
      )}
    </Workspace>
  );
}
