import { expect, test, type Page } from "@playwright/test";
import { operators, signIn } from "./local-fixtures";

// Browser traces capture password entry and session traffic.
test.use({ trace: "off" });

type Calls = { processLocally: boolean[]; langs: string[]; installs: number };

// A stand-in for the browser's on-device recognizer. It records how SIGNAL
// configured it, then "hears" a phrase with the capitals and punctuation a
// real recognizer adds.
function onDeviceRecognizer(status: string) {
  const calls = { processLocally: [], langs: [], installs: 0 } as Calls;
  (window as unknown as { __calls: Calls }).__calls = calls;
  class FakeRecognition {
    lang = "";
    interimResults = false;
    continuous = false;
    maxAlternatives = 1;
    // A prototype accessor, as in the real interface.
    #local = false;
    get processLocally() {
      return this.#local;
    }
    set processLocally(value: boolean) {
      this.#local = value;
    }
    onresult: ((event: unknown) => void) | null = null;
    onerror: ((event: unknown) => void) | null = null;
    onend: (() => void) | null = null;
    static available = async () => status;
    static install = async () => {
      calls.installs += 1;
      status = "available";
      return true;
    };
    start() {
      calls.processLocally.push(this.processLocally);
      calls.langs.push(this.lang);
      const interim = [{ isFinal: false, 0: { transcript: "Term life" } }];
      const final = [{ isFinal: true, 0: { transcript: "Term life, cost?" } }];
      setTimeout(() => this.onresult?.({ results: interim }), 50);
      setTimeout(() => {
        this.onresult?.({ results: final });
        this.onend?.();
      }, 150);
    }
    stop() {
      this.onend?.();
    }
    abort() {
      this.onend?.();
    }
  }
  Object.assign(window, { SpeechRecognition: FakeRecognition });
}

async function openDiscovery(page: Page) {
  await page.goto("/discovery");
  await signIn(page, "A");
  await expect(
    page.getByRole("heading", { level: 1, name: "Discovery" }),
  ).toBeVisible();
}

test.describe("search dictation", () => {
  test.skip(
    !operators,
    "Seed the disposable loopback Supabase stack with npm run seed:local.",
  );

  test("dictates on the device only and appends the words to the query", async ({
    page,
  }) => {
    await page.addInitScript(onDeviceRecognizer, "downloadable");
    await openDiscovery(page);
    const query = page.getByRole("textbox", { name: "Keywords or hashtags" });
    await query.fill("#insurance");

    const mic = page.getByRole("button", { name: "Dictate search" });
    await expect(mic).toHaveAttribute("data-engine", "on-device");
    await mic.click();

    await expect(query).toHaveValue("#insurance term life cost");
    await expect(query).toBeFocused();
    await expect(page.getByTestId("dictation-status")).toHaveText("");
    const calls = await page.evaluate(
      () => (window as unknown as { __calls: Calls }).__calls,
    );
    expect(calls.processLocally).toEqual([true]);
    expect(calls.langs).toEqual(["en-US"]);
    expect(calls.installs).toBe(1);
  });

  test("never falls back to cloud recognition", async ({ page }) => {
    await page.addInitScript(() => {
      // A prefixed recognizer that may use a vendor's servers, and no way
      // to record audio for the in-browser model.
      Object.assign(window, {
        webkitSpeechRecognition: class {},
        SpeechRecognition: undefined,
        MediaRecorder: undefined,
      });
    });
    await openDiscovery(page);
    await expect(
      page.getByRole("textbox", { name: "Keywords or hashtags" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Dictate search" }),
    ).toHaveCount(0);
    await expect(
      page.getByText("Enter up to five words or hashtags."),
    ).toBeVisible();
  });

  test("uses the in-browser model when the browser has no on-device recognizer", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.assign(window, { SpeechRecognition: undefined });
    });
    await openDiscovery(page);
    await expect(
      page.getByRole("button", { name: "Dictate search" }),
    ).toHaveAttribute("data-engine", "in-browser-model");
  });
});
