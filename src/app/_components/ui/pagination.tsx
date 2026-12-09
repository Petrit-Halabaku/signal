import Link from "next/link";
import { cx } from "./tone";

// Numbered page links with Previous and Next. Long ranges keep the first,
// last and two pages around the current one, with gaps shown as "…".
export function Pagination({
  page,
  pageCount,
  href,
  label = "Results pages",
}: {
  page: number;
  pageCount: number;
  href: (page: number) => string;
  label?: string;
}) {
  if (pageCount <= 1) return null;
  const numbers = Array.from({ length: pageCount }, (_, index) => index + 1)
    .filter(
      (number) =>
        number === 1 || number === pageCount || Math.abs(number - page) <= 2,
    )
    .flatMap((number, index, list) =>
      index > 0 && number - list[index - 1] > 1
        ? (["gap", number] as const)
        : ([number] as const),
    );
  const step = "signal-button-secondary min-w-10 justify-center px-3 text-sm";

  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {page > 1 ? (
        <Link href={href(page - 1)} className={step} rel="prev">
          Previous
        </Link>
      ) : (
        <span aria-disabled="true" className={cx(step, "opacity-50")}>
          Previous
        </span>
      )}
      {numbers.map((number, index) =>
        number === "gap" ? (
          <span
            key={`gap-${index}`}
            aria-hidden="true"
            className="px-1 text-muted"
          >
            …
          </span>
        ) : number === page ? (
          <span
            key={number}
            aria-current="page"
            className="signal-button min-w-10 px-3 text-sm"
          >
            <span className="sr-only">Page </span>
            {number}
          </span>
        ) : (
          <Link key={number} href={href(number)} className={step}>
            <span className="sr-only">Page </span>
            {number}
          </Link>
        ),
      )}
      {page < pageCount ? (
        <Link href={href(page + 1)} className={step} rel="next">
          Next
        </Link>
      ) : (
        <span aria-disabled="true" className={cx(step, "opacity-50")}>
          Next
        </span>
      )}
    </nav>
  );
}
