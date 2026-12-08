import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { requireOperator } from "../../server/auth/session";
import { Unavailable } from "../_components/feedback";
import { PageHeader } from "../_components/ui/page-header";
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
      <PageHeader
        eyebrow="Find conversations"
        title="Discovery"
        description="Search for public conversations by keyword or hashtag. Each result keeps its source, and nothing is contacted from here."
      />
      {session.status === "ready" ? (
        <SearchForm operationKey={randomUUID()} />
      ) : (
        <Unavailable />
      )}
    </Workspace>
  );
}
