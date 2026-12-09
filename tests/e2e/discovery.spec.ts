import { executeLocalSql } from "../../scripts/local-stack.mjs";
import { expect, test } from "@playwright/test";
import { operators, signIn, temporaryOperator } from "./local-fixtures";

// Browser traces capture password entry and session traffic.
test.use({ trace: "off" });

test("signs in, validates discovery, reopens a labeled source and protects it from another operator", async ({
  page,
  browser,
}) => {
  test.skip(
    !operators,
    "Seed the disposable loopback Supabase stack with npm run seed:local.",
  );

  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  await page.goto("/discovery");
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await signIn(page, "A");
  await expect(
    page.getByRole("heading", { level: 1, name: "Discovery" }),
  ).toBeVisible();

  const query = page.getByRole("textbox", { name: "Keywords or hashtags" });
  await query.fill("@someone");
  await page.getByRole("button", { name: "Run search" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Use words or hashtags",
  );
  await expect(query).toBeFocused();
  await query.fill(" Term #LifeInsurance ");
  await page.getByRole("button", { name: "Run search" }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: "term #lifeinsurance" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Completed");
  await expect(page.getByText("1 duplicate · 0 invalid")).toBeVisible();
  const runUrl = new URL(page.url()).pathname;
  const results = page.getByRole("list", { name: "Conversations" });
  await expect(
    results.getByText("Synthetic Data", { exact: true }),
  ).toHaveCount(3);

  await page.setViewportSize({ width: 375, height: 800 });
  await page.emulateMedia({ colorScheme: "dark" });
  await results.getByRole("link", { name: /fixture-term-comparison/ }).click();
  const source = page.getByRole("region", { name: "Conversation source" });
  await expect(source.getByText("fixture-term-comparison")).toBeVisible();
  await expect(
    source.getByText("Synthetic Data", { exact: true }),
  ).toBeVisible();
  await expect(source.getByText(/What questions should I ask/)).toBeVisible();
  expect(
    await page.locator("html").evaluate((element) => element.scrollWidth),
  ).toBe(375);
  await page.reload();
  await expect(source.getByText("fixture-term-comparison")).toBeVisible();
  await source.getByRole("link", { name: "Close source" }).click();

  await page.getByRole("combobox", { name: "Sort" }).selectOption("newest");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(results.getByRole("link").first()).toHaveAccessibleName(
    /fixture-term-length/,
  );
  await page
    .getByRole("combobox", { name: "Eligibility" })
    .selectOption("excluded");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("No results match these filters.")).toBeVisible();

  await page.getByRole("link", { name: "Search History", exact: true }).click();
  const historyRun = page
    .getByRole("list", { name: "Saved searches" })
    .locator(`a[href="${runUrl}"]`);
  await expect(historyRun).toBeVisible();
  await historyRun.click();
  await expect(page.getByRole("status")).toHaveText("Completed");
  await page.getByRole("link", { name: "New search" }).click();
  await page
    .getByRole("textbox", { name: "Keywords or hashtags" })
    .fill("neverbeforeseen");
  await page.getByRole("button", { name: "Run search" }).click();
  await expect(
    page.getByText("No conversations matched your search."),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Completed");

  const fresh = await browser.newContext();
  try {
    const reopened = await fresh.newPage();
    await reopened.goto(runUrl);
    await expect(reopened).toHaveURL(/\/sign-in\?next=/);
    await signIn(reopened, "A");
    await expect(reopened).toHaveURL(new RegExp(`${runUrl}$`));
    await expect(
      reopened
        .getByRole("list", { name: "Conversations" })
        .getByRole("listitem"),
    ).toHaveCount(3);

    await reopened.getByRole("button", { name: "Sign out" }).click();
    await expect(reopened).toHaveURL(/\/sign-in$/);
    await signIn(reopened, "B");
    await expect(
      reopened.getByRole("heading", { level: 1, name: "Discovery" }),
    ).toBeVisible();
    const denied = await reopened.goto(runUrl);
    expect(denied?.status()).toBe(404);
    await expect(
      reopened.getByText("term #lifeinsurance", { exact: true }),
    ).toHaveCount(0);
    await reopened.goto("/history");
    await expect(reopened.locator(`a[href="${runUrl}"]`)).toHaveCount(0);
  } finally {
    await fresh.close();
  }
  expect(browserErrors).toEqual([]);
});

test("assesses fictional conversations and reopens a pending fixture draft with its evidence", async ({
  page,
  browser,
}) => {
  test.skip(
    !operators,
    "Seed the disposable loopback Supabase stack with npm run seed:local.",
  );

  const { credentials, cleanup } = await temporaryOperator();

  try {
    await page.goto("/sign-in");
    await signIn(page, credentials);
    await page
      .getByRole("textbox", { name: "Keywords or hashtags" })
      .fill("life insurance");
    await page.getByRole("button", { name: "Run search" }).click();
    const results = page.getByRole("list", { name: "Conversations" });
    const source = page.getByRole("region", { name: "Conversation source" });
    const panel = source.getByRole("region", {
      name: "Eligibility assessment",
    });

    await results
      .getByRole("link", { name: /fixture-term-comparison/ })
      .click();
    await expect(
      panel.getByText("Not assessed yet", { exact: true }),
    ).toBeVisible();
    await panel.getByRole("button", { name: "Assess conversation" }).click();
    await expect(panel.getByText("Eligible", { exact: true })).toBeVisible();
    await expect(
      panel.getByText("Direct life-insurance question"),
    ).toBeVisible();
    const evidence = panel.getByText(
      "What questions should I ask when comparing term and whole life insurance?",
      { exact: true },
    );
    await expect(evidence).toBeVisible();
    await page.reload();
    await expect(evidence).toBeVisible();

    const sourceUrl = page.url();
    await panel.getByRole("button", { name: "Generate fixture draft" }).click();
    await expect(page).toHaveURL(/\/review\?draft=/);
    const draftUrl = new URL(page.url());
    const detail = page.getByRole("region", {
      name: "Pending draft",
      exact: true,
    });
    await expect(detail.getByText(/Fixture draft · Revision 1/)).toBeVisible();
    await expect(
      detail.getByRole("textbox", { name: "Edit draft wording" }),
    ).toHaveValue(/When comparing term and whole life insurance/);
    const policyLimit =
      /cannot confirm that wording is accurate, appropriate or suitable/;
    await expect(detail.getByText(policyLimit)).toBeVisible();
    await expect(
      detail.getByRole("textbox", { name: "Edit draft wording" }),
    ).toHaveAccessibleDescription(policyLimit);
    await expect(
      detail.getByText(/Synthetic Data · fixture-term-comparison/),
    ).toBeVisible();
    await expect(detail.getByText("Eligibility evidence")).toBeVisible();
    await page.reload();
    await expect(
      detail.getByRole("textbox", { name: "Edit draft wording" }),
    ).toHaveValue(/When comparing term and whole life insurance/);
    await expect(
      page.getByRole("list", { name: "Pending drafts" }).getByRole("listitem"),
    ).toHaveCount(1);
    await page.goto(sourceUrl);
    await expect(
      panel.getByRole("link", { name: "Open pending draft" }),
    ).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Generate fixture draft" }),
    ).toHaveCount(0);

    await source.getByRole("link", { name: "Close source" }).click();
    await results.getByRole("link", { name: /fixture-class-project/ }).click();
    await panel.getByRole("button", { name: "Assess conversation" }).click();
    await expect(panel.getByText("View-only", { exact: true })).toBeVisible();
    await expect(panel.getByText("Educational context")).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Generate fixture draft" }),
    ).toHaveCount(0);

    await source.getByRole("link", { name: "Close source" }).click();
    await results
      .getByRole("link", { name: /fixture-vulnerable-context/ })
      .click();
    await panel.getByRole("button", { name: "Assess conversation" }).click();
    await expect(panel.getByText("Excluded", { exact: true })).toBeVisible();
    await expect(
      panel.getByText("Sensitive or vulnerable circumstances"),
    ).toBeVisible();
    await expect(panel.getByText("Source evidence")).toHaveCount(0);
    await expect(
      panel.getByRole("button", { name: "Generate fixture draft" }),
    ).toHaveCount(0);
    await source.getByRole("link", { name: "Close source" }).click();
    await page
      .getByRole("combobox", { name: "Eligibility" })
      .selectOption("excluded");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(results.getByRole("listitem")).toHaveCount(1);
    await expect(
      results.getByRole("link", { name: /fixture-vulnerable-context/ }),
    ).toBeVisible();

    const fresh = await browser.newContext();
    try {
      const reopened = await fresh.newPage();
      const path = draftUrl.pathname + draftUrl.search;
      await reopened.goto(path);
      await expect(reopened).toHaveURL(/\/sign-in\?next=/);
      await signIn(reopened, credentials);
      await expect(reopened).toHaveURL(draftUrl.toString());
      await expect(
        reopened.getByRole("heading", { name: "Pending draft", exact: true }),
      ).toBeVisible();
      await reopened.getByRole("button", { name: "Sign out" }).click();
      await expect(reopened).toHaveURL(/\/sign-in$/);
      await signIn(reopened, "B");
      await expect(
        reopened.getByRole("heading", { level: 1, name: "Discovery" }),
      ).toBeVisible();
      const denied = await reopened.goto(path);
      expect(denied?.status()).toBe(404);
      await expect(
        reopened.getByText(/When comparing term and whole life insurance/),
      ).toHaveCount(0);
    } finally {
      await fresh.close();
    }
  } finally {
    await cleanup();
  }
});

