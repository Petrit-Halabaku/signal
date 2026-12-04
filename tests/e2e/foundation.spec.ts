import { expect, test } from "@playwright/test";

const scenarios = [
  {
    theme: "light",
    viewport: { width: 1440, height: 900 },
    canvas: "rgb(246, 246, 247)",
    heading: "rgb(213, 2, 2)",
  },
  {
    theme: "dark",
    viewport: { width: 375, height: 667 },
    canvas: "rgb(11, 11, 11)",
    heading: "rgb(255, 119, 112)",
  },
] as const;

for (const { theme, viewport, canvas, heading } of scenarios) {
  test(`serves the foundation in ${theme} mode at ${viewport.width}px`, async ({
    page,
  }) => {
    const browserErrors: string[] = [];
    page.on("pageerror", (error) => browserErrors.push(error.message));

    await page.setViewportSize(viewport);
    await page.emulateMedia({ colorScheme: theme });
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("SIGNAL");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("body")).toHaveCSS("background-color", canvas);
    await expect(
      page.getByRole("main").getByRole("heading", { level: 1, name: "SIGNAL" }),
    ).toHaveCSS("color", heading);
    expect(
      await page.locator("html").evaluate((element) => element.scrollWidth),
    ).toBe(viewport.width);
    expect(browserErrors).toEqual([]);
  });
}
