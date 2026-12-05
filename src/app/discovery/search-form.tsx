"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Feedback } from "../_components/feedback";
import { submitDiscovery } from "./actions";

export function SearchForm({
  operationKey,
  retry,
}: {
  operationKey: string;
  retry?: { runId: string; query: string };
}) {
  const [issue, action, pending] = useActionState(submitDiscovery, null);
  const [query, setQuery] = useState("");
  const queryField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (issue?.field === "query") queryField.current?.focus();
  }, [issue]);

  return (
    <form
      action={action}
      className="grid gap-4 rounded-lg border border-border bg-surface p-5"
    >
      <input type="hidden" name="operationKey" value={operationKey} />
      {retry ? (
        <>
          <input type="hidden" name="retryOf" value={retry.runId} />
          <input type="hidden" name="query" value={retry.query} />
          <input type="hidden" name="provider" value="synthetic" />
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <label className="grid content-start gap-2 text-sm font-medium">
            Keywords or hashtags
            <input
              ref={queryField}
              name="query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="signal-input"
              placeholder="term #lifeinsurance"
              aria-describedby={
                issue?.field === "query" ? "query-error" : "query-help"
              }
              aria-invalid={issue?.field === "query" || undefined}
              maxLength={320}
              required
            />
            <span id="query-help" className="font-normal text-muted">
              Enter up to five words or hashtags.
            </span>
          </label>
          <label className="grid content-start gap-2 text-sm font-medium">
            Source
            <select name="provider" className="signal-input">
              <option value="synthetic">Synthetic Data</option>
            </select>
          </label>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="signal-button" disabled={pending}>
          {pending ? "Searching…" : retry ? "Retry search" : "Run search"}
        </button>
        <span role="status" className="text-sm text-muted">
          {pending ? "Search running" : ""}
        </span>
      </div>
      {issue && <Feedback issue={issue} id="query-error" />}
    </form>
  );
}
