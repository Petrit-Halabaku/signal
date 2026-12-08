import { describe, expect, test } from "vitest";
import {
  displayName,
  parseRegistration,
  registrationLimits,
} from "../../src/domain/registration";

const valid = {
  name: "  Ada Operator ",
  email: " Ada@Example.COM ",
  password: "correct horse battery",
};

describe("parseRegistration", () => {
  test("normalizes a valid registration", () => {
    expect(parseRegistration(valid)).toEqual({
      success: true,
      data: {
        name: "Ada Operator",
        email: "ada@example.com",
        password: "correct horse battery",
      },
    });
  });

  test.each([
    ["an empty name", { name: "   " }, "name"],
    ["a name over the limit", { name: "n".repeat(81) }, "name"],
    ["a control character in the name", { name: "Ada\u0007" }, "name"],
    ["a missing name", { name: null }, "name"],
    ["an invalid email", { email: "not-an-email" }, "email"],
    ["a missing email", { email: null }, "email"],
    ["a short password", { password: "elevenchars" }, "password"],
    ["a password over 72 bytes", { password: "é".repeat(37) }, "password"],
  ] as const)("rejects %s", (_label, change, field) => {
    expect(parseRegistration({ ...valid, ...change })).toEqual({
      success: false,
      field,
    });
  });

  test("accepts a password at both limits", () => {
    for (const password of [
      "p".repeat(registrationLimits.passwordMin),
      "p".repeat(registrationLimits.passwordMaxBytes),
    ])
      expect(parseRegistration({ ...valid, password }).success).toBe(true);
  });

  test("reports the first invalid field in form order", () => {
    expect(
      parseRegistration({ name: "", email: "bad", password: "short" }),
    ).toEqual({ success: false, field: "name" });
    expect(
      parseRegistration({ ...valid, email: "bad", password: "short" }),
    ).toEqual({ success: false, field: "email" });
  });
});

describe("displayName", () => {
  test.each([
    [{ display_name: " Ada " }, "Ada"],
    [{ display_name: "" }, null],
    [{ display_name: 42 }, null],
    [{ display_name: "n".repeat(81) }, null],
    [{}, null],
    [null, null],
    [undefined, null],
  ])("reads %j as %j", (metadata, expected) => {
    expect(displayName(metadata)).toBe(expected);
  });
});
