import type { WorkspaceHref } from "./workspace";

function Bone({ className = "" }: { className?: string }) {
  return <span className={`signal-skeleton ${className}`} />;
}

function Rows({ count }: { count: number }) {
  return (
    <div className="signal-index">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="grid gap-2.5 px-4 py-4 sm:px-5">
          <Bone className="h-4 w-11/12" />
          <Bone className="h-4 w-2/3" />
          <Bone className="h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

const pages: Record<
  WorkspaceHref,
  { title: string; layout: "form" | "split" | "list" | "settings" }
> = {
  "/discovery": { title: "Discovery", layout: "form" },
  "/review": { title: "Review", layout: "split" },
  "/history": { title: "Search History", layout: "list" },
  "/settings": { title: "Settings", layout: "settings" },
};

// Placeholders for each workspace page. They render with every page but stay
// hidden until a sidebar link is pending (html[data-pending-nav], set by
// NavPending), so a slow server render shows the destination's shape at once.
// Pages still render on the server in one response, so redirects and 404s
// keep their HTTP status.
export function NavigationSkeletons() {
  return (
    <>
      {Object.entries(pages).map(([href, { title, layout }]) => (
        <div
          key={href}
          data-nav-skeleton={href}
          aria-hidden="true"
          className="hidden gap-8"
        >
          <div className="grid gap-3 pb-2">
            <p className="text-[2rem] leading-[1.1] font-semibold tracking-[-0.03em] text-muted sm:text-[2.5rem]">
              {title}
            </p>
            <Bone className="h-5 w-full max-w-md" />
          </div>
          {layout === "form" && (
            <div className="grid max-w-2xl gap-4">
              <Bone className="h-11 w-full" />
              <div className="flex gap-3">
                <Bone className="h-11 w-40" />
                <Bone className="h-11 w-32" />
              </div>
            </div>
          )}
          {layout === "split" && (
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
              <div className="grid gap-4">
                <Bone className="h-10 w-72" />
                <Rows count={5} />
              </div>
              <Bone className="hidden h-64 w-full xl:block" />
            </div>
          )}
          {layout === "list" && (
            <div className="grid gap-4">
              <Bone className="h-10 w-64" />
              <Rows count={5} />
            </div>
          )}
          {layout === "settings" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Bone className="h-48 w-full" />
              <Bone className="h-48 w-full" />
            </div>
          )}
        </div>
      ))}
    </>
  );
}
