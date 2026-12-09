"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Badge } from "../_components/ui/badge";
import { cx } from "../_components/ui/tone";
import { loadMotion, motionAllowed } from "./motion";
import { outcomeLabels, outcomeTones, type Outcome } from "./outcome";
import type { Sample } from "./samples";

const custom = "custom";

// Shows the source text with the cited evidence marked, so the visitor sees
// exactly which words the decision rests on.
function SourceText({
  text,
  evidence,
}: {
  text: string;
  evidence: string | null;
}) {
  const start = evidence ? text.indexOf(evidence) : -1;
  if (!evidence || start < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, start)}
      <mark className="rounded-[2px] bg-positive-tint px-0.5 text-positive">
        {evidence}
      </mark>
      {text.slice(start + evidence.length)}
    </>
  );
}

function draftCopy(outcome: Outcome, draft: string | null, isCustom: boolean) {
  if (outcome.eligibility === "excluded")
    return "No draft. SIGNAL never drafts for an excluded conversation, and nobody is contacted.";
  if (outcome.eligibility === "view_only")
    return "No draft. The conversation stays readable, but SIGNAL will not suggest a reply.";
  if (draft) return draft;
  return isCustom
    ? "SIGNAL would ask its approved local model for a draft that answers only the marked question. Wording with promises, prices, advice, urgency or contact requests is rejected before review."
    : "A draft would be prepared for review.";
}

export function Playground({ samples }: { samples: Sample[] }) {
  const [selected, setSelected] = useState(samples[0].id);
  const [text, setText] = useState("");
  const [customOutcome, setCustomOutcome] = useState<Outcome | null>(null);
  const stages = useRef<HTMLOListElement>(null);
  const first = useRef(true);
  const textId = useId();
  const noteId = useId();

  const isCustom = selected === custom;
  const sample = samples.find(({ id }) => id === selected) ?? samples[0];
  const shownText = isCustom ? text : sample.text;
  const outcome = isCustom
    ? text.trim()
      ? customOutcome
      : null
    : sample.outcome;

  // Typed text is checked in the browser after a short pause. The policy
  // module loads on first use, so visitors who never type never fetch it.
  useEffect(() => {
    if (!isCustom) return;
    if (!text.trim()) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      const { assessText } = await import("./assess-text");
      const result = await assessText(text);
      if (current) setCustomOutcome(result);
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [isCustom, text]);

  const key = `${selected}:${outcome?.eligibility ?? "none"}`;
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!motionAllowed() || !stages.current) return;
    const items = stages.current.querySelectorAll("[data-stage]");
    let tween: { kill(): void } | undefined;
    loadMotion().then(({ gsap }) => {
      tween = gsap.fromTo(
        items,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          stagger: 0.07,
          ease: "power2.out",
          clearProps: "opacity,transform",
        },
      );
    });
    return () => tween?.kill();
  }, [key]);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
      <div className="grid content-start gap-6">
        <fieldset className="grid gap-2">
          <legend className="mb-3 text-sm font-semibold">
            Pick a synthetic post
          </legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {samples.map(({ id, label, outcome: result }) => (
              <label
                key={id}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-signal-sm border border-border bg-surface px-3.5 py-2.5 text-sm transition-colors duration-(--signal-duration-fast) hover:border-control-border has-checked:border-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
              >
                <span className="flex items-center gap-2.5 font-medium">
                  <input
                    type="radio"
                    name="home-sample"
                    value={id}
                    checked={selected === id}
                    onChange={() => setSelected(id)}
                    className="size-4 accent-(--signal-action) outline-none"
                  />
                  {label}
                </span>
                <Badge tone={outcomeTones[result.eligibility]}>
                  {outcomeLabels[result.eligibility]}
                </Badge>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-2">
          <label htmlFor={textId} className="text-sm font-semibold">
            Or write your own post
          </label>
          <textarea
            id={textId}
            rows={3}
            maxLength={500}
            value={text}
            aria-describedby={noteId}
            placeholder="How much life insurance does a new parent usually need?"
            onFocus={() => setSelected(custom)}
            onChange={(event) => {
              setSelected(custom);
              setText(event.target.value);
            }}
            className="signal-input resize-y leading-relaxed"
          />
          <p id={noteId} className="text-sm text-muted">
            Checked in this browser with the rules SIGNAL applies to live posts.
            Nothing you type is sent or stored. English only.
          </p>
        </div>
      </div>

      <ol
        ref={stages}
        aria-label="What SIGNAL does with this post"
        className="grid content-start gap-px self-start overflow-hidden rounded-signal border border-border bg-border"
      >
        <li data-stage className="grid gap-2 bg-surface p-5">
          <span className="text-sm font-semibold">
            <span className="mr-2 text-muted tabular-nums">1</span>Source
          </span>
          <p className="text-[1.0625rem] leading-relaxed wrap-anywhere">
            {shownText ? (
              <SourceText
                text={shownText}
                evidence={outcome?.evidence ?? null}
              />
            ) : (
              <span className="text-muted">Start typing to see a result.</span>
            )}
          </p>
          <p className="text-xs text-muted">
            {isCustom ? "Your text" : "Synthetic example"} · public post, kept
            with its source
          </p>
        </li>
        <li data-stage className="grid gap-2 bg-surface p-5">
          <span className="text-sm font-semibold">
            <span className="mr-2 text-muted tabular-nums">2</span>Rules
          </span>
          <div aria-live="polite" className="grid gap-2">
            {outcome ? (
              <>
                <Badge
                  as="p"
                  tone={outcomeTones[outcome.eligibility]}
                  className="text-sm"
                >
                  {outcomeLabels[outcome.eligibility]}
                </Badge>
                <ul className="grid gap-1 text-sm">
                  {outcome.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-sm text-muted">Waiting for text.</p>
            )}
          </div>
        </li>
        <li data-stage className="grid gap-2 bg-surface p-5">
          <span className="text-sm font-semibold">
            <span className="mr-2 text-muted tabular-nums">3</span>Draft
          </span>
          <p
            className={cx(
              "text-sm leading-relaxed",
              !(outcome?.eligibility === "eligible" && !isCustom) &&
                "text-muted",
            )}
          >
            {outcome
              ? draftCopy(outcome, isCustom ? null : sample.draft, isCustom)
              : "Only an eligible post gets a draft."}
          </p>
        </li>
        <li data-stage className="grid gap-2 bg-surface p-5">
          <span className="text-sm font-semibold">
            <span className="mr-2 text-muted tabular-nums">4</span>Human review
          </span>
          <p className="text-sm text-muted">
            A person compares any draft with the source, then edits, approves or
            rejects it. Approval records a decision. SIGNAL has no send button.
          </p>
        </li>
      </ol>
    </div>
  );
}
