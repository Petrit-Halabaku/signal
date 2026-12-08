import Link from "next/link";
import { redirect } from "next/navigation";
import { getOperator } from "../../server/auth/session";
import { Unavailable } from "../_components/feedback";
import { ShieldIcon, SignalMark } from "../_components/ui/icons";
import { SignInForm } from "./form";
import { returnPath } from "./return-path";

const principles = [
  "Public, attributed sources only",
  "Policy checks before any draft",
  "A person reviews every message",
  "Nothing is sent automatically",
];

export default async function SignInPage({
  searchParams,
}: PageProps<"/sign-in">) {
  const next = returnPath((await searchParams).next);
  const session = await getOperator();
  if (session.status === "ready") redirect(next);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside
        aria-label="About SIGNAL"
        className="hidden bg-chrome p-12 text-on-chrome lg:flex lg:flex-col lg:justify-between"
      >
        <div className="flex items-center gap-2.5 text-lg font-semibold tracking-[0.04em]">
          <SignalMark className="size-6" />
          SIGNAL
        </div>
        <div className="grid max-w-md gap-6">
          <p className="text-3xl leading-tight font-semibold tracking-[-0.02em]">
            Listen first. Reply with care.
          </p>
          <ul className="grid gap-3 text-sm text-on-chrome-muted">
            {principles.map((principle) => (
              <li key={principle} className="flex items-center gap-3">
                <ShieldIcon className="size-4 shrink-0 text-chrome-accent" />
                {principle}
              </li>
            ))}
          </ul>
        </div>
        <p className="font-mono text-xs text-on-chrome-muted">
          Synthetic workspace · Local operators only
        </p>
      </aside>
      <main className="signal-enter mx-auto grid min-h-dvh w-full max-w-md content-center gap-8 px-5 py-10">
        <Link
          href="/"
          className="flex w-fit items-center gap-2.5 text-lg font-semibold tracking-[0.04em] lg:hidden"
        >
          <SignalMark className="size-6" />
          SIGNAL
        </Link>
        <div className="grid gap-2">
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">Sign in</h1>
          <p className="text-sm text-muted">
            Use your local operator account to open the synthetic workspace.
          </p>
        </div>
        {session.status === "unavailable" ? (
          <Unavailable />
        ) : (
          <SignInForm next={next} />
        )}
      </main>
    </div>
  );
}
