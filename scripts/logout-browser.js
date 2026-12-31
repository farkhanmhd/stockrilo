import { spawnSync } from "bun";

// Run bun scripts/logout-browser.js with Vite and a Playwright CLI session open on the app.
async function verifyLogout(page) {
  const browser = page.context().browser();
  const url = (path) => new URL(path, page.url()).href;
  async function scenario(language, theme) {
    const context = await browser.newContext({ serviceWorkers: "block" });
    context.setDefaultTimeout(6000);
    try {
      const tab = await context.newPage();
      await tab.goto(url("/"));
      const password = "Logout test password";
      await tab.evaluate(
        async ([locale, mode, credential]) => {
          localStorage.setItem("stockrilo-language-v1", locale);
          localStorage.setItem("stockrilo-theme", mode);
          const { usersClient } = await import(
            "/src/modules/users/users.client.ts"
          );
          const result = await usersClient.CreateInitialOwner(
            {
              fullName: "Logout Owner",
              username: "owner",
              password: credential,
              pin: "0000",
            },
            { businessName: "Test Store" }
          );
          if (result.status !== "created") {
            throw new Error("Failed to seed owner");
          }
          localStorage.setItem("stockrilo-session-v1", "obsolete");
        },
        [language, theme, password]
      );
      const username = tab.locator('input[name="username"]');
      const secret = tab.locator('input[name="password"]');
      const login = async (value) => {
        await username.fill("owner");
        await secret.fill(value);
        await tab.locator('form button[type="submit"]').click();
      };
      const storedSession = (screen) =>
        screen.evaluate(
          async ([locale, mode]) => {
            if (localStorage.getItem("stockrilo-session-v1") !== null) {
              throw new Error("Legacy session storage is still in use");
            }
            if (
              localStorage.getItem("stockrilo-language-v1") !== locale ||
              localStorage.getItem("stockrilo-theme") !== mode
            ) {
              throw new Error("Session migration changed local preferences");
            }
            const { db } = await import("/src/db/database.ts");
            const sessions = await db.sessions.toArray();
            if (sessions.length > 1) {
              throw new Error("Multiple active sessions");
            }
            return sessions[0]?.id;
          },
          [language, theme]
        );
      const signedOut = async (screen) => {
        await screen.waitForURL("**/login");
        await screen.locator('input[name="username"]').waitFor();
        if ((await storedSession(screen)) !== undefined) {
          throw new Error("Signed-out browser retained a session in IndexedDB");
        }
        if (
          await screen.evaluate(async () => {
            const { authClient } = await import(
              "/src/modules/auth/auth.client.ts"
            );
            return Boolean(await authClient.GetSession());
          })
        ) {
          throw new Error("Session survived logout");
        }
      };
      await tab.goto(url("/app"));
      await signedOut(tab);
      await tab.locator(`html.${theme}[lang="${language}"]`).waitFor();
      await tab.evaluate(() => document.fonts.ready);
      async function capture(width) {
        await tab.setViewportSize({ width, height: 720 });
        await username.focus();
        if (
          await tab.evaluate(
            () => document.documentElement.scrollWidth > innerWidth
          )
        ) {
          throw new Error("Login overflow");
        }
        await tab.screenshot({
          path: `/tmp/login-${language}-${theme}-${width}.png`,
          animations: "disabled",
        });
      }
      await capture(375);
      await capture(600);
      await capture(601);
      await capture(768);
      await capture(1280);
      const mobile = theme === "dark";
      if (mobile) {
        await tab.setViewportSize({ width: 375, height: 580 });
      }
      const messages = await tab.evaluate(async (locale) => {
        const { resources } = await import("/src/i18n/catalogs.ts");
        return resources[locale].translation.pages.login;
      }, language);
      async function expectFieldError(field, message) {
        const alert = tab.getByRole("alert").filter({ hasText: message });
        await alert.waitFor();
        const errorId = await alert.getAttribute("id");
        const description = await field.getAttribute("aria-describedby");
        if (
          !(errorId && description?.split(" ").includes(errorId)) ||
          (await field.getAttribute("aria-invalid")) !== "true"
        ) {
          throw new Error(`Unlinked login validation message: ${message}`);
        }
      }
      async function expectValid(field) {
        if (
          (await field.getAttribute("aria-invalid")) === "true" ||
          (await field.getAttribute("aria-describedby"))
        ) {
          throw new Error("Unexpected validation state on valid login field");
        }
      }
      await expectValid(username);
      await expectValid(secret);
      await secret.press("Enter");
      await expectFieldError(username, messages.usernameRequired);
      await expectFieldError(secret, messages.passwordRequired);
      await tab.locator('input[name="username"]:focus').waitFor();
      await username.fill("bad name");
      await expectFieldError(username, messages.invalidUsername);
      await username.fill("owner");
      await expectValid(username);
      await username.press("Enter");
      await tab.locator('input[name="password"]:focus').waitFor();
      await expectFieldError(secret, messages.passwordRequired);
      await signedOut(tab);
      await secret.fill(password);
      await expectValid(secret);
      await tab.getByRole("alert").waitFor({ state: "hidden" });
      await login(password);
      await tab.waitForURL("**/app");
      const sessionId = await storedSession(tab);
      if (!sessionId) {
        throw new Error("Login did not persist a session in IndexedDB");
      }
      await tab.goto(url("/app/profile"));
      const other = await context.newPage();
      await other.goto(url("/settings/tax"));
      await other.locator("#tax-rate").waitFor();
      const id = language === "id";
      const logout = id ? "Keluar" : "Log out";
      const dialog = tab.getByRole("alertdialog");
      const open = async () => {
        if (mobile) {
          await tab
            .getByRole("button", { name: id ? "Lainnya" : "More", exact: true })
            .click();
        }
        await tab
          .getByRole("button", { name: "Logout Owner", exact: true })
          .click();
        await tab.getByRole("menuitem", { name: logout }).click();
        await dialog.waitFor();
      };
      await open();
      await dialog
        .getByRole("button", { name: id ? "Batal" : "Cancel" })
        .click();
      await dialog.waitFor({ state: "hidden" });
      await tab.reload();
      await tab.waitForURL("**/app/profile");
      await open();
      if ((await storedSession(tab)) !== sessionId) {
        throw new Error("Cancel and reload changed the active session");
      }
      await dialog.getByRole("button", { name: logout }).click();
      await signedOut(tab);
      await signedOut(other);
      await tab.goBack();
      await signedOut(tab);
      await tab.reload();
      await signedOut(tab);
      await tab.goto(url("/settings"));
      await signedOut(tab);
      await login("incorrect password");
      await tab
        .getByRole("alert")
        .filter({ hasText: messages.invalid })
        .waitFor();
      await signedOut(tab);
      await secret.fill(password);
      await tab.getByRole("alert").waitFor({ state: "hidden" });
      await login(password);
      await tab.waitForURL("**/app");
      const preserved = await tab.evaluate(async () => {
        const { settingsClient } = await import(
          "/src/modules/settings/settings.client.ts"
        );
        return (
          (await settingsClient.GetSettings())?.businessName === "Test Store"
        );
      });
      if (!preserved) {
        throw new Error("Logout changed business settings");
      }
    } finally {
      await context.close();
    }
  }
  await scenario("en", "light");
  await scenario("en", "dark");
  await scenario("id", "light");
  await scenario("id", "dark");
}
const result = spawnSync([
  "playwright-cli",
  "run-code",
  verifyLogout.toString(),
]);
if (!result.success || result.stdout.toString().includes("### Error")) {
  throw new Error(result.stderr.toString() || result.stdout.toString());
}