test("preserves a conflicting edit, approves exact saved wording and rejects a regenerated draft", async ({
  page,
}) => {
  test.skip(
    !operators,
    "Seed the disposable loopback Supabase stack with npm run seed:local.",
  );
  const { credentials, cleanup } = await temporaryOperator();
  try {
    await page.goto("/sign-in");
    await signIn(page, credentials);
    await page
      .getByRole("textbox", { name: "Keywords or hashtags" })
      .fill("term #lifeinsurance");
    await page.getByRole("button", { name: "Run search" }).click();
    await expect(
      page.getByRole("heading", { name: "term #lifeinsurance" }),
    ).toBeVisible();
    const searchUrl = page.url();

    const results = page.getByRole("list", { name: "Conversations" });
    await results
      .getByRole("link", { name: /fixture-term-comparison/ })
      .click();
    await page.getByRole("button", { name: "Assess conversation" }).click();
    await page.getByRole("button", { name: "Generate fixture draft" }).click();
    await expect(
      page.getByRole("heading", { name: "Pending draft", exact: true }),
    ).toBeVisible();
    const editor = page.getByRole("textbox", { name: "Edit draft wording" });
    const edit =
      "When comparing term and whole life insurance, is the length of coverage the detail you want to understand first?";
    const newer =
      "To compare the two, you can ask which features differ and how long each policy is designed to last.";
    await editor.fill(edit);
    await expect(
      page.getByRole("button", { name: "Approve saved revision" }),
    ).toBeDisabled();

    const second = await page.context().newPage();
    try {
      await second.goto(page.url());
      await second
        .getByRole("textbox", { name: "Edit draft wording" })
        .fill(newer);
      await second.getByRole("button", { name: "Save edit" }).click();
      await expect(
        second
          .getByRole("region", { name: "Pending draft", exact: true })
          .getByText(/Revision 2/),
      ).toBeVisible();
    } finally {
      await second.close();
    }

    await page.getByRole("button", { name: "Save edit" }).click();
    await expect(
      page
        .getByRole("region", { name: "Pending draft", exact: true })
        .getByRole("alert"),
    ).toContainText("The saved revision changed");
    await expect(editor).toHaveValue(edit);
    await page.getByRole("button", { name: "Refresh review" }).click();
    await expect(
      page.getByRole("heading", { name: "Superseded draft", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Unsaved draft wording" }),
    ).toHaveValue(edit);
    await page.getByRole("link", { name: "Open current revision" }).click();
    await expect(editor).toHaveValue(edit);
    await page.getByRole("button", { name: "Save edit" }).click();
    await expect(
      page
        .getByRole("region", { name: "Pending draft", exact: true })
        .getByText(/Revision 3/),
    ).toBeVisible();

    const confirmation = page.getByRole("checkbox", {
      name: /I reviewed this saved revision/,
    });
    await expect(confirmation).not.toBeChecked();
    await expect(confirmation).toHaveAccessibleDescription(
      /Read every revision against the source before you approve it/,
    );
    await page.getByRole("button", { name: "Approve saved revision" }).click();
    await expect(confirmation).toBeFocused();
    await confirmation.check();
    await page.getByRole("button", { name: "Approve saved revision" }).click();
    const approved = page.getByRole("region", {
      name: "Approved draft",
      exact: true,
    });
    await expect(approved.getByText(edit, { exact: true })).toBeVisible();
    await expect(
      approved.getByRole("button", { name: "Save edit" }),
    ).toHaveCount(0);
    await approved
      .getByRole("link", { name: "Open previous revision" })
      .click();
    await expect(
      page
        .getByRole("region", { name: "Superseded draft", exact: true })
        .getByText(newer, { exact: true }),
    ).toBeVisible();

    await page.goto(searchUrl);
    await results
      .getByRole("link", { name: /fixture-term-definition/ })
      .click();
    await page.getByRole("button", { name: "Assess conversation" }).click();
    await page.getByRole("button", { name: "Generate fixture draft" }).click();
    await page
      .getByRole("button", { name: "Regenerate fixture draft" })
      .click();
    await expect(
      page
        .getByRole("region", { name: "Pending draft", exact: true })
        .getByText(/Regenerated fixture draft · Revision 2/),
    ).toBeVisible();
    await page
      .getByRole("combobox", { name: "Rejection reason" })
      .selectOption("irrelevant");
    await page.getByRole("button", { name: "Reject saved revision" }).click();
    const rejected = page.getByRole("region", {
      name: "Rejected draft",
      exact: true,
    });
    await expect(rejected.getByRole("status")).toContainText("Irrelevant");
    await page.reload();
    await expect(rejected.getByRole("status")).toContainText("Irrelevant");
    await page.getByRole("link", { name: "Approved", exact: true }).click();
    await expect(
      page.getByRole("list", { name: "Approved drafts" }).getByRole("listitem"),
    ).toHaveCount(1);
  } finally {
    await cleanup();
  }
});

test("shows minimal readiness, protects Settings and pages an owned audit history", async ({
  page,
  request,
}) => {
  test.skip(
    !operators,
    "Seed the loopback Supabase stack to exercise authenticated operations.",
  );
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(health.headers()["cache-control"]).toBe("no-store");
  expect(await health.json()).toEqual({ status: "ok" });

  const { credentials, cleanup } = await temporaryOperator();
  try {
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fsettings$/i);
    await signIn(page, credentials);
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(
      page.getByText("Configured · Fixture mode", { exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: "Discovery sources" })
        .getByText("Disabled · Approval required", { exact: true }),
    ).toHaveCount(2);
    await expect(page.getByRole("main")).not.toContainText(
      /sb_(?:secret|publishable)_/,
    );

    await page
      .getByRole("link", { name: "Search History", exact: true })
      .click();
    await expect(
      page.getByText("Your saved searches will appear here."),
    ).toBeVisible();
    await page.getByRole("link", { name: "Audit events", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("No audit events to display.")).toBeVisible();

    await page.getByRole("link", { name: "Discovery", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Keywords or hashtags" })
      .fill("term #lifeinsurance");
    await page.getByRole("button", { name: "Run search" }).click();
    await expect(
      page.getByRole("heading", { name: "term #lifeinsurance" }),
    ).toBeVisible();
    const historicalRun = new URL(page.url()).pathname.split("/").at(-1);
    if (!historicalRun || !/^[0-9a-f-]{36}$/.test(historicalRun))
      throw new Error("Expected local fixture run ID.");
    executeLocalSql(
      "update public.discovery_runs set expired_source_count = null where id = '" +
        historicalRun +
        "'",
    );
    await page.reload();
    await expect(
      page.getByText("Expired sources skipped · Not recorded"),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Search History", exact: true })
      .click();
    await expect(
      page.getByRole("list", { name: "Saved searches" }),
    ).toContainText("3 stored · 3 currently available");
    await expect(
      page.getByRole("list", { name: "Saved searches" }),
    ).toContainText(/Duration [\d.]+ (?:ms|sec|min)/);
    await expect(
      page.getByText("Expired sources skipped · Not recorded"),
    ).toBeVisible();
    await page.goto("/history?tab=audit&limit=1");
    const events = page.getByRole("list", { name: "Audit events" });
    await expect(events).toContainText("Search finished");
    await expect(events).not.toContainText("term #lifeinsurance");
    await page.getByRole("link", { name: "Older audit events" }).click();
    await expect(events).toContainText("Search started");
  } finally {
    await cleanup();
  }
});

test("drafts a warm opener for a synthetic life event and excludes grief (D-47)", async ({
  page,
}) => {
  test.skip(
    !operators,
    "Seed the disposable loopback Supabase stack with npm run seed:local.",
  );

  const { credentials, cleanup } = await temporaryOperator();

  try {
    await page.goto("/sign-in");
    await signIn(page, credentials);
    const query = page.getByRole("textbox", { name: "Keywords or hashtags" });
    const results = page.getByRole("list", { name: "Conversations" });
    const source = page.getByRole("region", { name: "Conversation source" });
    const panel = source.getByRole("region", {
      name: "Eligibility assessment",
    });

    await query.fill("#LifeEvents");
    await page.getByRole("button", { name: "Run search" }).click();
    await results.getByRole("link", { name: /fixture-lost-parent/ }).click();
    await panel.getByRole("button", { name: "Assess conversation" }).click();
    await expect(panel.getByText("Excluded", { exact: true })).toBeVisible();
    await expect(
      panel.getByText("Sensitive or vulnerable circumstances"),
    ).toBeVisible();

    await page.goto("/discovery");
    await query.fill("#NewBaby");
    await page.getByRole("button", { name: "Run search" }).click();
    await results.getByRole("link", { name: /fixture-new-baby/ }).click();
    await panel.getByRole("button", { name: "Assess conversation" }).click();
    await expect(panel.getByText("Eligible", { exact: true })).toBeVisible();
    await expect(panel.getByText("The author's own life event")).toBeVisible();
    await expect(
      panel.getByText("We just welcomed our first baby last week.", {
        exact: true,
      }),
    ).toBeVisible();

    await panel.getByRole("button", { name: "Generate fixture draft" }).click();
    await expect(page).toHaveURL(/\/review\?draft=/);
    const wording = page
      .getByRole("region", { name: "Pending draft", exact: true })
      .getByRole("textbox", { name: "Edit draft wording" });
    await expect(wording).toHaveValue(/Congratulations on the new arrival!/);
    await expect(wording).not.toHaveValue(/insurance/i);
    await expect(
      page.getByRole("checkbox", {
        name: /account that identifies the business/,
      }),
    ).toBeVisible();
  } finally {
    await cleanup();
  }
});
