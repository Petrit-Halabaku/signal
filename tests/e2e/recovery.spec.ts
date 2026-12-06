import { spawn } from "node:child_process";
import { once } from "node:events";
import { expect, test } from "@playwright/test";
import { operators, signIn, temporaryOperator } from "./local-fixtures";

test.use({ trace: "off" });

const origin = "http://127.0.0.1:3191";

async function startServer() {
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3191",
    ],
    { stdio: "ignore", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } },
  );
  async function stop() {
    if (server.exitCode !== null || server.signalCode !== null) return;
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    await exited;
  }
  try {
    await expect
      .poll(
        async () => {
          if (server.exitCode !== null)
            throw new Error("Recovery app exited during startup.");
          const response = await fetch(origin + "/api/health", {
            redirect: "error",
            signal: AbortSignal.timeout(1_000),
          }).catch(() => null);
          return response?.status;
        },
        { timeout: 15_000 },
      )
      .toBe(200);
    return stop;
  } catch (error) {
    await stop();
    throw error;
  }
}

test("restarts production Next and replays the same operation without duplicating a search", async ({
  page,
}) => {
  test.skip(
    !operators,
    "Seed the disposable loopback Supabase stack with npm run seed:local.",
  );
  test.setTimeout(50_000);
  const { credentials, cleanup } = await temporaryOperator();
  let stop: (() => Promise<void>) | undefined;
  try {
    stop = await startServer();
    await page.goto(origin + "/sign-in");
    await signIn(page, credentials);
    const query = page.getByRole("textbox", { name: "Keywords or hashtags" });
    await query.fill("term #lifeinsurance");
    const keyInput = page.locator('input[name="operationKey"]');
    const operationKey = await keyInput.inputValue();
    const submit = page.getByRole("button", { name: "Run search" });
    await submit.click();
    await expect(page).toHaveURL(/\/discovery\/[0-9a-f-]{36}$/);
    const runUrl = page.url();
    await expect(
      page.getByRole("list", { name: "Conversations" }),
    ).toBeVisible();

    await stop();
    await expect(fetch(origin + "/api/health")).rejects.toThrow();
    stop = await startServer();
    await page.goto(runUrl);
    await expect(page.getByRole("status")).toHaveText("Completed");

    await page.goto(origin + "/discovery");
    await query.fill("term #lifeinsurance");
    await keyInput.evaluate((element: HTMLInputElement, key) => {
      element.value = key;
    }, operationKey);
    await submit.click();
    await expect(page).toHaveURL(runUrl);
    await page.goto(origin + "/history");
    await expect(
      page.getByRole("list", { name: "Saved searches" }).getByRole("listitem"),
    ).toHaveCount(1);
  } finally {
    await stop?.();
    await cleanup();
  }
});
