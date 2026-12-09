import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [375, 1440]) {
    test(`home page passes axe · ${colorScheme} · ${width} CSS px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(results.violations.map(({ id }) => id)).toEqual([]);
      expect(
        await page
          .locator("html")
          .evaluate((element) => element.scrollWidth <= element.clientWidth),
      ).toBe(true);
    });
  }
}

test("runs the eligibility rules on samples and typed text in the browser", async ({
  page,
}) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.hostname !== "127.0.0.1") outside.push(url.hostname);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const stages = page.getByRole("list", {
    name: "What SIGNAL does with this post",
  });
  await expect(stages).toContainText("Eligible");
  await expect(stages).toContainText("The author's own life event");
  await expect(stages).toContainText("How are things going so far?");

  await page.getByRole("radio", { name: /A direct question/ }).check();
  await expect(stages).toContainText("Is the length of coverage");

  await page.getByRole("radio", { name: /Someone else's news/ }).check();
  await expect(stages).toContainText("View-only");

  await page.getByRole("radio", { name: /Losing a parent/ }).check();
  await expect(stages).toContainText("Excluded");
  await expect(stages).toContainText("Sensitive or vulnerable circumstances");
  await expect(stages).toContainText("No draft.");

  const own = page.getByRole("textbox", { name: "Or write your own post" });
  await own.fill("How much life insurance does a new parent need?");
  await expect(stages).toContainText("Direct life-insurance question");
  await own.fill("We just closed on our first home!");
  await expect(stages).toContainText("The author's own life event");
  await own.fill("Lovely weather for a walk today.");
  await expect(stages).toContainText("No life event or life-insurance topic");
  expect(outside).toEqual([]);
});

test("loads smooth scrolling only when motion is allowed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("html")).not.toHaveClass(/lenis/);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/lenis/);
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1, name: "SIGNAL" }),
  ).toBeVisible();
});

test("remembers a chosen theme and returns to the system theme", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(246, 246, 247)");
  const dark = page.getByRole("button", { name: "Use dark theme" });
  await dark.click();
  await expect(dark).toHaveAttribute("aria-pressed", "true");
  await expect(body).toHaveCSS("background-color", "rgb(11, 11, 11)");
  await page.reload();
  await expect(body).toHaveCSS("background-color", "rgb(11, 11, 11)");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Use system theme" }).click();
  await expect(body).toHaveCSS("background-color", "rgb(246, 246, 247)");
});
