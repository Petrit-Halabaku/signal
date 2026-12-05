import Link from "next/link";
import { redirect } from "next/navigation";
import { getOperator } from "../../server/auth/session";
import { Unavailable } from "../_components/feedback";
import { SignInForm } from "./form";
import { returnPath } from "./return-path";

export default async function SignInPage({
  searchParams,
}: PageProps<"/sign-in">) {
  const next = returnPath((await searchParams).next);
  const session = await getOperator();
  if (session.status === "ready") redirect(next);

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-5 px-5 py-10">
      <Link href="/" className="w-fit text-xl font-bold text-brand-text">
        SIGNAL
      </Link>
      <section className="space-y-5 rounded-lg border border-border bg-surface p-5 sm:p-7">
        <h1 className="text-2xl font-bold">Sign in</h1>
        <p className="text-sm text-muted">
          Use your local operator account to open the synthetic workspace.
        </p>
        {session.status === "unavailable" ? (
          <Unavailable />
        ) : (
          <SignInForm next={next} />
        )}
      </section>
    </main>
  );
}
