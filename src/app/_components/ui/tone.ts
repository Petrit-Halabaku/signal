// Status tones shared by badges, notices and status dots. Each maps to a
// contrast-tested token pair in styles/tokens.css.
export type Tone = "positive" | "caution" | "critical" | "neutral";

export const toneText: Record<Tone, string> = {
  positive: "text-positive",
  caution: "text-caution",
  critical: "text-critical",
  neutral: "text-neutral",
};

export const toneSurface: Record<Tone, string> = {
  positive: "bg-positive-tint text-positive",
  caution: "bg-caution-tint text-caution",
  critical: "bg-critical-tint text-critical",
  neutral: "bg-neutral-tint text-neutral",
};

export const toneDot: Record<Tone, string> = {
  positive: "bg-positive",
  caution: "bg-caution",
  critical: "bg-critical",
  neutral: "bg-neutral",
};

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
