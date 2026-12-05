import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { requireOperator } from "../../server/auth/session";
import { Unavailable } from "../_components/feedback";
import { Workspace } from "../_components/workspace";
import { SearchForm } from "./search-form";

export const metadata: Metadata = {
  title: "Discovery | SIGNAL",
  robots: { index: false, follow: false },
};

export default async function DiscoveryPage() {
  const session = await requireOperator("/discovery");

  return (
    <Workspace current="/discovery">
      <h1 className="text-3xl font-bold tracking-tight">Discovery</h1>
      {session.status === "ready" ? (
        <SearchForm operationKey={randomUUID()} />
      ) : (
        <Unavailable />
      )}
    </Workspace>
  );
}
