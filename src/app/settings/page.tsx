import type { Metadata } from "next";
import { Suspense } from "react";
import { getSettings } from "../../features/operations";
import { generationMode } from "../../server/ai/draft-engine";
import { localModelId } from "../../server/ai/local-model";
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

const generationStates = {
  configured: "Configured · Fixture mode",
  model: "Configured · Approved local model",
  model_unavailable: "Unavailable · Local model runtime is not running",
  disabled: "Disabled · Approval required",
  unavailable: "Unavailable · Local storage",
};

const sourceStates = {
  configured: "Configured · Synthetic",
  disabled: "Disabled · Approval required",
  unavailable: "Unavailable · Local storage",
};

export default async function SettingsPage() {
  const session = await requireOperator("/settings");
  return (
    <Workspace current="/settings">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
      {session.status === "ready" ? (
        <Suspense
          fallback={
            <p role="status" className="text-muted">
              Loading settings…
            </p>
          }
        >
          <SettingsContent />
        </Suspense>
      ) : (
        <Unavailable />
      )}
    </Workspace>
  );
}

async function SettingsContent() {
  const settings = await getSettings(probeReadiness, await generationMode());
  const local =
    settings.draftGeneration === "model" ||
    settings.draftGeneration === "model_unavailable";
  return (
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
              <dd>{sourceStates[state]}</dd>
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
        <p>{generationStates[settings.draftGeneration]}</p>
        {local && (
          <p className="text-sm text-muted">
            Model {localModelId} runs on this computer at 127.0.0.1 with
            synthetic data only. Every revision needs human review.
          </p>
        )}
        <p className="text-sm text-muted">External model access is disabled.</p>
        <p className="text-sm text-muted">
          SIGNAL has no send action. Approval records a decision about wording
          only.
        </p>
        {settings.draftGeneration === "unavailable" && (
          <p role="status" className="text-muted">
            Local storage is unavailable. Try again shortly.
          </p>
        )}
      </section>
    </>
  );
}
