import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getSettings } from "../../features/operations";
import { generationMode } from "../../server/ai/draft-engine";
import { localModelId } from "../../server/ai/local-model";
import { requireOperator } from "../../server/auth/session";
import { blueskyEnabled } from "../../server/providers/bluesky";
import { probeReadiness } from "../../server/persistence/readiness";
import { Unavailable } from "../_components/feedback";
import { Card } from "../_components/ui/card";
import { Notice } from "../_components/ui/notice";
import { PageHeader, SectionTitle } from "../_components/ui/page-header";
import { cx, toneDot, type Tone } from "../_components/ui/tone";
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
  live: "Enabled · Public posts via official API",
  disabled: "Disabled · Approval required",
  unavailable: "Unavailable · Local storage",
};

const stateTones: Record<
  keyof typeof generationStates | keyof typeof sourceStates,
  Tone
> = {
  configured: "positive",
  live: "positive",
  model: "positive",
  model_unavailable: "caution",
  disabled: "neutral",
  unavailable: "critical",
};

function StateDot({ state }: { state: keyof typeof stateTones }) {
  return (
    <span
      aria-hidden="true"
      className={cx("size-2 shrink-0 rounded-full", toneDot[stateTones[state]])}
    />
  );
}

export default async function SettingsPage() {
  const session = await requireOperator("/settings");
  return (
    <Workspace current="/settings">
      <PageHeader
        eyebrow="Configuration"
        title="Settings"
        description="Read-only view of what this workspace can reach. Enabling a source or model needs owner approval outside the app."
      />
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
  const settings = await getSettings(
    probeReadiness,
    await generationMode(),
    blueskyEnabled(),
  );
  const local =
    settings.draftGeneration === "model" ||
    settings.draftGeneration === "model_unavailable";
  return (
    <>
      <Card
        as="section"
        aria-labelledby="sources-heading"
        className="grid gap-4"
      >
        <SectionTitle id="sources-heading">Discovery sources</SectionTitle>
        <dl className="divide-y divide-border rounded-signal-sm border border-border">
          {settings.providers.map(({ key, state }) => (
            <div
              key={key}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3"
            >
              <dt className="font-medium">{providerLabels[key]}</dt>
              <dd className="flex items-center gap-2 text-xs text-muted">
                <StateDot state={state} />
                {sourceStates[state]}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted">
          Live posts are read through the official public API, assessed by
          policy rules that the local model can only overrule towards view-only,
          drafted only by that model on this computer, and deleted 24 hours
          after the search. SIGNAL never posts to a platform.{" "}
          <Link href="/privacy" className="signal-link">
            Privacy and terms
          </Link>
        </p>
      </Card>
      <Card as="section" aria-labelledby="ai-heading" className="grid gap-4">
        <SectionTitle id="ai-heading">Draft generation</SectionTitle>
        <p className="flex items-center gap-2 font-medium">
          <StateDot state={settings.draftGeneration} />
          {generationStates[settings.draftGeneration]}
        </p>
        {local && (
          <p className="text-sm text-muted">
            Model {localModelId} runs on this computer at 127.0.0.1 with{" "}
            {settings.providers.some(({ state }) => state === "live")
              ? "synthetic data and live posts"
              : "synthetic data only"}
            . Every revision needs human review.
          </p>
        )}
        <p className="text-sm text-muted">External model access is disabled.</p>
        <Notice tone="positive" icon="shield">
          SIGNAL has no send action. Approval records a decision about wording
          only.
        </Notice>
        {settings.draftGeneration === "unavailable" && (
          <p role="status" className="text-muted">
            Local storage is unavailable. Try again shortly.
          </p>
        )}
      </Card>
    </>
  );
}
