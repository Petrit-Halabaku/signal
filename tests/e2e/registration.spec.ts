import AxeBuilder from "@axe-core/playwright";
import { randomBytes, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  deleteOperatorByEmail,
  operators,
  signIn,
  temporaryOperator,
} from "./local-fixtures";

test.use({ trace: "off" });

async function expectAccessible(page: Page, route: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      selectors: nodes.map(({ target }) => target),
    })),
    route,
  ).toEqual([]);
  expect(
    await page
      .locator("html")
      .evaluate((element) => element.scrollWidth <= element.clientWidth),
    route + " reflows without horizontal scrolling",
  ).toBe(true);
}

test("registers an operator, returns to the requested page and keeps their data private", async ({
  page,
  browser,
}) => {
  test.skip(
    !operators,
    "Seed the disposable loopback Supabase stack with npm run seed:local.",
  );
  const account = {
    name: "Registration Test Operator",
    email: `register-${randomUUID()}@signal.example.com`,
    password: randomBytes(18).toString("base64url"),
  };
  const other = await temporaryOperator();
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));

  try {
    await page.goto("/history");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fhistory$/);
    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Create an account" }),
    ).toBeVisible();

    const name = page.getByRole("textbox", { name: "Name", exact: true });
    const email = page.getByRole("textbox", { name: "Email", exact: true });
    const password = page.getByLabel("Password", { exact: true });
    const submit = page.getByRole("button", { name: "Create account" });

    // An existing email is refused on the email field.
    await name.fill(account.name);
    await email.fill(other.credentials.email);
    await password.fill(account.password);
    // The password can be shown and hidden again without losing its value.
    const reveal = page.getByRole("button", { name: "Show password" });
    await expect(reveal).toHaveAttribute("aria-pressed", "false");
    await reveal.click();
    await expect(password).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveValue(account.password);
    await submit.click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "An account with this email already exists. Sign in instead.",
    );
    await expect(email).toBeFocused();
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveValue(account.name);
    await expectAccessible(page, "Registration error");

    // A password the browser accepts but bcrypt would truncate is refused.
    await email.fill(account.email);
    await password.fill("é".repeat(37));
    await submit.click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "no more than 72",
    );
    await expect(password).toBeFocused();
    await expect(password).toHaveAccessibleDescription(/At least 12/);

    await password.fill(account.password);
    await submit.click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Search History" }),
    ).toBeVisible();
    await expect(page.getByText(account.name, { exact: true })).toBeVisible();
    await expect(
      page.getByText("Your saved searches will appear here."),
    ).toBeVisible();

    await page.getByRole("link", { name: "Discovery", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Keywords or hashtags" })
      .fill("term #lifeinsurance");
    await page.getByRole("button", { name: "Run search" }).click();
    await expect(page.getByRole("status")).toHaveText("Completed");
    const runUrl = new URL(page.url()).pathname;

    await page.goto("/sign-up");
    await expect(page).toHaveURL(/\/discovery$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await signIn(page, account);
    await expect(
      page.getByRole("heading", { level: 1, name: "Discovery" }),
    ).toBeVisible();
    await page.goto(runUrl);
    await expect(page.getByRole("status")).toHaveText("Completed");

    const fresh = await browser.newContext();
    try {
      const intruder = await fresh.newPage();
      await intruder.goto("/sign-in");
      await signIn(intruder, other.credentials);
      await expect(
        intruder.getByRole("heading", { level: 1, name: "Discovery" }),
      ).toBeVisible();
      const denied = await intruder.goto(runUrl);
      expect(denied?.status()).toBe(404);
      await intruder.goto("/history");
      await expect(intruder.locator(`a[href="${runUrl}"]`)).toHaveCount(0);
    } finally {
      await fresh.close();
    }
    expect(browserErrors).toEqual([]);
  } finally {
    await deleteOperatorByEmail(account.email);
    await other.cleanup();
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [375, 1440]) {
    test(`registration page passes axe · ${colorScheme} · ${width} CSS px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/sign-up");
      await expect(
        page.getByRole("heading", { level: 1, name: "Create an account" }),
      ).toBeVisible();
      await expectAccessible(page, `Registration ${colorScheme} ${width}`);
    });
  }
}
