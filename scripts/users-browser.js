import { spawnSync } from "bun";

// See scripts/users-browser.md for desktop and physical device instructions.
async function verifyUsers(page) {
  const browser = page.context().browser();
  const url = new URL(page.url());
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("Open the local Vite app first");
  }
  const context = await browser.newContext({ serviceWorkers: "block" });
  try {
    const first = await context.newPage();
    const second = await context.newPage();
    const name = "users-race";
    async function load(tab) {
      await tab.evaluate(async () => {
        window.usersFixture = await import("/scripts/users-browser-fixture.js");
      });
    }
    await Promise.all(
      [first, second].map(async (tab) => {
        await tab.goto(url.origin);
        await load(tab);
      })
    );
    const results = await Promise.all(
      [first, second].map((tab, index) =>
        tab.evaluate(
          ([database, username]) =>
            window.usersFixture.race(database, username),
          [name, `owner${index}`]
        )
      )
    );
    if (results.sort().join(",") !== "alreadyInitialized,created") {
      throw new Error("Concurrent initialization failed");
    }
    await second.close();
    await first.reload();
    await load(first);
    await first.bringToFront();
    await context.setOffline(true);
    const timings = await first.evaluate(async (database) => {
      if (navigator.onLine) {
        throw new Error("Expected offline context");
      }
      await window.usersFixture.checkPersistence(database);
      return window.usersFixture.benchmark();
    }, name);
    return { browser: browser.version(), timings };
  } finally {
    await context.close();
  }
}

const result = spawnSync([
  "playwright-cli",
  "-s=users7",
  "run-code",
  verifyUsers.toString(),
]);
const [report] = result.stdout.toString().split("### Ran Playwright code");
if (
  !result.success ||
  report.includes("### Error") ||
  !report.includes("### Result")
) {
  throw new Error(result.stderr.toString() || report || "Browser test failed");
}
console.log(report);
