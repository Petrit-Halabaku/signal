import Link from "next/link";
import { ArrowRightIcon, ShieldIcon, SignalMark } from "./_components/ui/icons";

const steps = [
  {
    label: "Discover",
    text: "Search public conversations by keyword or hashtag and keep each source attributed.",
  },
  {
    label: "Assess",
    text: "Policy rules mark each conversation eligible, view-only or excluded, with the evidence quoted.",
  },
  {
    label: "Review",
    text: "Eligible conversations get a draft reply. A person edits, approves or rejects every one.",
  },
] as const;

export default function HomePage() {
  return (
    <main className="signal-enter mx-auto grid min-h-dvh w-full max-w-5xl content-center gap-14 px-6 py-16 sm:px-10">
      <section aria-labelledby="home-heading" className="grid gap-6">
        <div className="flex items-center gap-2.5">
          <SignalMark className="size-6" />
          <span className="signal-eyebrow">Social listening for outreach</span>
        </div>
        <h1
          id="home-heading"
          className="text-6xl font-semibold tracking-[-0.03em] text-brand-text sm:text-7xl"
        >
          SIGNAL
        </h1>
        <p className="max-w-[46ch] text-lg text-muted sm:text-xl">
          Find people asking about life insurance, understand their question in
          context, and prepare a respectful reply for a person to review.
        </p>
        <Link href="/discovery" className="signal-button w-fit">
          Open Discovery
          <ArrowRightIcon className="size-4" />
        </Link>
      </section>

      <section aria-label="How SIGNAL works">
        <ol className="grid gap-px overflow-hidden rounded-signal border border-border bg-border sm:grid-cols-3">
          {steps.map(({ label, text }, index) => (
            <li key={label} className="grid content-start gap-2 bg-surface p-5">
              <span className="font-mono text-xs text-muted">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="font-semibold">{label}</span>
              <span className="text-sm text-muted">{text}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 flex items-start gap-2 text-sm text-muted">
          <ShieldIcon className="mt-px size-4 shrink-0 text-positive" />
          Nothing is sent automatically. SIGNAL has no send action.
        </p>
        <Link href="/privacy" className="signal-link mt-2 inline-block text-sm">
          Privacy and terms
        </Link>
      </section>
    </main>
  );
}
