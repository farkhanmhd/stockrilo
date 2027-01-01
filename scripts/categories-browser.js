import { spawnSync } from "bun";

// See categories-browser.md for the local session and visual comparison steps.
async function suite(page) {
  const origin = "http://localhost:5173";
  async function eachWidth(captureAtWidth) {
    await captureAtWidth(375);
    await captureAtWidth(600);
    await captureAtWidth(601);
    await captureAtWidth(768);
    await captureAtWidth(1280);
  }
  const height = 800;
  const longName = "Kopi".repeat(20);
  const finalName = "Last category";

  function check(value, reason) {
    if (!value) {
      throw new Error(reason);
    }
  }

  async function signIn(tab, language, theme) {
    await tab.goto(origin);
    await tab.evaluate(
      async ([locale, mode]) => {
        localStorage.setItem("stockrilo-language-v1", locale);
        localStorage.setItem("stockrilo-theme", mode);
        const { usersClient } = await import(
          "/src/modules/users/users.client.ts"
        );
        const { authClient } = await import("/src/modules/auth/auth.client.ts");
        const owner = {
          fullName: "Category Owner",
          username: "owner",
          password: "Categories test password",
          pin: "1234",
        };
        if (
          (await usersClient.CreateInitialOwner(owner)).status !== "created" ||
          !(await authClient.Login(owner.username, owner.password))
        ) {
          throw new Error("Failed to initialize test owner");
        }
      },
      [language, theme]
    );
  }

  async function scenario(language, theme, width) {
    const context = await page
      .context()
      .browser()
      .newContext({
        reducedMotion: "reduce",
        serviceWorkers: "block",
        viewport: { width: width ?? 1280, height },
      });
    context.setDefaultTimeout(7000);
    const tab = await context.newPage();
    const errors = [];
    tab.on("pageerror", (error) => errors.push(error.message));
    const main = tab.locator("main");
    const input = main.getByRole("textbox");
    const dialog = tab.getByRole("alertdialog");
    const button = (scope, name) =>
      scope.getByRole("button", { name, exact: true });
    const action = (name) => button(main, name);
    const item = (name) => main.getByText(name, { exact: true });
    const focused = (control) => control.and(tab.locator(":focus")).waitFor();

    async function create(name) {
      await input.fill(name);
      await input.press("Enter");
      await item(name.trim()).waitFor();
      await focused(input);
      check(
        (await input.inputValue()) === "",
        "Successful submission did not reset the field"
      );
    }

    async function verifyWorkflow() {
      await tab.goto(`${origin}/app`);
      if (width === 375) {
        await action("More").click();
      }
      const categoriesLink = tab.getByRole("link", {
        name: "Categories",
        exact: true,
      });
      await categoriesLink.waitFor();
      // Simulate unavailable category storage, even when Vite versions module URLs.
      await tab.evaluate(() => {
        const { index } = IDBObjectStore.prototype;
        IDBObjectStore.prototype.index = function readIndex(name) {
          if (this.name === "categories") {
            throw new Error("Simulated read failure");
          }
          return index.call(this, name);
        };
        window.restoreListing = () => {
          IDBObjectStore.prototype.index = index;
        };
      });
      await categoriesLink.click();
      await tab.waitForURL("**/app/categories");
      await main.getByRole("textbox", { name: "Category name" }).waitFor();
      await action("Try again").waitFor();
      check(
        (await input.isDisabled()) &&
          (await action("Add category").isDisabled()),
        "Editing enabled after failed read"
      );
      await tab.evaluate(() => window.restoreListing());
      await action("Try again").click();
      await item("No categories yet").waitFor();
      await context.setOffline(true);
      async function verifyInvalidName(invalid) {
        await input.fill(invalid);
        await action("Add category").click();
        await main.getByRole("alert").waitFor();
        await focused(input);
        check((await input.inputValue()) === invalid, "Invalid draft changed");
        await item("No categories yet").waitFor();
        await input.fill("Tea");
        await main.getByRole("alert").waitFor({ state: "hidden" });
      }
      await verifyInvalidName("");
      await verifyInvalidName("   ");
      await create("  Tea  ");
      await item("0 products").waitFor();
      const up = action("Move Tea up");
      const down = action("Move Tea down");
      check(
        (await up.isDisabled()) && (await down.isDisabled()),
        "Single category can move"
      );
      await input.fill("Coffee");
      await action("Add category").click();
      await item("Coffee").waitFor();
      await focused(input);
      await action("Active — Hide Tea").press("Enter");
      await focused(action("Hidden — Show Tea"));
      await input.fill("  tEa ");
      await input.press("Enter");
      await main.getByRole("alert").waitFor();
      check(
        (await input.inputValue()) === "  tEa ",
        "Failed submission discarded the draft"
      );
      const duplicate = main.getByRole("alert");
      const errorId = await duplicate.getAttribute("id");
      check(
        errorId &&
          (await input.getAttribute("aria-invalid")) === "true" &&
          (await input.getAttribute("aria-describedby")) === errorId,
        "Duplicate name did not mark the input invalid and link the error"
      );
      await input.fill("Mint");
      await duplicate.waitFor({ state: "hidden" });
      check(
        (await input.getAttribute("aria-invalid")) === "false" &&
          !(await input.getAttribute("aria-describedby")),
        "Editing the duplicate did not clear the invalid state"
      );
      await input.fill("");
      await down.press("Enter");
      await up.and(tab.locator(":enabled")).waitFor();
      await focused(up);
      check(await down.isDisabled(), "Last category can move down");
      await context.setOffline(false);
      await tab.reload();
      await action("Hidden — Show Tea").waitFor();
      await item("Total (2)").waitFor();
      check(
        (await action("Move Coffee up").isDisabled()) &&
          (await down.isDisabled()),
        "Order lost on reload"
      );
      await up.press("Enter");
      await down.and(tab.locator(":enabled")).waitFor();
      await focused(down);
      await action("Hidden — Show Tea").click();
      await action("Active — Hide Tea").waitFor();
      const remove = action("Delete Tea");
      await tab.evaluate(async () => {
        const { db } = await import("/src/db/database.ts");
        const tea = await db.table("categories").get({ normalizedName: "TEA" });
        await db
          .table("products")
          .add({ id: "test-product", categoryId: tea.id });
      });
      await item("1 product").waitFor();
      const hide = action("Active — Hide Tea");
      check(await hide.isDisabled(), "An in-use category can be hidden");
      check(await remove.isDisabled(), "An in-use category can be deleted");
      check(
        await action("Delete Coffee").isEnabled(),
        "Unrelated category blocked"
      );
      await tab.evaluate(async () => {
        const { db } = await import("/src/db/database.ts");
        await db.table("products").delete("test-product");
      });
      await remove.and(tab.locator(":enabled")).waitFor();
      check(await hide.isEnabled(), "Empty category remains protected");
      await remove.press("Enter");
      await dialog.getByText("Tea", { exact: false }).waitFor();
      await tab.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await focused(remove);
      await remove.click();
      await button(dialog, "Cancel").click();
      await dialog.waitFor({ state: "hidden" });
      await item("Tea").waitFor();
      await tab.evaluate(() => {
        const removeRecord = IDBObjectStore.prototype.delete;
        IDBObjectStore.prototype.delete = function deleteRecord(key) {
          if (this.name === "categories") {
            IDBObjectStore.prototype.delete = removeRecord;
            throw new Error("Simulated delete failure");
          }
          return removeRecord.call(this, key);
        };
      });
      async function confirmDeletion(name) {
        await action(`Delete ${name}`).click();
        await button(dialog, "Delete").click();
        if (name === "Tea") {
          await dialog.getByRole("alert").waitFor();
          check(
            await item(name).isVisible(),
            "Failed deletion removed the category"
          );
          await button(dialog, "Delete").click();
        }
        await item(name).waitFor({ state: "hidden" });
        await focused(input);
      }
      await confirmDeletion("Tea");
      await confirmDeletion("Coffee");
      await item("No categories yet").waitFor();
      await input.fill("Cocoa");
      await input.evaluate((field) => {
        field.form.requestSubmit();
        field.form.requestSubmit();
      });
      await item("Cocoa").waitFor();
      await focused(input);
      check(
        !(await main.getByRole("alert").isVisible()),
        "Rapid submit created an error"
      );
      await tab.goBack();
      await tab.waitForURL("**/app");
      await tab.goForward();
      await item("Total (1)").waitFor();
      await item("Cocoa").waitFor();
      await tab.reload();
      await item("Cocoa").waitFor();
      await item("Total (1)").waitFor();
    }

    async function capture(size, step) {
      const scope = step === "dialog" ? dialog : main;
      const fits = await scope.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return (
          box.left >= -1 &&
          box.right <= innerWidth + 1 &&
          box.top >= -1 &&
          box.bottom <= innerHeight + 1 &&
          [
            element,
            ...element.querySelectorAll(
              "li,button,form,[data-slot=scroll-area-viewport]"
            ),
          ].every((node) => node.scrollWidth <= node.clientWidth + 1)
        );
      });
      check(fits, `Overflow in ${language} ${theme} ${size} ${step}`);
      await tab.screenshot({
        path: `/tmp/categories-${step}-${language}-${theme}-${size}.png`,
        animations: "disabled",
      });
    }

    async function visuals() {
      await tab.goto(`${origin}/app/categories`);
      await tab.locator(`html.${theme}[lang="${language}"]`).waitFor();
      await item(
        language === "en" ? "No categories yet" : "Belum ada kategori"
      ).waitFor();
      await tab.evaluate(() => document.fonts.ready);
      await eachWidth(async (size) => {
        await tab.setViewportSize({ width: size, height });
        await input.focus();
        await focused(input);
        await capture(size, "empty");
      });
      await tab.evaluate(
        async (names) => {
          const { authClient } = await import(
            "/src/modules/auth/auth.client.ts"
          );
          const { categoriesClient } = await import(
            "/src/modules/categories/categories.client.ts"
          );
          const id = await authClient.GetActiveSessionId();
          await Promise.all(
            names.map((name) => categoriesClient.CreateCategory(id, name))
          );
        },
        [
          longName,
          ...Array.from({ length: 18 }, (_, i) => `Category ${i + 1}`),
          finalName,
        ]
      );
      const firstRow = main.locator("li").filter({ hasText: longName });
      const lastRow = main.locator("li").filter({ hasText: finalName });
      await lastRow.waitFor();
      await eachWidth(async (size) => {
        await tab.setViewportSize({ width: size, height });
        await input.scrollIntoViewIfNeeded();
        await input.focus();
        await focused(input);
        await capture(size, "list");
        await firstRow.getByRole("button").last().click();
        await dialog.waitFor();
        await capture(size, "dialog");
        await tab.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
        await lastRow.scrollIntoViewIfNeeded();
        const last = lastRow.getByRole("button").last();
        await last.focus();
        await last.click({ trial: true });
        await capture(size, "last");
      });
    }

    try {
      await signIn(tab, language, theme);
      if (width) {
        await verifyWorkflow();
      } else {
        await visuals();
      }
      check(errors.length === 0, errors.join("\n"));
    } catch (error) {
      await tab.screenshot({
        path: `/tmp/categories-failed-${language}-${theme}-${width}.png`,
      });
      throw error;
    } finally {
      await context.close();
    }
  }

  await scenario("en", "light", 375);
  await scenario("en", "light", 1280);
  const outcomes = await Promise.allSettled(
    ["en", "id"].flatMap((language) =>
      ["light", "dark"].map((theme) => scenario(language, theme))
    )
  );
  for (const outcome of outcomes) {
    if (outcome.status === "rejected") {
      throw outcome.reason;
    }
  }
  return "Categories passed desktop and mobile workflows and 80 visual captures.";
}
const result = spawnSync([
  "playwright-cli",
  "-s=categories",
  "run-code",
  suite.toString(),
]);
const [report] = result.stdout.toString().split("### Ran Playwright code");
if (
  !result.success ||
  report.includes("### Error") ||
  !report.includes("### Result")
) {
  throw new Error(result.stderr.toString() || report || "Browser suite failed");
}
console.log(report);
