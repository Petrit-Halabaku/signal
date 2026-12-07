import { queryLocalStack } from "../../scripts/local-stack.mjs";
import { expect, test } from "@playwright/test";
import { operators, signIn, temporaryOperator } from "./local-fixtures";

// This server runs the same production build with SIGNAL_DRAFT_ENGINE=model
// and an unapproved model ID (playwright.config.ts). No model, runtime or
// endpoint exists; the gate must keep generation disabled.
// The port matches disabledModelPort in playwright.config.ts.
const origin = "http://127.0.0.1:3101";
test.use({ baseURL: origin, trace: "off" });

test("shows the disabled model state in Settings and refuses generation without leaving loopback", async ({
  page,
}) => {
  test.skip(
    !operators,
    "Seed the loopback Supabase stack to exercise authenticated operations.",
  );
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  const { credentials, cleanup } = await temporaryOperator();
  const ownerRows = (table: string) =>
    queryLocalStack(
      `select count(*)::int as count from public.${table} as row join auth.users as owner on owner.id = row.owner_id where owner.email = '${credentials.email}'`,
    );
  try {
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fsettings$/i);
    await signIn(page, credentials);
    const generation = page.getByRole("region", { name: "Draft generation" });
    await expect(
      generation.getByText("Disabled · Approval required", { exact: true }),
    ).toBeVisible();
    await expect(generation.getByText(/Fixture mode/)).toHaveCount(0);
    await expect(
      generation.getByText("External model access is disabled."),
    ).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText(
      "unapproved-local-model",
    );

    await page.goto("/discovery");
    await page
      .getByRole("textbox", { name: "Keywords or hashtags" })
      .fill("term #lifeinsurance");
    await page.getByRole("button", { name: "Run search" }).click();
    await page
      .getByRole("list", { name: "Conversations" })
      .getByRole("link", { name: /fixture-term-comparison/ })
      .click();
    const panel = page
      .getByRole("region", { name: "Conversation source" })
      .getByRole("region", { name: "Eligibility assessment" });
    await panel.getByRole("button", { name: "Assess conversation" }).click();
    await expect(panel.getByText("Eligible", { exact: true })).toBeVisible();
    const generate = panel.getByRole("button", { name: "Generate draft" });
    await expect(generate).toBeDisabled();
    await expect(generate).toHaveAccessibleDescription(
      "Draft generation is disabled. A model needs owner approval before it can run.",
    );
    await expect(panel.getByText(/fixture draft/i)).toHaveCount(0);
    // Submitting the form around the disabled button still reaches only the
    // server gate, which refuses before any read or reservation.
    await generate.evaluate((button) =>
      (button as HTMLButtonElement).form?.requestSubmit(),
    );
    await expect(
      panel.getByText("Draft generation is unavailable."),
    ).toBeVisible();
    await expect(page).not.toHaveURL(/\/review/);
    expect(ownerRows("ai_executions")).toEqual([{ count: 0 }]);
    expect(ownerRows("response_drafts")).toEqual([{ count: 0 }]);

    const offLoopback = requests.filter(
      (url) => !/^(?:data|blob):/.test(url) && new URL(url).origin !== origin,
    );
    expect(requests.length).toBeGreaterThan(0);
    expect(offLoopback).toEqual([]);
  } finally {
    await cleanup();
  }
});
