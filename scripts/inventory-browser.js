import { spawnSync } from "bun";

// With Vite running, playwright-cli -s=inventory open http://localhost:5173 --browser=chromium
// then bun scripts/inventory-browser.js
async function verifyInventory(page) {
  const context = await page
    .context()
    .browser()
    .newContext({ locale: "en-US" });
  try {
    const screen = await context.newPage();
    screen.setDefaultTimeout(5000);
    const origin = "http://localhost:5173";
    await screen.goto(origin);
    await screen.evaluate(async () => {
      const { usersClient } = await import(
        "/src/modules/users/users.client.ts"
      );
      const { authClient } = await import("/src/modules/auth/auth.client.ts");
      const owner = {
        fullName: "Inventory Owner",
        username: "owner",
        password: "Inventory test password",
        pin: "0000",
      };
      if (
        (await usersClient.CreateInitialOwner(owner)).status !== "created" ||
        !(await authClient.Login(owner.username, owner.password))
      ) {
        throw new Error("Inventory sign in failed");
      }
    });
    const dashboard = `${origin}/app`;
    const inventory = `${dashboard}/inventory`;
    const milk = screen.getByText("Milk", { exact: true });
    const tabs = screen.getByRole("tab");
    const clear = screen.getByRole("button", { name: "Clear filters" });
    await screen.goto(inventory);
    await screen.getByText("No ingredients or materials yet.").waitFor();
    await screen.evaluate(async () => {
      const { inventoryClient } = await import(
        "/src/modules/inventory/inventory.client.ts"
      );
      const { authClient } = await import("/src/modules/auth/auth.client.ts");
      const id = await authClient.GetActiveSessionId();
      const slot = await inventoryClient.CreateBomSlot(id, "milk_base");
      if (slot.status !== "success") {
        throw new Error("Slot creation failed");
      }
      await Promise.all(
        [
          "Milk",
          "Cream",
          ...Array.from({ length: 20 }, (_, index) => `Packaging ${index}`),
        ].map(async (name) => {
          const result = await inventoryClient.CreateInventoryItem(id, {
            name,
            category: name.startsWith("Packaging") ? "Supplies" : "Dairy",
            displayUnit: "L",
            minimumStock: "0.1",
            initialStock: name === "Cream" ? 0 : "0.5",
            requestId: name,
            defaultSlotId: slot.data.id,
          });
          if (result.status !== "success") {
            throw new Error("Fixture creation failed");
          }
        })
      );
    });
    async function workflow(width) {
      await screen.setViewportSize({ width, height: 760 });
      await screen.goto(dashboard);
      await screen.locator("main h1").waitFor();
      const link = screen.locator('nav a[href="/app/inventory"]').first();
      if (!(await link.isVisible())) {
        await screen.keyboard.press("Control+b");
      }
      await screen.evaluate(async () => {
        const { inventoryClient } = await import(
          "/src/modules/inventory/inventory.client.ts"
        );
        const read = inventoryClient.ListInventoryItems;
        inventoryClient.ListInventoryItems = () =>
          new Promise((resolve) => {
            window.failInventoryRead = () =>
              resolve({
                status: "storageError",
              });
          });
        window.restoreInventoryRead = () => {
          inventoryClient.ListInventoryItems = read;
        };
      });
      await link.click();
      await screen.getByRole("columnheader", { name: "On hand" }).waitFor();
      await screen.locator("[data-slot=skeleton]").first().waitFor();
      await screen.getByPlaceholder("Search by name or category").waitFor();
      await screen.evaluate(() => window.failInventoryRead());
      const retry = screen.getByRole("button", { name: "Try again" });
      await retry.waitFor();
      await screen.evaluate(() => window.restoreInventoryRead());
      await retry.click();
      const row = screen.getByRole("row").filter({ has: milk });
      await row.getByText("0.5 L").waitFor();
      await row.getByText("500 ml").waitFor();
      await milk.waitFor();
      await tabs.first().press("ArrowRight");
      await tabs.nth(1).and(screen.locator(":focus")).waitFor();
      await screen.keyboard.press("Enter");
      await tabs.nth(1).press("ArrowRight");
      await tabs.nth(2).and(screen.locator(":focus")).waitFor();
      await screen.keyboard.press("Enter");
      await tabs.first().click();
      const search = screen.getByPlaceholder("Search by name or category");
      await search.fill("dairy");
      await screen.locator("select").selectOption("outOfStock");
      await milk.waitFor({ state: "hidden" });
      await screen.getByText("Cream", { exact: true }).waitFor();
      await search.fill("missing");
      await screen.getByText("No items match your filters.").waitFor();
      await clear.click();
      await milk.waitFor();
      await screen.reload();
      await milk.waitFor();
      const last = screen.getByRole("cell").last();
      await last.scrollIntoViewIfNeeded();
      if (
        !(await last.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return element.contains(
            document.elementFromPoint(
              rect.x + rect.width / 2,
              rect.y + rect.height / 2
            )
          );
        }))
      ) {
        throw new Error("Last cell unreachable");
      }
      await milk.waitFor();
      await screen.goBack();
      await screen.locator("main h1").waitFor();
    }
    await workflow(1280);
    await workflow(375);
    async function captureLanguage(language) {
      await screen.evaluate(
        (value) => localStorage.setItem("stockrilo-language-v1", value),
        language
      );
      await screen.goto(inventory);
      await milk.waitFor();
      async function captureTheme(colorScheme) {
        await screen.emulateMedia({ colorScheme });
        await screen.waitForFunction(
          ({ locale, dark }) =>
            document.documentElement.lang === locale &&
            document.documentElement.classList.contains("dark") === dark,
          { locale: language, dark: colorScheme === "dark" }
        );
        async function capture(width) {
          await screen.setViewportSize({ width, height: 760 });
          await screen.screenshot({
            path: `/tmp/stockrilo-inventory-${language}-${colorScheme}-${width}.png`,
            animations: "disabled",
          });
          if (
            await screen.evaluate(
              () => document.documentElement.scrollWidth > innerWidth
            )
          ) {
            throw new Error(`Page overflow at ${width}`);
          }
        }
        await capture(375);
        await capture(600);
        await capture(601);
        await capture(768);
        await capture(1280);
      }
      await captureTheme("light");
      await captureTheme("dark");
    }
    await captureLanguage("en");
    await captureLanguage("id");
  } finally {
    await context.close();
  }
}

const result = spawnSync([
  "playwright-cli",
  "-s=inventory",
  "run-code",
  verifyInventory.toString(),
]);
if (!result.success || result.stdout.toString().includes("### Error")) {
  throw new Error(result.stderr.toString() || result.stdout.toString());
}
