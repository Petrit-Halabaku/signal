import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const fixturePath = ".local/operators.env";
const operators = existsSync(fixturePath)
  ? parseEnv(readFileSync(fixturePath, "utf8"))
  : null;

// Browser traces capture password entry and session traffic.
test.use({ trace: "off" });

async function signIn(
  page: Page,
  operator: "A" | "B" | { email: string; password: string },
) {
  const email =
    typeof operator === "string"
      ? operators?.[`SIGNAL_OPERATOR_${operator}_EMAIL`]
      : operator.email;
  const password =
    typeof operator === "string"
      ? operators?.[`SIGNAL_OPERATOR_${operator}_PASSWORD`]
      : operator.password;
  if (!email || !password)
    throw new Error("Missing local test operator configuration.");
  const emailInput = page.getByLabel("Email", { exact: true });
  const passwordInput = page.getByLabel("Password", { exact: true });
  await expect(emailInput).toBeVisible();
  await expect(passwordInput).toBeVisible();
  try {
    await emailInput.fill(email);
    await passwordInput.fill(password);
  } catch {
    throw new Error("Could not enter the generated fixture credentials.");
  }
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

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

  const config = parseEnv(readFileSync(".env.local", "utf8"));
  if (
    config.SUPABASE_URL !== "http://127.0.0.1:55321" ||
    !config.SUPABASE_SECRET_KEY
  ) {
    throw new Error(
      "Run browser assessment tests on the local SIGNAL Supabase stack.",
    );
  }
  const admin = createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const credentials = {
    email: `browser-${randomUUID()}@signal.example.com`,
    password: randomBytes(24).toString("base64url"),
  };
  const { data, error } = await admin.auth.admin.createUser({
    ...credentials,
    email_confirm: true,
  });
  if (error)
    throw new Error("Could not create the temporary browser operator.");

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
    await expect(panel.getByText("Unassessed", { exact: true })).toBeVisible();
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
      detail.getByText(/When comparing term and whole life insurance/),
    ).toBeVisible();
    await expect(
      detail.getByText(/Synthetic Data · fixture-term-comparison/),
    ).toBeVisible();
    await expect(detail.getByText("Eligibility evidence")).toBeVisible();
    await page.reload();
    await expect(
      detail.getByText(/When comparing term and whole life insurance/),
    ).toBeVisible();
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
    const deletion = await admin.auth.admin.deleteUser(data.user.id);
    expect(deletion.error).toBeNull();
  }
});
