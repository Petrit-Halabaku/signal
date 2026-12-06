import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { operators, signIn, temporaryOperator } from "./local-fixtures";

test.use({ trace: "off" });

async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let step = 0; step < 45; step++) {
    if (await target.evaluate((element) => element === document.activeElement))
      return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

async function pressLink(page: Page, name: string) {
  await tabTo(page, page.getByRole("link", { name, exact: true }));
  await page.keyboard.press("Enter");
}

async function checkPage(page: Page, route: string) {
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

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [375, 1440]) {
    test(`keyboard and axe · ${colorScheme} · ${width} CSS px`, async ({
      page,
    }) => {
      test.skip(
        !operators,
        "Seed the disposable loopback Supabase stack with npm run seed:local.",
      );
      test.setTimeout(60_000);
      const { credentials, cleanup } = await temporaryOperator();
      const externalRequests: string[] = [];
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (
          ["http:", "https:"].includes(url.protocol) &&
          url.hostname !== "127.0.0.1"
        )
          externalRequests.push(url.hostname);
      });

      try {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.goto("/sign-in");
        await signIn(page, credentials);
        await expect(
          page.getByRole("heading", { name: "Discovery", exact: true }),
        ).toBeVisible();
        await page.goto("/discovery");
        await page.keyboard.press("Tab");
        const skip = page.getByRole("link", { name: "Skip to content" });
        await expect(skip).toBeFocused();
        const outline = await skip.evaluate(
          (element) => getComputedStyle(element).outlineStyle,
        );
        expect(outline).toBe("solid");
        await page.keyboard.press("Enter");
        await expect(page.getByRole("main")).toBeFocused();
        await checkPage(page, "Discovery");

        const query = page.getByRole("textbox", {
          name: "Keywords or hashtags",
        });
        await tabTo(page, query);
        await page.keyboard.insertText("@invalid");
        await page.keyboard.press("Enter");
        await expect(page.getByRole("main").getByRole("alert")).toContainText(
          "Use words or hashtags",
        );
        await expect(query).toBeFocused();
        await checkPage(page, "Discovery error");
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.insertText("term #lifeinsurance");

        let continueSearch!: () => void;
        const waiting = new Promise<void>((resolve) => {
          continueSearch = resolve;
        });
        const delaySearch = async (route: import("@playwright/test").Route) => {
          if (route.request().method() === "POST") await waiting;
          await route.continue();
        };
        await page.route("**/discovery", delaySearch);
        try {
          await page.keyboard.press("Enter");
          await expect(page.getByRole("status")).toHaveText("Search running");
          await expect(
            page.getByRole("button", { name: "Searching…" }),
          ).toBeDisabled();
        } finally {
          continueSearch();
        }
        await expect(
          page.getByRole("heading", {
            name: "term #lifeinsurance",
            exact: true,
          }),
        ).toBeVisible();
        await page.unroute("**/discovery", delaySearch);
        await expect(page.getByRole("status")).toHaveText("Completed");
        const sourceLink = page.getByRole("link", {
          name: /Open conversation.*fixture-term-comparison/,
        });
        await tabTo(page, sourceLink);
        await page.keyboard.press("Enter");
        await expect(
          page.getByRole("heading", { name: "Conversation source" }),
        ).toBeFocused();
        const assessment = page.getByRole("button", {
          name: "Assess conversation",
        });
        await tabTo(page, assessment);
        await page.keyboard.press("Enter");
        const generate = page.getByRole("button", {
          name: "Generate fixture draft",
        });
        await expect(generate).toBeVisible();
        await checkPage(page, "Discovery source");
        await tabTo(page, generate);
        await page.keyboard.press("Enter");
        await expect(
          page.getByRole("region", { name: "Pending draft", exact: true }),
        ).toBeVisible();
        await checkPage(page, "Review");

        const wording = page.getByRole("textbox", {
          name: "Edit draft wording",
        });
        await tabTo(page, wording);
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.insertText("w".repeat(560));
        await expect(wording).toHaveValue("w".repeat(560));
        await checkPage(page, "Long draft wording");
        await page.reload();

        const attestation = page.getByRole("checkbox", {
          name: /I reviewed this saved revision/,
        });
        await tabTo(page, attestation);
        await page.keyboard.press("Space");
        await tabTo(
          page,
          page.getByRole("button", { name: "Approve saved revision" }),
        );
        await page.keyboard.press("Enter");
        await expect(
          page.getByRole("heading", { name: "Approved draft", exact: true }),
        ).toBeVisible();

        await pressLink(page, "Search History");
        await expect(
          page.getByRole("list", { name: "Saved searches" }),
        ).toBeVisible();
        await checkPage(page, "Search History");
        await pressLink(page, "Audit events");
        await expect(
          page.getByRole("list", { name: "Audit events" }),
        ).toBeVisible();
        await checkPage(page, "Audit history");
        await pressLink(page, "Settings");
        await expect(page.getByText("Configured · Fixture mode")).toBeVisible();
        await checkPage(page, "Settings");

        await page.setViewportSize({ width: 640, height: 800 });
        await page.evaluate(() => {
          document.documentElement.style.zoom = "2";
        });
        await checkPage(page, "Settings at 200% zoom");
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto("/history?status=failed");
        await expect(
          page.getByText("No saved searches match this status."),
        ).toBeVisible();
        await checkPage(page, "Empty history at 320 CSS px");
        expect(externalRequests).toEqual([]);
      } finally {
        await cleanup();
      }
    });
  }
}
