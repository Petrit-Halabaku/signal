import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-2xl content-center gap-4 px-6 py-12 sm:px-10">
      <h1 className="text-5xl font-bold tracking-tight text-brand-text sm:text-6xl">
        SIGNAL
      </h1>
      <p className="max-w-prose text-base text-muted sm:text-lg">
        Engineering foundation for the Social Listening Outreach Agent.
      </p>
      <Link href="/discovery" className="signal-link justify-self-start">
        Open Discovery
      </Link>
    </main>
  );
}
