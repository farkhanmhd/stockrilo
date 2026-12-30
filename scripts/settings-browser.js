import { spawnSync } from "bun";

// Run bun scripts/settings-browser.js with Vite and a Playwright CLI session open on the app.
async function verifySettings(page) {
  const browser = page.context().browser();
  const context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 375, height: 580 },
  });
  try {
    const screen = await context.newPage();
    const url = new URL("/settings", page.url());
    const button = (name) => screen.getByRole("button", { name, exact: true });
    const main = screen.locator("main");
    const viewport = main.locator('[data-slot="scroll-area-viewport"]');
    const more = main.getByRole("button", { name: "More", exact: true });
    const settings = main.getByRole("button", { name: "Toggle Sidebar" });
    const dialog = screen.getByRole("dialog");
    await screen.goto(url.href);
    await more.click();
    await dialog.getByRole("link", { name: "Dashboard" }).waitFor();
    await screen.keyboard.press("Escape");
    await screen.locator("main button[aria-expanded=false]:focus").waitFor();
    if (!(await more.evaluate((element) => element.matches(":focus")))) {
      throw new Error("More did not regain focus");
    }
    await screen.keyboard.press("Control+b");
    await dialog.getByRole("link", { name: "Localization" }).waitFor();
    if (
      (await main.locator("nav button").getAttribute("aria-expanded")) !==
        "false" ||
      (await main.locator("header button").getAttribute("aria-expanded")) !==
        "true"
    ) {
      throw new Error("Settings and More expansion states disagree");
    }
    await dialog.getByRole("link", { name: "Localization" }).click();
    await screen.getByRole("link", { name: "Currency" }).click();
    await viewport.locator("button[aria-pressed]:enabled").first().press("End");
    await screen.waitForFunction(
      () =>
        document.querySelector('main [data-slot="scroll-area-viewport"]')
          .scrollTop > 0
    );
    await button("Localization").click();
    await button("Language").waitFor();
    if ((await viewport.evaluate((element) => element.scrollTop)) !== 0) {
      throw new Error("Localization inherited currency scroll position");
    }
    await settings.click();
    await dialog.getByRole("link", { name: "Tax" }).click();
    const mode = button("Pricing mode");
    await mode.click();
    await screen
      .getByRole("menuitemradio", { name: "Add tax at checkout" })
      .click();
    await mode.filter({ hasText: "Add tax at checkout" }).waitFor();
    await settings.click();
    await dialog.getByRole("link", { name: "General" }).click();
    await screen.getByRole("textbox", { name: "Business name" }).waitFor();
    await screen.goto(new URL("/settings/tax", url).href);
    await mode.filter({ hasText: "Add tax at checkout" }).waitFor();
    await screen.reload();
    await mode.filter({ hasText: "Add tax at checkout" }).waitFor();
  } finally {
    await context.close();
  }
}

const result = spawnSync([
  "playwright-cli",
  "run-code",
  verifySettings.toString(),
]);
if (!result.success || result.stdout.toString().includes("### Error")) {
  throw new Error(result.stderr.toString() || result.stdout.toString());
}
