import { spawnSync } from "bun";

// Run bun scripts/auth-controls-browser.js with Vite and Playwright CLI open on the app.
async function verifyControls(page) {
  const { origin } = new URL(page.url());
  const context = await page
    .context()
    .browser()
    .newContext({ serviceWorkers: "block" });
  try {
    const tab = await context.newPage();
    tab.setDefaultTimeout(4000);
    await tab.route("**/src/main.tsx*", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: 'import "/scripts/auth-controls-fixture.tsx"',
      })
    );
    const group = tab.getByRole("group", { name: "PIN" });
    const keys = group.getByRole("button");
    const status = group.getByRole("status");
    const check = (value, message) => {
      if (!value) {
        throw new Error(message);
      }
    };
    const progress = (digits) =>
      group
        .getByRole("status", { name: `${digits} of 4 digits entered` })
        .waitFor();
    const finish = () =>
      tab.evaluate(() => window.dispatchEvent(new Event("finish")));
    const attempts = (number) =>
      tab.locator(`[data-attempts="${number}"]`).waitFor();
    const fields = tab.locator("input");
    const reveal = tab.locator("button").first();
    const masked = async () =>
      check(
        await fields.evaluateAll((inputs) =>
          inputs.every((input) => input.type === "password")
        ),
        "Unmasked field"
      );
    await tab.addInitScript(() =>
      localStorage.setItem(
        "stockrilo-language-v1",
        new URLSearchParams(location.search).get("language") ?? "en"
      )
    );
    async function capture(language, theme) {
      await tab.goto(`${origin}/?${theme}&language=${language}`);
      await group.waitFor();
      await tab.locator(`html[lang=${language}]`).waitFor();
      await tab.evaluate(() => document.fonts.ready);
      async function screenshot(width) {
        await tab.setViewportSize({ width, height: 720 });
        await keys.last().focus();
        check(
          await keys.evaluateAll((buttons) => {
            const boxes = buttons.map((button) =>
              button.getBoundingClientRect()
            );
            return (
              boxes.length === 12 &&
              boxes.every(
                (box, index) =>
                  box.x === boxes[index % 3].x &&
                  box.y === boxes[index - (index % 3)].y &&
                  box.height >= 48
              ) &&
              boxes[2].x > boxes[1].x &&
              boxes[3].y > boxes[0].y
            );
          }),
          "Expected four rows of three keypad buttons"
        );
        check(
          await tab.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
          ),
          "Horizontal overflow"
        );
        await tab.screenshot({
          path: `/tmp/auth${language}${theme}${width}.png`,
          animations: "disabled",
        });
      }
      await screenshot(375);
      await screenshot(600);
      await screenshot(601);
      await screenshot(768);
      await screenshot(1280);
    }
    await capture("id", "dark");
    await capture("id", "light");
    await capture("en", "dark");
    await capture("en", "light");
    await masked();
    await fields.first().fill("example");
    await reveal.click();
    check(
      await fields.first().evaluate((input) => input.matches(":focus")),
      "Password lost focus"
    );
    check(
      (await fields.first().getAttribute("type")) === "text" &&
        (await fields.last().getAttribute("type")) === "password",
      "Visibility leaked"
    );
    check((await fields.first().inputValue()) === "example", "Lost value");
    await fields.last().fill("1234");
    await tab.getByRole("button", { name: "Show recovery code" }).click();
    check(
      (await fields.last().getAttribute("type")) === "text",
      "Recovery toggle failed"
    );
    await attempts(0);
    await keys.first().click();
    await tab.keyboard.press("Backspace");
    await tab.keyboard.press("Backspace");
    await progress(0);
    await tab.keyboard.type("a90");
    await progress(2);
    await tab.keyboard.press("Delete");
    await progress(0);
    await keys.first().click();
    await group.getByRole("button", { name: "Clear PIN" }).click();
    await progress(0);
    await tab.keyboard.type("9999");
    await attempts(1);
    await masked();
    check(await keys.first().isDisabled(), "Pending input enabled");
    await tab.keyboard.type("0123");
    await attempts(1);
    await finish();
    await group.getByRole("alert").waitFor();
    await tab.keyboard.type("0123");
    await attempts(2);
    await finish();
    await group.getByRole("alert").waitFor({ state: "hidden" });
    await group.locator("button:enabled").first().waitFor();
    await progress(0);
    await reveal.click();
    await keys.first().click();
    await progress(1);
    await tab.reload();
    await group.waitFor();
    await progress(0);
    await masked();
    check(
      (await fields.first().inputValue()) === "" &&
        (await fields.last().inputValue()) === "",
      "Fields persisted"
    );
    await keys.first().focus();
    await tab.keyboard.type("8888");
    await group
      .getByRole("alert")
      .filter({ hasText: "Could not check the PIN" })
      .waitFor();
    await progress(0);
    await tab.keyboard.type("0123");
    await attempts(2);
    await finish();
    await progress(0);
    await tab.goto(`${origin}/?manual`);
    const submit = keys.last();
    await submit.waitFor();
    check(await submit.isDisabled(), "Empty PIN accepted");
    await keys.first().focus();
    await tab.keyboard.type("012");
    check(await submit.isDisabled(), "Partial PIN accepted");
    await tab.keyboard.type("34");
    await attempts(0);
    await submit.click();
    await attempts(1);
    check(await submit.isDisabled(), "Duplicate submission enabled");
    await finish();
    await group.locator("button:enabled").first().waitFor();
    check(
      (await status.isVisible()) &&
        !(await group.getByRole("alert").isVisible()),
      "Manual entry failed"
    );
  } finally {
    await context.close();
  }
}
const result = spawnSync([
  "playwright-cli",
  "run-code",
  verifyControls.toString(),
]);
if (!result.success || result.stdout.toString().includes("### Error")) {
  throw new Error(result.stderr.toString() || result.stdout.toString());
}
