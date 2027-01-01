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
    await screen.goto(new URL("/", url).href);
    await screen.evaluate(async () => {
      const { usersClient } = await import(
        "/src/modules/users/users.client.ts"
      );
      const { authClient } = await import("/src/modules/auth/auth.client.ts");
      const owner = {
        fullName: "Settings Owner",
        username: "owner",
        password: "Settings test password",
        pin: "0000",
      };
      const created = await usersClient.CreateInitialOwner(owner);
      if (
        created.status !== "created" ||
        !(await authClient.Login(owner.username, owner.password))
      ) {
        throw new Error("Could not sign in for Settings tests");
      }
    });
    await screen.goto(url.href);
    const business = screen.getByRole("textbox", { name: "Business name" });
    const address = screen.getByRole("textbox", { name: "Address" });
    const originalName = await business.inputValue();
    await business.fill("   ");
    const required = screen.getByText("Enter a business name.", {
      exact: true,
    });
    await required.waitFor();
    if ((await business.getAttribute("aria-invalid")) !== "true") {
      throw new Error("A blank business name was accepted");
    }
    await address.fill("42 Main Street");
    await screen.waitForFunction(async (name) => {
      const { settingsClient } = await import(
        "/src/modules/settings/settings.client.ts"
      );
      const saved = await settingsClient.GetSettings();
      return saved?.address === "42 Main Street" && saved.businessName === name;
    }, originalName);
    await business.fill("Settings Store");
    await required.waitFor({ state: "hidden" });
    if ((await business.getAttribute("aria-invalid")) !== "false") {
      throw new Error("Business name stayed invalid after correction");
    }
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
    const taxName = screen.locator("#tax-name");
    const rate = screen.locator("#tax-rate");
    await taxName.fill("  GST  ");
    await rate.fill("7,5");
    if ((await rate.inputValue()) !== "7,5") {
      throw new Error("Tax rate draft lost its decimal separator");
    }
    await rate.blur();
    if (
      (await taxName.inputValue()) !== "GST" ||
      (await rate.inputValue()) !== "7.5"
    ) {
      throw new Error("Tax inputs did not normalize on blur");
    }
    await mode.click();
    await screen
      .getByRole("menuitemradio", { name: "Add tax at checkout" })
      .click();
    await mode.filter({ hasText: "Add tax at checkout" }).waitFor();
    await settings.click();
    await dialog.getByRole("link", { name: "General" }).click();
    if (
      (await business.inputValue()) !== "Settings Store" ||
      (await address.inputValue()) !== "42 Main Street"
    ) {
      throw new Error("General settings did not survive navigation");
    }
    await screen.goto(new URL("/settings/tax", url).href);
    await mode.filter({ hasText: "Add tax at checkout" }).waitFor();
    await screen.reload();
    await mode.filter({ hasText: "Add tax at checkout" }).waitFor();
    if (
      (await taxName.inputValue()) !== "GST" ||
      (await rate.inputValue()) !== "7.5"
    ) {
      throw new Error("Tax fields did not survive reload");
    }
    await screen.getByRole("switch").click();
    if (
      !(
        (await taxName.isDisabled()) &&
        (await rate.isDisabled()) &&
        (await mode.isDisabled())
      )
    ) {
      throw new Error("Tax fields remained active after disabling tax");
    }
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
