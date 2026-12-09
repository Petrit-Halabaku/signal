"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { ProviderKey } from "../../domain/discovery";
import { Feedback } from "../_components/feedback";
import { Button } from "../_components/ui/button";
import { SearchIcon } from "../_components/ui/icons";
import { submitDiscovery } from "./actions";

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
          <label className="grid content-start gap-2 text-sm font-medium">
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
                className="signal-input pl-9 font-normal"
                placeholder="term #lifeinsurance"
                aria-describedby={
                  issue?.field === "query" ? "query-error" : "query-help"
                }
                aria-invalid={issue?.field === "query" || undefined}
                maxLength={320}
                required
              />
            </span>
            <span id="query-help" className="font-normal text-muted">
              Enter up to five words or hashtags.
            </span>
          </label>
          <label className="grid content-start gap-2 text-sm font-medium">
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
