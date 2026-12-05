import { z } from "zod";

export const pageInput = {
  cursor: z
    .string()
    .max(512)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .optional(),
  limit: z
    .string()
    .regex(/^(?:[1-9]|[1-4][0-9]|50)$/)
    .default("20")
    .transform(Number),
};

export function encodeCursor(value: object) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export function decodeCursor<T>(
  value: string | undefined,
  schema: z.ZodType<T>,
) {
  if (!value) return undefined;
  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    const parsed = schema.safeParse(decoded);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
