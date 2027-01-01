import { spawnSync } from "bun";

// Run bun scripts/setup-browser.js with Vite and Playwright CLI open on the app.
async function verifySetup(page) {
  const url = new URL("/setup", page.url()).href;
  const browser = page.context().browser();
  async function register(language, theme) {
    const context = await browser.newContext({ serviceWorkers: "block" });
    try {
      const tab = await context.newPage();
      tab.setDefaultTimeout(5000);
      const field = (name) => tab.locator(`[name="${name}"]`);
      const next = () => tab.locator('button[type="submit"]').click();
      const check = (condition, message) => {
        if (!condition) {
          throw new Error(message);
        }
      };
      async function checkPendingNavigation(method) {
        const originalUrl = tab.url();
        await tab.evaluate(async (name) => {
          // Match Vite's timestamped module URL so the form and test use the same client.
          const clientUrl = new URL(
            "/src/modules/users/users.client.ts",
            location.origin
          );
          const moduleUrl = performance
            .getEntriesByType("resource")
            .find((entry) => {
              const resource = new URL(entry.name);
              return (
                resource.origin === clientUrl.origin &&
                resource.pathname === clientUrl.pathname
              );
            });
          const { usersClient } = await import(
            moduleUrl?.name ?? clientUrl.href
          );
          const save = usersClient[name];
          usersClient[name] = async (...args) => {
            usersClient[name] = save;
            await new Promise((resolve) => {
              window.addEventListener("resume-save", resolve, { once: true });
              document.documentElement.dataset.savePending = "true";
            });
            delete document.documentElement.dataset.savePending;
            return usersClient[name](...args);
          };
        }, method);
        await next();
        const pending = tab.locator(
          'html[data-save-pending] form[aria-busy="true"]'
        );
        await pending.waitFor();
        async function stayOnPage(label, action) {
          const prompt = tab.waitForEvent("dialog").then(async (dialog) => {
            await dialog.dismiss();
            check(
              dialog.type() === "beforeunload",
              "Expected a navigation warning"
            );
          });
          await Promise.all([prompt, action()]).catch((error) => {
            throw new Error(`${label}: ${String(error)}`, { cause: error });
          });
          check(
            tab.url() === originalUrl && (await pending.isVisible()),
            "Pending save was interrupted"
          );
        }
        await stayOnPage("Reload", () => tab.evaluate(() => location.reload()));
        await stayOnPage("Home", () =>
          tab.locator('header a[href="/"]').click()
        );
        // Landing links load a new document. Recovery uses client-side routing.
        if (method === "CreateInitialOwner") {
          await stayOnPage("Back", () => tab.evaluate(() => history.back()));
        } else {
          // Wait for the router to undo Back before resuming the write.
          await tab.evaluate(() => {
            window.addEventListener(
              "popstate",
              () => {
                document.documentElement.dataset.backAttempted = "true";
              },
              { once: true }
            );
            history.back();
          });
          await tab.waitForFunction(
            (expected) =>
              location.href === expected &&
              document.documentElement.dataset.backAttempted === "true",
            originalUrl
          );
        }
        check(await pending.isVisible(), "Back interrupted the pending save");
        await tab.evaluate(() =>
          window.dispatchEvent(new Event("resume-save"))
        );
      }
      await tab.addInitScript(
        ([locale, mode]) => {
          if (!localStorage.getItem("stockrilo-language-v1")) {
            localStorage.setItem("stockrilo-language-v1", locale);
            localStorage.setItem("stockrilo-theme", mode);
          }
        },
        [language, theme]
      );
      const landing = new URL(language === "id" ? "/id/" : "/", url).href;
      await tab.goto(landing);
      const links = tab.locator('a[href^="/setup?lang="]');
      await links.first().waitFor();
      check((await links.count()) >= 2, "Missing setup links");
      if (theme === "light") {
        await links.first().click();
      } else {
        await links.last().click();
      }
      await field("fullName").waitFor();
      await tab.locator(`html.${theme}[lang="${language}"]`).waitFor();
      await tab.evaluate(() => document.fonts.ready);
      async function capture(width) {
        await tab.setViewportSize({ width, height: 720 });
        await field("fullName").focus();
        check(
          await tab.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
          ),
          "Setup overflow"
        );
        await tab.screenshot({
          path: `/tmp/setup-${language}-${theme}-${width}.png`,
          animations: "disabled",
        });
      }
      await capture(375);
      await capture(600);
      await capture(601);
      await capture(768);
      await capture(1280);
      if (theme === "dark") {
        await tab.setViewportSize({ width: 375, height: 580 });
      }
      const password = "Owner test password";
      await field("password").fill(password);
      await tab.reload();
      check(
        (await field("password").inputValue()) === "",
        "Password survived reload"
      );
      // Re-enter setup through the closing link after the reload.
      await tab.locator('header a[href="/"]').click();
      if (language === "id") {
        await tab.goto(landing);
      }
      await links.last().click();
      await field("fullName").waitFor();
      const messages = () =>
        tab.evaluate(async () => {
          const { resources } = await import("/src/i18n/catalogs.ts");
          return resources[document.documentElement.lang].translation.pages
            .setup;
        });
      async function expectError(control, message) {
        const alert = tab.getByRole("alert").filter({ hasText: message });
        await alert.waitFor();
        const id = await alert.getAttribute("id");
        const description = await control.getAttribute("aria-describedby");
        check(
          id &&
            description?.split(" ").includes(id) &&
            (await control.getAttribute("aria-invalid")) === "true",
          `Unlinked setup validation message: ${message}`
        );
      }
      async function expectValid(control) {
        check(
          (await control.getAttribute("aria-invalid")) !== "true" &&
            !(await control.getAttribute("aria-describedby")),
          "Valid setup field has a stale validation error"
        );
      }
      const focus = (name) =>
        tab.locator(`input[name="${name}"]:focus`).waitFor();
      const ownerMessages = await messages();
      await expectValid(field("fullName"));
      await field("confirm").press("Enter");
      await expectError(field("fullName"), ownerMessages.missingName);
      await expectError(field("username"), ownerMessages.invalidUsername);
      await expectError(field("password"), ownerMessages.shortPassword);
      await expectError(field("confirm"), ownerMessages.passwordMismatch);
      await focus("fullName");
      await field("fullName").fill("Taylor Test");
      await expectValid(field("fullName"));
      await field("username").fill("bad name");
      await expectError(field("username"), ownerMessages.invalidUsername);
      await field("username").fill("Taylor");
      await expectValid(field("username"));
      await field("password").fill(password);
      await expectValid(field("password"));
      await field("confirm").fill("incorrect");
      await next();
      await expectError(field("confirm"), ownerMessages.passwordMismatch);
      await focus("confirm");
      await field("confirm").fill(password);
      await expectValid(field("confirm"));
      await field("password").fill(`${password}!`);
      await expectError(field("confirm"), ownerMessages.passwordMismatch);
      await field("password").fill(password);
      await expectValid(field("confirm"));
      await next();
      const keypad = tab.getByRole("group", { name: "PIN" });
      async function enterPin(pin) {
        await keypad.getByRole("button").first().focus();
        await tab.keyboard.type(pin);
        await keypad.getByRole("button").last().click();
      }
      await enterPin("0000");
      await enterPin("1234");
      await expectError(keypad, ownerMessages.pinMismatch);
      await enterPin("0000");
      await expectValid(keypad);
      await enterPin("0000");
      await tab.locator("#currency").click();
      await tab.getByRole("option", { name: "(USD)" }).click();
      const selectedLanguage = language === "en" ? "id" : "en";
      await tab.locator("#language").click();
      await tab
        .getByRole("option", {
          name: new Intl.DisplayNames(selectedLanguage, {
            type: "language",
          }).of(selectedLanguage),
          exact: true,
        })
        .click();
      await next();
      await tab.locator(`html[lang="${selectedLanguage}"]`).waitFor();
      check(
        (await tab.evaluate(() =>
          localStorage.getItem("stockrilo-language-v1")
        )) === language,
        "Language saved before setup completed"
      );
      const businessMessages = await messages();
      await field("businessName").fill("  ");
      await next();
      await expectError(
        field("businessName"),
        businessMessages.missingBusiness
      );
      await focus("businessName");
      await field("businessName").fill("Test Shop");
      await expectValid(field("businessName"));
      await next();
      await field("taxRate").waitFor();
      await field("taxRate").fill("100.01");
      await next();
      await expectError(field("taxRate"), businessMessages.invalidRate);
      await focus("taxRate");
      await tab
        .getByRole("button", {
          name: selectedLanguage === "id" ? "Kembali" : "Back",
          exact: true,
        })
        .click();
      check(
        (await field("businessName").inputValue()) === "Test Shop",
        "Lost business draft"
      );
      await tab.getByRole("alert").waitFor({ state: "hidden" });
      await next();
      check(
        (await field("taxRate").inputValue()) === "100.01",
        "Lost tax draft"
      );
      await next();
      await expectError(field("taxRate"), businessMessages.invalidRate);
      await tab.locator("#taxEnabled").click();
      await tab
        .getByRole("option", { name: businessMessages.noTax, exact: true })
        .click();
      await field("taxRate").waitFor({ state: "hidden" });
      await next();
      await tab
        .getByRole("heading", { name: businessMessages.summary })
        .waitFor();
      await tab
        .getByRole("button", { name: businessMessages.back, exact: true })
        .click();
      await tab.locator("#taxEnabled").click();
      await tab
        .getByRole("option", { name: businessMessages.charge, exact: true })
        .click();
      check(
        (await field("taxRate").inputValue()) === "100.01",
        "Lost tax draft after toggling tax"
      );
      await field("taxRate").fill("12.5");
      await expectValid(field("taxRate"));
      await next();
      await tab
        .getByRole("button", { name: businessMessages.finish, exact: true })
        .waitFor();
      await checkPendingNavigation("CreateInitialOwner");
      const recovery = tab.locator("code");
      async function acknowledgeCode() {
        await recovery.waitFor();
        const code = await recovery.textContent();
        check(Boolean(code), "Missing recovery code");
        const savedCode = tab.getByRole("checkbox");
        const login = tab.locator('a[href="/login"]');
        check((await login.count()) === 0, "Can continue without saving code");
        await savedCode.check();
        await login.waitFor();
        await savedCode.uncheck();
        await login.waitFor({ state: "detached" });
        await savedCode.check();
        await login.waitFor();
        return code;
      }
      const initialCode = await acknowledgeCode();
      if (theme === "dark") {
        await tab.locator('a[href="/login"]').click();
      } else {
        await tab.reload();
      }
      await tab.waitForURL("**/login");
      await recovery.waitFor({ state: "detached" });
      await tab.locator(`html[lang="${selectedLanguage}"]`).waitFor();
      const saved = await tab.evaluate(async () => {
        const { usersClient } = await import(
          "/src/modules/users/users.client.ts"
        );
        const { settingsClient } = await import(
          "/src/modules/settings/settings.client.ts"
        );
        const owner = await usersClient.FindByUsername("taylor");
        const settings = await settingsClient.GetSettings();
        return (
          owner?.hasPin &&
          owner.role === "owner" &&
          settings?.businessName === "Test Shop" &&
          settings.currency === "USD" &&
          settings.taxRate === 12.5
        );
      });
      check(
        saved && !(await recovery.isVisible()),
        "Invalid setup after reload"
      );
      await tab.locator('a[href="/forgot-password"]').click();
      await field("recoveryCode").waitFor();
      await field("username").fill("Taylor");
      await field("recoveryCode").fill("incorrect");
      await next();
      await tab.getByRole("alert").waitFor();
      check(
        (await field("password").count()) === 0,
        "Invalid code advanced reset"
      );
      await field("recoveryCode").fill(initialCode);
      await next();
      await field("password").fill("Discarded draft");
      await tab
        .getByRole("button", { name: businessMessages.back, exact: true })
        .click();
      check(
        (await field("username").inputValue()) === "Taylor" &&
          (await field("recoveryCode").inputValue()) === "",
        "Back must retain only the account name"
      );
      await field("recoveryCode").fill(initialCode);
      await next();
      check(
        (await field("password").inputValue()) === "",
        "Password draft survived Back"
      );
      const replacement = "Replacement password";
      await field("password").fill(replacement);
      await field("confirm").fill("Mismatch");
      await next();
      await expectError(field("confirm"), businessMessages.passwordMismatch);
      await field("confirm").fill(replacement);
      await checkPendingNavigation("ResetPassword");
      const replacementCode = await acknowledgeCode();
      check(replacementCode !== initialCode, "Recovery code was reused");
      await tab.locator('a[href="/login"]').click();
      await tab.waitForURL("**/login");
      await field("username").fill("Taylor");
      await field("password").fill(replacement);
      await next();
      await tab.waitForURL("**/app");
    } catch (error) {
      const [active] = context.pages();
      const stage = await active
        ?.locator("h2")
        .first()
        .textContent({ timeout: 1000 })
        .catch(() => null);
      const message = await active
        ?.getByRole("alert")
        .first()
        .textContent({ timeout: 1000 })
        .catch(() => null);
      throw new Error(
        `${language} ${theme}: ${stage} ${message ?? ""} ${String(error)}`,
        { cause: error }
      );
    } finally {
      await context.close();
    }
  }
  await register("en", "light");
  await register("en", "dark");
  await register("id", "light");
  await register("id", "dark");
}

const result = spawnSync([
  "playwright-cli",
  "run-code",
  verifySetup.toString(),
]);
if (!result.success || result.stdout.toString().includes("### Error")) {
  throw new Error(result.stderr.toString() || result.stdout.toString());
}
