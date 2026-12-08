"use client";

import { useEffect, useRef } from "react";

export function SourceHeading({ conversationId }: { conversationId: string }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (window.location.hash === "#source-heading") heading.current?.focus();
  }, [conversationId]);

  return (
    <h2
      id="source-heading"
      ref={heading}
      tabIndex={-1}
      className="text-base font-semibold tracking-[-0.01em]"
    >
      Conversation source
    </h2>
  );
}
