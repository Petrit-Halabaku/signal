import { readFileSync } from "node:fs";
import { parse } from "postcss";
import { describe, expect, test } from "vitest";

const stylesheet = parse(
  readFileSync(new URL("../../src/styles/tokens.css", import.meta.url), "utf8"),
);
const contrasts = [
  ["foreground", "canvas", 4.5],
  ["foreground", "surface", 4.5],
  ["muted", "canvas", 4.5],
  ["muted", "surface", 4.5],
  ["brand-text", "canvas", 4.5],
  ["brand-text", "surface", 4.5],
  ["on-action", "action", 4.5],
  ["on-action", "action-hover", 4.5],
  ["focus", "canvas", 3],
  ["focus", "surface", 3],
  ["foreground", "surface-sunken", 4.5],
  ["muted", "surface-sunken", 4.5],
  ["control-border", "surface", 3],
  ["control-border", "canvas", 3],
  ["on-chrome", "chrome", 4.5],
  ["on-chrome", "chrome-raised", 4.5],
  ["on-chrome-muted", "chrome", 4.5],
  ["on-chrome-muted", "chrome-raised", 4.5],
  ["chrome-accent", "chrome", 3],
  ["positive", "positive-tint", 4.5],
  ["positive", "surface", 4.5],
  ["caution", "caution-tint", 4.5],
  ["caution", "surface", 4.5],
  ["critical", "critical-tint", 4.5],
  ["critical", "surface", 4.5],
  ["neutral", "neutral-tint", 4.5],
  ["neutral", "surface", 4.5],
] as const;

// Light is the base :root. Dark is the base plus the system dark block,
// which the visitor's explicit dark choice must repeat exactly.
function declarations(selector: string, media?: string) {
  const values = new Map<string, string>();
  stylesheet.walkRules(selector, (rule) => {
    const parent = rule.parent?.type === "atrule" ? rule.parent : null;
    if ((parent?.params ?? undefined) !== media) return;
    rule.walkDecls((declaration) => {
      values.set(declaration.prop, declaration.value);
    });
  });
  return values;
}

function themeTokens(scheme: "light" | "dark") {
  const tokens = declarations(":root");
  if (scheme === "dark")
    for (const [name, value] of declarations(
      ':root:not([data-theme="light"])',
      "(prefers-color-scheme: dark)",
    ))
      tokens.set(name, value);
  return tokens;
}

test("an explicit dark choice matches the system dark theme", () => {
  const system = declarations(
    ':root:not([data-theme="light"])',
    "(prefers-color-scheme: dark)",
  );
  expect(system.size).toBeGreaterThan(10);
  expect(declarations(':root[data-theme="dark"]')).toEqual(system);
});

function tokenColor(tokens: Map<string, string>, name: string): string {
  const value = tokens.get(name);
  const referencedToken = value?.match(/^var\((--[\w-]+)\)$/)?.[1];

  if (referencedToken) return tokenColor(tokens, referencedToken);
  if (value && /^#[0-9a-f]{6}$/i.test(value)) return value;

  throw new Error(`Expected ${name} to resolve to a six-digit hex color`);
}

function relativeLuminance(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

describe.each(["light", "dark"] as const)("%s theme", (scheme) => {
  const tokens = themeTokens(scheme);

  test.each(contrasts)(
    "%s on %s has a contrast ratio of at least %s:1",
    (foreground, background, minimum) => {
      const first = relativeLuminance(
        tokenColor(tokens, `--signal-${foreground}`),
      );
      const second = relativeLuminance(
        tokenColor(tokens, `--signal-${background}`),
      );
      const ratio =
        (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);

      expect(ratio).toBeGreaterThanOrEqual(minimum);
    },
  );
});
