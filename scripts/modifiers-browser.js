import { spawnSync } from "bun";
import en from "../src/i18n/locales/en.json";
import id from "../src/i18n/locales/id.json";

// With Vite running, use playwright-cli -s=modifiers open --browser=chromium http://localhost:5173
// Run bun scripts/modifiers-browser.js and then playwright-cli -s=modifiers close.
async function suite(page, scenarios) {
  const origin = "http://localhost:5173";
  const library = `${origin}/app/modifiers`;
  function check(condition, reason) {
    if (!condition) {
      throw new Error(reason);
    }
  }
  async function signIn(tab, language) {
    await tab.goto(origin);
    await tab.evaluate(async (locale) => {
      localStorage.setItem("stockrilo-language-v1", locale);
      const { usersClient } = await import(
        "/src/modules/users/users.client.ts"
      );
      const { authClient } = await import("/src/modules/auth/auth.client.ts");
      const owner = {
        fullName: "Modifier Owner",
        username: "owner",
        password: "Modifier test password",
        pin: "1234",
      };
      if (
        (await usersClient.CreateInitialOwner(owner)).status !== "created" ||
        !(await authClient.Login(owner.username, owner.password))
      ) {
        throw new Error("Could not sign in test owner");
      }
    }, language);
  }

  async function scenario({
    language,
    width,
    labels,
    cancel,
    toast,
    more,
    modifiers,
  }) {
    const context = await page
      .context()
      .browser()
      .newContext({
        viewport: { width, height: 800 },
        colorScheme: language === "en" ? "dark" : "light",
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
    context.setDefaultTimeout(5000);
    const tab = await context.newPage();
    const errors = [];
    tab.on("pageerror", (error) => errors.push(error.message));
    const main = tab.locator("main");
    const text = (name) => main.getByText(name, { exact: true });
    const button = (name) => main.getByRole("button", { name, exact: true });
    const add = main.getByRole("link", { name: labels.newGroup });
    const nameField = main.getByRole("textbox", { name: labels.form.name });
    const search = main.getByRole("searchbox", { name: labels.search });
    const submit = button(labels.form.submit);
    const focused = (locator) =>
      locator.evaluate((element) => document.activeElement === element);

    async function openForm() {
      await add.press("Enter");
      await tab.waitForURL(`${library}/new`);
      await nameField.waitFor();
      check(await focused(nameField), "Name did not receive focus");
      check((await nameField.inputValue()) === "", "Draft retained");
      await button(labels.form.selection)
        .filter({ hasText: labels.multiple })
        .waitFor();
      await button(labels.form.requirement)
        .filter({ hasText: labels.optional })
        .waitFor();
    }
    async function visitLibrary(failRead = false) {
      await tab.goto(`${origin}/app/categories`);
      await main.getByRole("textbox").first().waitFor();
      if (failRead) {
        await tab.evaluate(() => {
          const { index } = IDBObjectStore.prototype;
          IDBObjectStore.prototype.index = function failOnce(key) {
            if (this.name === "modifierGroups") {
              IDBObjectStore.prototype.index = index;
              throw new Error("Simulated read failure");
            }
            return index.call(this, key);
          };
        });
      }
      if (width === 375) {
        await button(more).click();
      }
      await tab.getByRole("link", { name: modifiers, exact: true }).click();
      await search.waitFor();
    }
    async function checkDrafts() {
      await search.fill("size");
      await openForm();
      await nameField.fill("Discard");
      await button(cancel).click();
      await tab.waitForURL(library);
      check((await search.inputValue()) === "size", "Cancel lost search");
      check(await focused(add), "Cancel lost focus");
      await tab.goBack();
      await tab.waitForURL(`${origin}/app/categories`);
      await tab.goto(library);
      await text(labels.empty).waitFor();
      await openForm();
      await nameField.fill("Discard");
      await tab.goBack();
      await text(labels.empty).waitFor();
      await tab.goto(`${library}/new`);
      await nameField.fill("Discard direct entry");
      await button(cancel).click();
      await text(labels.empty).waitFor();
      await visitLibrary();
    }

    async function createSize() {
      await openForm();
      await nameField.fill("   ");
      await submit.click();
      await text(labels.form.invalid).waitFor();
      await nameField.fill("  Size  ");
      await tab.keyboard.press("Tab");
      await tab.keyboard.press("Enter");
      await tab
        .getByRole("menuitemradio", { name: labels.single })
        .press("Enter");
      await button(labels.form.selection)
        .filter({ hasText: labels.single })
        .waitFor();
      await tab.keyboard.press("Tab");
      await tab.keyboard.press("Enter");
      await tab
        .getByRole("menuitemradio", { name: labels.required })
        .press("Enter");
      await button(labels.form.requirement)
        .filter({ hasText: labels.required })
        .waitFor();
      await submit.dblclick();
      await tab.getByText(toast, { exact: true }).first().waitFor();
      await text(`${labels.single} · ${labels.required}`).waitFor();
      check(
        (await search.inputValue()) === "",
        "Creation lost new item behind filter"
      );
      await tab.goBack();
      await tab.waitForURL(`${origin}/app/categories`);
      await tab.goto(library);
      await text("Size").waitFor();
    }

    async function pendingNavigation() {
      await visitLibrary();
      await openForm();
      await nameField.fill("Sugar");
      await tab.evaluate(async () => {
        const { modifiersClient } = await import(
          "/src/modules/modifiers/modifiers.client.ts"
        );
        const create =
          modifiersClient.CreateModifierGroup.bind(modifiersClient);
        const release = Promise.withResolvers();
        window.releaseSave = release.resolve;
        window.saves = 0;
        modifiersClient.CreateModifierGroup = async (...args) => {
          window.saves += 1;
          await release.promise;
          return create(...args);
        };
      });
      await submit.click();
      await tab.waitForFunction(() => window.saves === 1);
      check(await submit.isDisabled(), "Save enabled while pending");
      check(await button(cancel).isDisabled(), "Cancel enabled while pending");
      await nameField.press("Enter");
      await tab.goBack();
      await search.waitFor();
      check(
        await tab.evaluate(() => window.saves === 1),
        "Pending action repeated"
      );
      await tab.evaluate(() => window.releaseSave());
      await text("Sugar").waitFor();
      await tab.reload();
      await text("Sugar").waitFor();
      check(tab.url() === library, "Save navigated after Back");
    }
    async function checkLibrary() {
      await search.fill("size");
      await openForm();
      await nameField.fill(" SIZE ");
      await submit.click();
      await text(labels.form.duplicate).waitFor();
      check(
        (await nameField.inputValue()) === " SIZE ",
        "Duplicate cleared the name"
      );
      await nameField.fill("Extras");
      await tab.evaluate(() => {
        const { add: write } = IDBObjectStore.prototype;
        IDBObjectStore.prototype.add = function failWrite(...args) {
          if (this.name === "modifierGroups") {
            IDBObjectStore.prototype.add = write;
            throw new Error("Simulated modifier write failure");
          }
          return write.apply(this, args);
        };
      });
      await submit.click();
      await text(labels.form.storageError).waitFor();
      check(
        (await nameField.inputValue()) === "Extras",
        "Failed write lost name"
      );
      await submit.click();
      await text("Extras").waitFor();
      await tab.reload();
      await text(`${labels.multiple} · ${labels.optional}`).waitFor();
      const rows = main.getByRole("listitem");
      check((await rows.count()) === 2, "Wrong group count");
      check(
        await rows.first().getByText("Size", { exact: true }).isVisible(),
        "Wrong creation order"
      );
      await search.fill("  xtRA ");
      await text("Size").waitFor({ state: "hidden" });
      check(await text("Extras").isVisible(), "Search lost match");
      await search.fill("missing");
      await text(labels.noResults).waitFor();
      await search.fill("");
      await text("Size").waitFor();
      check((await rows.count()) === 2, "Search did not reset");
    }
    try {
      await signIn(tab, language);
      await visitLibrary(true);
      await text(labels.loadError).waitFor();
      await button(labels.retry).click();
      await text(labels.empty).waitFor();
      await checkDrafts();
      await createSize();
      await checkLibrary();
      await pendingNavigation();
      check(!errors.length, errors.join("\n"));
    } catch (error) {
      throw new Error(
        `${width} ${tab.url()} ${error.message}\n${await main.ariaSnapshot()}\n${errors.join("\n")}`,
        { cause: error }
      );
    } finally {
      await context.close();
    }
  }
  await scenario(scenarios[0]);
  await scenario(scenarios[1]);
  return "Modifier groups passed desktop and mobile workflows.";
}
const cases = Object.entries({ en, id }).map(([language, messages]) => ({
  language,
  width: language === "en" ? 1280 : 375,
  labels: messages.pages.modifiers,
  cancel: messages.common.cancel,
  more: messages.common.more,
  modifiers: messages.layouts.sidebar.modifiers,
  toast: messages.components.actionFeedback.modifierGroupCreated,
}));
const result = spawnSync([
  "playwright-cli",
  "-s=modifiers",
  "run-code",
  `async page => (${suite.toString()})(page,${JSON.stringify(cases)})`,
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
