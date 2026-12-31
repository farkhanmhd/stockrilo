import { spawnSync } from "bun";

// With Vite running, open playwright-cli -s=profile open --browser=chromium,
// then run bun scripts/profile-browser.js. Screenshots go to /tmp/profile-*.png.
async function suite(page) {
  async function scenario(language, theme, functional) {
    const context = await page.context().browser().newContext({
      serviceWorkers: "block",
      reducedMotion: "reduce",
    });
    context.setDefaultTimeout(6000);
    const origin = "http://localhost:5173";
    const password = "Profile test password";
    const replacement = "  abcdefgh  ";
    const pin = "0123";
    const owner = "Profile Owner";
    function check(ok, message) {
      if (!ok) {
        throw new Error(message);
      }
    }
    const tab = await context.newPage();
    try {
      const errors = [];
      tab.on("pageerror", (error) => errors.push(error.message));
      await tab.goto(origin);
      const messages = await tab.evaluate(
        async ([locale, mode, credentials]) => {
          localStorage.setItem("stockrilo-language-v1", locale);
          localStorage.setItem("stockrilo-theme", mode);
          const { usersClient } = await import(
            "/src/modules/users/users.client.ts"
          );
          const { authClient } = await import(
            "/src/modules/auth/auth.client.ts"
          );
          const { resources } = await import("/src/i18n/catalogs.ts");
          const result = await usersClient.CreateInitialOwner(credentials);
          if (
            result.status !== "created" ||
            !(await authClient.Login(
              credentials.username,
              credentials.password
            ))
          ) {
            throw new Error("Could not sign in for Profile tests");
          }
          return resources[locale].translation;
        },
        [language, theme, { fullName: owner, username: "owner", password, pin }]
      );
      const { profile, setup } = messages.pages;
      const { sidebar } = messages.layouts;
      const { auth } = messages.components;
      const main = tab.locator("main");
      const dialog = tab.getByRole("alertdialog");
      const button = (scope, name) =>
        scope.getByRole("button", { name, exact: true });
      const input = (scope, name) => scope.locator(`input[name="${name}"]`);
      const fullName = input(main, "fullName");
      const username = input(main, "username");
      const save = button(main, profile.account.save);
      const changePassword = button(main, profile.password.action);
      const changePin = button(main, profile.pin.action);
      const current = input(dialog, "currentPassword");
      const next = input(dialog, "newPassword");
      const confirm = input(dialog, "confirmPassword");
      const proceed = button(dialog, auth.continue);
      const approve = button(dialog, profile.password.approval.confirm);
      const update = button(dialog, profile.pin.update);
      const cancel = button(dialog, messages.common.cancel);
      const accountIdle = main
        .locator('[aria-busy="false"]')
        .filter({ has: input(tab, "username") });
      const enterPin = async (scope, value) => {
        await button(scope, "1").focus();
        await tab.keyboard.type(value);
      };
      const expectError = async (scope, message) => {
        await scope.getByRole("alert").filter({ hasText: message }).waitFor();
      };
      const focused = async (target) => {
        await target.and(tab.locator(":focus")).waitFor();
      };
      async function closed(trigger) {
        await dialog.waitFor({ state: "hidden" });
        await focused(trigger);
      }
      async function open(trigger) {
        await trigger.click({ position: { x: 10, y: 20 } });
        await dialog.waitFor();
      }
      async function fillPassword(old, value, repeat = value) {
        await current.fill(old);
        await next.fill(value);
        await confirm.fill(repeat);
        await proceed.click();
      }
      async function submit(value, action = proceed) {
        check(await action.isDisabled(), "Incomplete PIN enabled submission");
        await enterPin(dialog, value);
        await action.click();
      }
      async function description(text) {
        await dialog
          .locator('[data-slot="alert-dialog-description"]')
          .filter({ hasText: text })
          .waitFor();
        await focused(button(dialog, "1"));
      }
      async function navigate() {
        await button(tab, owner).click();
        await tab.getByRole("menuitem", { name: sidebar.profile }).click();
        await tab.waitForURL("**/app/profile");
        await main
          .locator("header")
          .getByText(sidebar.profile, { exact: true })
          .waitFor();
        await fullName.waitFor();
      }
      async function navigation() {
        await tab.goto(`${origin}/app`);
        await tab
          .locator('[data-slot="sidebar"][data-state="expanded"]')
          .waitFor();
        await navigate();
        await username.fill("new-owner");
        await tab.evaluate(() => history.back());
        await cancel.click();
        await dialog.waitFor({ state: "hidden" });
        check(
          (await username.inputValue()) === "new-owner",
          "Navigation discarded a pending username"
        );
        await button(main, messages.common.cancel).click();
        await fullName.fill("");
        await expectError(main, setup.missingName);
        await tab.evaluate(() => history.back());
        await button(dialog, profile.account.discard).click();
        await tab.waitForURL("**/app");
        await tab.keyboard.press("Control+b");
        await tab
          .locator('[data-slot="sidebar"][data-state="collapsed"]')
          .waitFor();
        await navigate();
        check((await fullName.inputValue()) === owner, "Back retained a draft");
        await tab.goBack();
        await tab.waitForURL("**/app");
        await tab.setViewportSize({ width: 375, height: 540 });
        await button(main, messages.common.more).click();
        await navigate();
        await tab.goBack();
        await tab.waitForURL("**/app");
      }
      async function capture(width, step) {
        const scope = (await dialog.isVisible()) ? dialog : main;
        const fits = await scope.evaluate((element) => {
          const box = element.getBoundingClientRect();
          return (
            box.left >= -1 &&
            box.right <= innerWidth + 1 &&
            box.top >= -1 &&
            box.bottom <= innerHeight + 1 &&
            [
              ...element.querySelectorAll(
                'section,button,[data-slot="scroll-area-viewport"],[role="alert"]'
              ),
              element,
            ].every((node) => node.scrollWidth <= node.clientWidth + 1)
          );
        });
        check(fits, `Overflow at ${width} ${step}`);
        await tab.screenshot({
          path: `/tmp/profile-${language}-${theme}-${width}-${step}.png`,
          animations: "disabled",
        });
      }
      async function visuals(width) {
        await tab.setViewportSize({ width, height: width <= 601 ? 520 : 760 });
        await fullName.focus();
        await capture(width, "account");
        await username.fill("bad name");
        await main.getByRole("alert").waitFor();
        await capture(width, "invalid");
        await username.fill(" OWNER ");
        await accountIdle.waitFor();
        check(
          (await username.inputValue()) === "owner",
          "Username was not normalized"
        );
        await open(changePassword);
        await focused(current);
        await capture(width, "password");
        await proceed.click();
        await dialog.getByRole("alert").nth(2).waitFor();
        await focused(current);
        await capture(width, "required");
        await fillPassword(password, replacement);
        await description(profile.password.approval.description);
        await capture(width, "password-pin");
        await cancel.click();
        await closed(changePassword);
        await open(changePin);
        await description(profile.pin.current);
        await capture(width, "current");
        await submit(pin);
        await description(profile.pin.new);
        await capture(width, "new");
        await submit("0000");
        await description(profile.pin.confirm);
        await capture(width, "confirm");
        await cancel.click();
        await closed(changePin);
      }
      async function identity() {
        await username.fill(" OWNER ");
        await accountIdle.waitFor();
        check(
          !(await main.locator("fieldset").isVisible()),
          "Unchanged username requested approval"
        );
        await fullName.dispatchEvent("compositionstart");
        await fullName.fill("Composing");
        await tab.waitForTimeout(650);
        check(
          (await button(tab, owner).isVisible()) &&
            (await changePin.isDisabled()),
          "Identity saved during IME composition"
        );
        await fullName.dispatchEvent("compositionend");
        await fullName.fill("  Updated ");
        await accountIdle.waitFor();
        check(
          (await fullName.inputValue()) === "  Updated ",
          "Validation stripped whitespace while editing"
        );
        await fullName.press("End");
        await tab.keyboard.type("Owner  ");
        check(
          (await fullName.inputValue()) === "  Updated Owner  ",
          "Typing after a pause joined names"
        );
        await username.fill("invalid name");
        await username.fill("  UPDATED  ");
        check(
          (await changePassword.isDisabled()) && (await changePin.isDisabled()),
          "Credential workflow bypassed pending identity validation"
        );
        await button(tab, owner).waitFor();
        await accountIdle.waitFor();
        check(
          await button(tab, owner).isVisible(),
          "Profile persisted before explicit save"
        );
        await save.click();
        check(
          !(await main.locator("fieldset").isVisible()),
          "Account edits requested a PIN"
        );
        await button(tab, "Updated Owner").waitFor();
        await tab.reload();
        await button(tab, "Updated Owner").waitFor();
        check(
          (await username.inputValue()) === "updated" &&
            (await fullName.inputValue()) === "Updated Owner",
          "Saved identity did not survive reload"
        );
      }
      async function verifyCredentials() {
        await changePassword.press("Enter");
        await focused(current);
        await tab.keyboard.press("Shift+Tab");
        check(
          (await dialog.locator(":focus").count()) === 1,
          "Focus escaped dialog"
        );
        await tab.mouse.click(5, 5);
        await current.fill("discard");
        await button(dialog, auth.showPassword).first().click();
        check(
          (await dialog.locator('input[type="password"]').count()) === 2,
          "Visibility controls are coupled"
        );
        await tab.keyboard.press("Escape");
        await closed(changePassword);
        await open(changePassword);
        check(
          await dialog
            .locator("input")
            .evaluateAll(
              (inputs) =>
                inputs.length === 3 &&
                inputs.every((el) => el.type === "password" && !el.value)
            ),
          "Password draft survived dismissal"
        );
        await fillPassword(password, " 1234567 ", "different");
        await expectError(dialog, setup.shortPassword);
        await expectError(dialog, setup.passwordMismatch);
        await focused(next);
        await fillPassword("incorrect", replacement);
        await expectError(dialog, profile.errors.incorrectPassword);
        await focused(current);
        await fillPassword(password, replacement);
        await description(profile.password.approval.description);
        await submit("9999", approve);
        await expectError(dialog, auth.incorrect);
        // Hold one real write at the public client boundary so pending-state checks
        // don't depend on how quickly the browser hashes a password.
        await tab.evaluate(async () => {
          const { authClient } = await import(
            "/src/modules/auth/auth.client.ts"
          );
          const change = authClient.ChangePassword;
          authClient.ChangePassword = async (...args) => {
            authClient.ChangePassword = change;
            await new Promise((resolve) =>
              window.addEventListener("resume-profile-write", resolve, {
                once: true,
              })
            );
            return authClient.ChangePassword(...args);
          };
        });
        await submit(pin, approve);
        await dialog.locator('fieldset[aria-busy="true"]').waitFor();
        await tab.keyboard.press("Escape");
        check(
          (await approve.isDisabled()) && (await cancel.isDisabled()),
          "Pending password change can be dismissed or repeated"
        );
        await tab.evaluate(() =>
          window.dispatchEvent(new Event("resume-profile-write"))
        );
        await closed(changePassword);
        await open(changePin);
        await submit("9999");
        await expectError(dialog, auth.incorrect);
        await enterPin(dialog, "123");
        await tab.keyboard.press("Delete");
        await enterPin(dialog, "0124");
        await tab.keyboard.press("Backspace");
        check(await proceed.isDisabled(), "Backspace did not remove a digit");
        await tab.keyboard.press("3");
        await proceed.click();
        await description(profile.pin.new);
        await submit("0000");
        await description(profile.pin.confirm);
        await submit("9999", update);
        await expectError(dialog, setup.pinMismatch);
        await description(profile.pin.new);
        await submit("0000");
        await description(profile.pin.confirm);
        await submit("0000", update);
        await closed(changePin);
        await tab.reload();
        await open(changePin);
        await submit(pin);
        await expectError(dialog, auth.incorrect);
        await submit("0000");
        await description(profile.pin.new);
        await tab.keyboard.press("Escape");
        await closed(changePin);
      }
      async function session() {
        const other = await context.newPage();
        await other.goto(`${origin}/app`);
        await button(other, "Updated Owner").click();
        await other.getByRole("menuitem", { name: sidebar.logout }).click();
        await open(changePin);
        await enterPin(dialog, "00");
        await button(other.getByRole("alertdialog"), sidebar.logout).click();
        await tab.waitForURL("**/login");
        await other.waitForURL("**/login");
        await input(tab, "username").fill("updated");
        await input(tab, "password").fill(password);
        await input(tab, "password").press("Enter");
        await expectError(tab, messages.pages.login.invalid);
        await input(tab, "password").fill(replacement);
        await input(tab, "password").press("Enter");
        await tab.waitForURL("**/app");
        await button(tab, "Updated Owner").waitFor();
      }
      if (functional) {
        await navigation();
        await tab.setViewportSize({ width: 1280, height: 760 });
      }
      await tab.goto(`${origin}/app/profile`);
      await tab.locator(`html.${theme}[lang="${language}"]`).waitFor();
      await fullName.waitFor();
      await tab.evaluate(() => document.fonts.ready);
      check(
        (await main.locator("section > h2").count()) === 3,
        "Missing Profile groups"
      );
      check(
        (await main.getByText(sidebar.logout, { exact: true }).count()) === 0,
        "Profile contains logout"
      );
      if (functional) {
        await identity();
        await verifyCredentials();
        await session();
      } else {
        await visuals(375);
        await visuals(600);
        await visuals(601);
        await visuals(768);
        await visuals(1280);
      }
      check(errors.length === 0, errors.join("\n"));
    } catch (failure) {
      await tab.screenshot({
        path: `/tmp/profile-${language}-${theme}-failed.png`,
      });
      throw failure;
    } finally {
      await context.close();
    }
  }

  await scenario("en", "light", true);
  const outcomes = await Promise.allSettled([
    scenario("en", "light", false),
    scenario("en", "dark", false),
    scenario("id", "light", false),
    scenario("id", "dark", false),
  ]);
  for (const outcome of outcomes) {
    if (outcome.status === "rejected") {
      throw outcome.reason;
    }
  }
}
const result = spawnSync([
  "playwright-cli",
  "-s=profile",
  "run-code",
  suite.toString(),
]);
if (!result.success || result.stdout.toString().includes("### Error")) {
  throw new Error(result.stderr.toString() || result.stdout.toString());
}
