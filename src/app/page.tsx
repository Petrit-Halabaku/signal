import Link from "next/link";
import { HomeMotion } from "./_home/home-motion";
import { outcomeLabels, outcomeTones } from "./_home/outcome";
import { Playground } from "./_home/playground";
import { loadSamples } from "./_home/samples";
import { Badge } from "./_components/ui/badge";
import { ArrowRightIcon, ShieldIcon, SignalMark } from "./_components/ui/icons";
import { ThemeSwitcher } from "./_components/ui/theme-switcher";

const steps = [
  {
    title: "Discover",
    text: "Search public posts by keyword or hashtag. Every result keeps its source, so you always know where a conversation came from.",
    fact: "Synthetic Data, plus read-only Bluesky search when it is switched on.",
  },
  {
    title: "Assess",
    text: "Written rules decide whether a post shares the author's own life event, such as a new baby, a first home or a new business, or asks about life insurance directly. Each post is eligible, view-only or excluded, with the words the decision rests on.",
    fact: "Grief, illness, money trouble, minors and embedded instructions are excluded first.",
  },
  {
    title: "Draft",
    text: "Only an eligible post gets a draft. A life event gets a warm opener that does not mention insurance, and a question gets a short, general answer.",
    fact: "Wording with assurances, prices, individual advice or contact invitations is rejected automatically.",
  },
  {
    title: "Review",
    text: "A person reads every draft against its source and approves, edits or rejects it.",
    fact: "There is no send button. Any reply is posted by a person, by hand.",
  },
] as const;

const refusals = [
  "Send, post or message anyone",
  "Draft for someone who is grieving, ill, in money trouble or under 18",
  "Draft for a post that names a person, a link or a phone number",
  "Keep a live post for more than 24 hours",
  "Show real people in demonstrations: every example is labelled synthetic",
] as const;

