import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { expect, test, type Page } from "@playwright/test";

const fixturePath = ".local/operators.env";
const operators = existsSync(fixturePath)
  ? parseEnv(readFileSync(fixturePath, "utf8"))
  : null;

// Browser traces capture password entry and session traffic.
test.use({ trace: "off" });

async function signIn(page: Page, operator: "A" | "B") {
  const email = operators?.[`SIGNAL_OPERATOR_${operator}_EMAIL`];
  const password = operators?.[`SIGNAL_OPERATOR_${operator}_PASSWORD`];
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
    .selectOption("eligible");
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
