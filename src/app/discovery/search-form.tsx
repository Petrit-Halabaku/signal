"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { ProviderKey } from "../../domain/discovery";
import { Feedback } from "../_components/feedback";
import { Button } from "../_components/ui/button";
import {
  MicIcon,
  SearchIcon,
  Spinner,
  StopIcon,
} from "../_components/ui/icons";
import { submitDiscovery } from "./actions";
import { mergeQuery } from "./dictation";
import { useDictation } from "./use-dictation";

export function SearchForm({
  operationKey,
  retry,
  sources = [{ key: "synthetic", label: "Synthetic Data" }],
}: {
  operationKey: string;
  retry?: { runId: string; query: string; provider: ProviderKey };
  sources?: { key: ProviderKey; label: string }[];
}) {
  const [issue, action, pending] = useActionState(submitDiscovery, null);
  const [query, setQuery] = useState("");
  const queryField = useRef<HTMLInputElement>(null);
  const typedBeforeDictation = useRef("");
  const dictation = useDictation((spoken, final) => {
    setQuery(mergeQuery(typedBeforeDictation.current, spoken));
    if (final) queryField.current?.focus();
  });
  const { phase, message } = dictation.state;
  const active = phase === "listening";
  const busy = phase === "preparing" || phase === "transcribing";
  const toggleDictation = () => {
    if (!active && !busy) typedBeforeDictation.current = query;
    void dictation.toggle();
  };

  useEffect(() => {
    if (issue?.field === "query") queryField.current?.focus();
  }, [issue]);

  return (
    <form action={action} className="signal-card grid gap-5 p-5 sm:p-6">
      <input type="hidden" name="operationKey" value={operationKey} />
      {retry ? (
        <>
          <input type="hidden" name="retryOf" value={retry.runId} />
          <input type="hidden" name="query" value={retry.query} />
          <input type="hidden" name="provider" value={retry.provider} />
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_13rem]">
          <label className="signal-field">
            Keywords or hashtags
            <span className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
              <input
                ref={queryField}
                name="query"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                className={`signal-input pl-9 font-normal${dictation.engine ? " pr-11" : ""}`}
                placeholder="term #lifeinsurance"
                aria-describedby={
                  issue?.field === "query" ? "query-error" : "query-help"
                }
                aria-invalid={issue?.field === "query" || undefined}
                maxLength={320}
                required
              />
              {dictation.engine && (
                <button
                  type="button"
                  onClick={toggleDictation}
                  disabled={busy}
                  aria-pressed={active}
                  aria-label={active ? "Stop dictation" : "Dictate search"}
                  title={
                    dictation.engine === "on-device"
                      ? "Dictate: recognized on this device"
                      : "Dictate: recognized in your browser"
                  }
                  data-engine={dictation.engine}
                  className="signal-input-adornment signal-dictate"
                >
                  {busy ? (
                    <Spinner />
                  ) : active ? (
                    <StopIcon className="size-4 text-critical" />
                  ) : (
                    <MicIcon className="size-4" />
                  )}
                </button>
              )}
            </span>
            <span id="query-help" className="signal-hint">
              Enter up to five words or hashtags
              {dictation.engine
                ? ", or press the microphone to say them."
                : "."}
            </span>
            <span
              aria-live="polite"
              data-testid="dictation-status"
              className={`text-sm ${phase === "error" ? "text-critical" : "text-muted"}`}
            >
              {message}
            </span>
          </label>
          <label className="signal-field">
            Source
            <select name="provider" className="signal-input font-normal">
              {sources.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pending} pending={pending}>
          {pending ? "Searching…" : retry ? "Retry search" : "Run search"}
        </Button>
        <span role="status" className="text-sm text-muted">
          {pending ? "Search running" : ""}
        </span>
      </div>
      {issue && <Feedback issue={issue} id="query-error" />}
    </form>
  );
}