export default async function HomePage() {
  const samples = await loadSamples();
  const feed = samples.slice(0, 5);

  return (
    <>
      <HomeMotion />
      <a
        href="#main-content"
        className="sr-only z-20 focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:rounded-signal-sm focus:bg-surface focus:px-4 focus:py-3 focus:font-medium"
      >
        Skip to content
      </a>
      {/* Sticky glass bar: translucent canvas with a backdrop blur, and a solid
          canvas where backdrop-filter is unsupported so text stays legible. */}
      <div className="sticky top-0 z-30 border-b border-border/70 bg-canvas/75 backdrop-blur-xl backdrop-saturate-150 supports-[not(backdrop-filter:blur(1px))]:bg-canvas">
        <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-signal-sm text-lg font-semibold tracking-[0.04em]"
          >
            <SignalMark className="size-6" />
            SIGNAL
          </Link>
          <nav aria-label="Home" className="flex items-center gap-1 text-sm">
            <a
              href="#try"
              className="hidden min-h-10 items-center rounded-signal-sm px-3 font-medium text-muted transition-colors hover:text-foreground sm:inline-flex"
            >
              Try the rules
            </a>
            <a
              href="#how"
              className="hidden min-h-10 items-center rounded-signal-sm px-3 font-medium text-muted transition-colors hover:text-foreground sm:inline-flex"
            >
              How it works
            </a>
            <Link
              href="/sign-in"
              className="inline-flex min-h-10 items-center rounded-signal-sm px-3 font-medium"
            >
              Sign in
            </Link>
            <ThemeSwitcher />
          </nav>
        </header>
      </div>

      <main id="main-content" tabIndex={-1} className="outline-none">
        <section
          aria-labelledby="home-heading"
          className="relative mx-auto grid w-full max-w-6xl items-center gap-12 overflow-x-clip px-5 pt-10 pb-20 sm:px-8 lg:min-h-[min(calc(100dvh-5rem),50rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:gap-16 lg:pt-4"
        >
          <div className="grid content-center gap-7">
            <p className="signal-eyebrow">
              Social listening for life-insurance outreach
            </p>
            <h1
              id="home-heading"
              className="text-[clamp(4.5rem,15vw,9.5rem)] leading-[0.85] font-semibold tracking-[-0.055em] text-brand-text"
            >
              SIGNAL
            </h1>
            <p className="max-w-[30ch] text-xl leading-snug text-pretty sm:text-2xl">
              Finds people sharing life events that suggest they might need life
              insurance, checks each post against clear rules, and prepares a
              conversation opener that a person must approve.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/discovery" className="signal-button">
                Open Discovery
                <ArrowRightIcon className="size-4" />
              </Link>
              <a href="#try" className="signal-button-secondary">
                Try the rules
              </a>
            </div>
            <p className="flex items-start gap-2 text-sm text-muted">
              <ShieldIcon className="mt-px size-4 shrink-0 text-positive" />
              Nothing is sent automatically. SIGNAL has no send action.
            </p>
          </div>

          <figure data-feed className="relative grid gap-3">
            <svg
              viewBox="0 0 200 200"
              aria-hidden="true"
              focusable="false"
              className="pointer-events-none absolute -top-24 -left-24 size-72 text-action"
            >
              {[0, 1, 2].map((ring) => (
                <circle
                  key={ring}
                  data-ring
                  cx="100"
                  cy="100"
                  r="96"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                  opacity="0"
                />
              ))}
            </svg>
            <figcaption className="relative flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold">Incoming conversations</span>
              <span className="text-muted">Synthetic examples</span>
            </figcaption>
            <div className="relative overflow-hidden rounded-signal border border-border bg-surface">
              <span
                data-feed-scan
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 border-l-[3px] border-action bg-surface-sunken opacity-0"
              />
              <ol className="divide-y divide-border">
                {feed.map(({ id, text, outcome }) => (
                  <li
                    key={id}
                    data-feed-row
                    className="relative grid gap-2 px-4 py-3.5 sm:px-5"
                  >
                    <p className="line-clamp-2 text-[0.9375rem]">{text}</p>
                    <p
                      data-feed-verdict
                      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted"
                    >
                      <Badge tone={outcomeTones[outcome.eligibility]}>
                        {outcomeLabels[outcome.eligibility]}
                      </Badge>
                      {outcome.reasons[0]}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </figure>
        </section>

        <section
          id="try"
          aria-labelledby="try-heading"
          className="scroll-mt-20 border-t border-border bg-surface"
        >
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:py-28">
            <div data-reveal className="grid max-w-2xl gap-3">
              <h2
                id="try-heading"
                className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl"
              >
                Try the rules
              </h2>
              <p className="text-lg text-muted">
                SIGNAL decides what it may draft before any model writes a word.
                Pick a post, or write one, and follow it through.
              </p>
            </div>
            <div data-reveal>
              <Playground samples={samples} />
            </div>
          </div>
        </section>

        <section
          id="how"
          aria-labelledby="how-heading"
          className="mx-auto grid w-full max-w-6xl scroll-mt-20 gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:py-28"
        >
          <div className="grid content-start gap-3 lg:sticky lg:top-24 lg:self-start">
            <h2
              id="how-heading"
              data-reveal
              className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl"
            >
              From a public post to a reviewed reply
            </h2>
            <p data-reveal className="text-lg text-muted">
              Four steps, each one a check on the last. The person at the end
              always has the final word.
            </p>
          </div>
          <div data-rail className="relative pl-10">
            <span
              aria-hidden="true"
              className="absolute top-2 bottom-2 left-[0.6875rem] w-px bg-border"
            />
            <span
              data-rail-fill
              aria-hidden="true"
              className="absolute top-2 bottom-2 left-[0.6875rem] w-px origin-top bg-action"
            />
            <ol className="grid gap-12">
              {steps.map(({ title, text, fact }, index) => (
                <li key={title} data-step className="relative grid gap-2">
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 -left-10 grid size-6 place-items-center rounded-full border border-action bg-canvas text-xs font-semibold text-brand-text tabular-nums"
                  >
                    {index + 1}
                  </span>
                  <h3 className="text-xl font-semibold tracking-[-0.02em]">
                    {title}
                  </h3>
                  <p className="text-muted">{text}</p>
                  <p className="text-sm">{fact}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          aria-labelledby="limits-heading"
          className="border-t border-border bg-chrome text-on-chrome [&_:focus-visible]:outline-chrome-accent"
        >
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:py-28">
            <h2
              id="limits-heading"
              data-reveal
              className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl"
            >
              What SIGNAL will not do
            </h2>
            <ul className="grid divide-y divide-white/10 border-y border-white/10">
              {refusals.map((refusal) => (
                <li
                  key={refusal}
                  data-reveal
                  className="flex items-start gap-3 py-4 text-lg"
                >
                  <ShieldIcon className="mt-1 size-5 shrink-0 text-chrome-accent" />
                  {refusal}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          aria-labelledby="start-heading"
          className="mx-auto grid w-full max-w-6xl justify-items-start gap-6 px-5 py-20 sm:px-8 lg:py-28"
        >
          <h2
            id="start-heading"
            data-reveal
            className="max-w-[20ch] text-3xl font-semibold tracking-[-0.03em] sm:text-4xl"
          >
            Listen first. Reply with care.
          </h2>
          <div data-reveal className="flex flex-wrap items-center gap-3">
            <Link href="/discovery" className="signal-button">
              Open Discovery
              <ArrowRightIcon className="size-4" />
            </Link>
            <Link href="/sign-up" className="signal-button-secondary">
              Create an operator account
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:px-8">
          <span className="flex items-center gap-2">
            <SignalMark className="size-5 text-foreground" />
            Amanet technical assessment · synthetic demonstration
          </span>
          <Link href="/privacy" className="signal-link">
            Privacy and terms
          </Link>
        </div>
      </footer>
    </>
  );
}
