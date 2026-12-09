"use client";

import { useState } from "react";
import { Button } from "../_components/ui/button";

// SIGNAL never posts (R-11). For an approved reply to a live post, the
// operator copies the approved wording and posts it themselves on the
// original platform.
export function CopyReply({
  text,
  url,
  label,
}: {
  text: string;
  url: string;
  label: string;
}) {
  const [status, setStatus] = useState("");
  return (
    <div className="grid gap-2 border-t border-border pt-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setStatus("Reply copied. Paste it on the original post.");
            } catch {
              setStatus("Copy failed. Select the saved wording and copy it.");
            }
          }}
        >
          Copy reply
        </Button>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="signal-button-secondary"
        >
          Open on {label}
        </a>
      </div>
      <p role="status" className="text-sm text-muted">
        {status ||
          "SIGNAL does not post. A person replies on the original post."}
      </p>
    </div>
  );
}
