import { z } from "zod";

const word =
  /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/u;
const wordToken = new RegExp(`^(?:${word.source})$`, "u");
const tagToken = /^[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*$/u;
const phoneLike =
  /(?<![\p{L}\p{M}\p{N}_#])(?:\p{Nd}[ +()-]?){6,}\p{Nd}(?![\p{L}\p{M}\p{N}_])/u;
export const controls = /[\p{Cc}\p{Cf}]/u;

export function foldText(value: string) {
  return value.replaceAll("’", "'").toLowerCase().normalize("NFC");
}

export function keywords(value: string) {
  return foldText(value).match(new RegExp(word.source, "gu")) ?? [];
}

export function normalizeTag(value: string) {
  const tag = foldText(value.trim().replace(/^#/, ""));
  return tagToken.test(tag) &&
    /[\p{L}\p{N}]/u.test(tag) &&
    [...tag].length <= 64
    ? tag
    : null;
}

export const searchQuery = z
  .string()
  .max(1024)
  .transform((value, context) => {
    const text = foldText(value.trim().replace(/\p{White_Space}+/gu, " "));
    const tokens = text.split(" ");
    const terms = new Set<string>();
    const tags = new Set<string>();

    if (
      controls.test(value) ||
      [...text].length < 2 ||
      [...text].length > 160 ||
      tokens.length > 5 ||
      phoneLike.test(text)
    ) {
      context.addIssue({
        code: "custom",
        message:
          "Enter 2–160 characters and up to five keywords or hashtags. Leave out contact details.",
      });
      return z.NEVER;
    }

    for (const token of tokens) {
      const tag = token.startsWith("#") ? normalizeTag(token) : null;
      if (tag) tags.add(tag);
      else if (wordToken.test(token)) terms.add(token);
      else {
        context.addIssue({
          code: "custom",
          message:
            "Use words or hashtags such as #lifeinsurance. Leave out URLs, contacts, and search operators.",
        });
        return z.NEVER;
      }
    }

    return { text, terms: [...terms], tags: [...tags] };
  });

export const uuid = z.uuid().transform((value) => value.toLowerCase());

export const discoveryInput = z.strictObject({
  provider: z.enum(["synthetic", "bluesky", "x"]),
  query: searchQuery,
  operationKey: uuid,
  retryOf: uuid.optional(),
});

export type Query = z.output<typeof searchQuery>;
export type DiscoveryInput = z.output<typeof discoveryInput>;
