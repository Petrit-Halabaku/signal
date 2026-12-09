import type { Metadata } from "next";
import Link from "next/link";
import { ShieldIcon, SignalMark } from "../_components/ui/icons";

export const metadata: Metadata = { title: "Privacy and terms | SIGNAL" };

// Read when the page renders, so the owner can publish a monitored address
// (required by Bluesky's Developer Guidelines) without a code change.
function contactAddress() {
  const value = process.env.SIGNAL_CONTACT_EMAIL?.trim() ?? "";
  return /^[^\s@<>]+@[^\s@<>]+\.[A-Za-z]{2,}$/.test(value) ? value : null;
}

const sections = [
  {
    title: "What SIGNAL does",
    body: [
      "SIGNAL helps a person find public posts in which someone shares their own life event, such as a new baby, a first home, a new business or a wedding, or asks about life insurance. It checks whether a reply would be appropriate and prepares a draft reply. It never drafts to someone who is grieving, ill, in financial hardship or under 18.",
      "A person reviews every draft. SIGNAL never posts, likes, follows or sends messages. If a reply is approved, a person posts it by hand from their own account and identifies it as coming from a commercial account.",
    ],
  },
  {
    title: "Where the posts come from",
    body: [
      "Synthetic Data is a set of invented, labelled posts used for demonstrations and tests.",
      "Bluesky posts are read through Bluesky's official public search, without an account. SIGNAL only reads; it makes no write calls to Bluesky.",
    ],
  },
  {
    title: "What is kept, and for how long",
    body: [
      "For a Bluesky post, SIGNAL keeps only the post's ID, its link, the text, the time, the language and its hashtags. It does not keep the author's name, handle, picture, followers or location, and it builds no profile of anyone.",
      "Bluesky posts, and every assessment, draft and decision about them, are deleted 24 hours after they were found.",
      "Data is stored in a Supabase project in the EU (Ireland). Eligibility is checked by fixed rules, and drafts are written by a language model running on the operator's own computer. Post text is never sent to an external AI service or used to train a model.",
    ],
  },
  {
    title: "Voice dictation",
    body: [
      "The microphone in the search field turns speech into search words inside your browser. Audio is never uploaded or stored, and only the resulting words are searched, as if you had typed them.",
      "Where the browser offers on-device recognition (current Chrome, Edge and Firefox on desktop), SIGNAL requires it and never switches to the browser's cloud service. Elsewhere it runs the open-source Moonshine model in your browser; the first use downloads the model from Hugging Face and its runtime from jsDelivr, and no audio goes with those downloads. Where neither is possible, there is no microphone button.",
    ],
  },
  {
    title: "Posts SIGNAL leaves alone",
    body: [
      "Posts that mention grief, illness, money trouble or a minor, posts that try to give instructions to the system, and posts that contain links, handles, emails or phone numbers are never drafted for.",
    ],
  },
  {
    title: "Platform terms",
    body: [
      "SIGNAL is meant to follow Bluesky's Terms of Service, Community Guidelines, Privacy Policy and Developer Guidelines: no spam, no automated or bulk replies, no undisclosed commercial content, and no attempt to get around rate limits.",
    ],
  },
] as const;

const bluesky = [
  ["Terms of Service", "https://bsky.social/about/support/tos"],
  [
    "Community Guidelines",
    "https://bsky.social/about/support/community-guidelines",
  ],
  ["Privacy Policy", "https://bsky.social/about/support/privacy-policy"],
  [
    "Developer Guidelines",
    "https://docs.bsky.app/docs/support/developer-guidelines",
  ],
] as const;

export default function PrivacyPage() {
  const contact = contactAddress();
  return (
    <main className="signal-enter mx-auto grid w-full max-w-3xl gap-10 px-6 py-16 sm:px-10">
      <header className="grid gap-4">
        <Link
          href="/"
          className="flex w-fit items-center gap-2.5 font-semibold tracking-[0.04em]"
        >
          <SignalMark className="size-5" />
          SIGNAL
        </Link>
        <h1 className="text-4xl font-semibold tracking-[-0.02em]">
          Privacy and terms
        </h1>
        <p className="text-muted">
          How SIGNAL handles public posts. Updated December 9, 2026.
        </p>
      </header>

      {sections.map(({ title, body }) => (
        <section key={title} className="grid gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          {body.map((paragraph) => (
            <p key={paragraph} className="leading-relaxed text-muted">
              {paragraph}
            </p>
          ))}
        </section>
      ))}

      <section className="grid gap-3" aria-labelledby="bluesky-terms">
        <h2 id="bluesky-terms" className="text-lg font-semibold">
          Bluesky&rsquo;s own terms
        </h2>
        <ul className="grid gap-2">
          {bluesky.map(([label, href]) => (
            <li key={href}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="signal-link"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section
        className="grid gap-3 rounded-signal border border-border bg-surface-sunken p-5"
        aria-labelledby="removal"
      >
        <h2
          id="removal"
          className="flex items-center gap-2 text-lg font-semibold"
        >
          <ShieldIcon className="size-4 text-positive" />
          Removing your post or asking a question
        </h2>
        <p className="leading-relaxed text-muted">
          Every Bluesky post SIGNAL found is deleted within 24 hours. To ask for
          your post to be removed sooner, or to report a problem,{" "}
          {contact ? (
            <>
              email{" "}
              <a href={`mailto:${contact}`} className="signal-link">
                {contact}
              </a>{" "}
              with the link to the post.
            </>
          ) : (
            "contact the operator of this workspace. A public contact address has not been published yet."
          )}
        </p>
      </section>
    </main>
  );
}
