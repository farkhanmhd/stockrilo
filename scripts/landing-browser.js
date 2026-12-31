import { resolve } from "node:path";
import { spawnSync } from "bun";
import { loadEnv } from "vite";

// Run bun run build, open http://localhost:5173 in Playwright CLI, then run
// bun scripts/landing-browser.js [session-name]. Requests use only the local build.
async function verifyLanding(page, dist, assetPath, site) {
  const origin = "http://localhost:5173";
  const context = await page
    .context()
    .browser()
    .newContext({ timezoneId: "UTC" });
  const failures = [];
  try {
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) {
        return route.abort();
      }
      const { pathname } = url;
      if (pathname === "/id") {
        return route.fulfill({ path: `${dist}/id/index.html` });
      }
      if (pathname === "/" || pathname === "/id/") {
        return route.fulfill({ path: `${dist}${pathname}index.html` });
      }
      if (pathname === "/setup") {
        return route.fulfill({ path: `${dist}/app.html` });
      }
      if (assetPath.test(pathname)) {
        return route.fulfill({ path: dist + pathname });
      }
      return route.abort();
    });
    const screen = await context.newPage();
    screen.setDefaultTimeout(5000);
    screen.on("pageerror", (error) => failures.push(error.message));
    screen.on("console", (message) => {
      if (message.type() === "error") {
        failures.push(message.text());
      }
    });
    await screen.addInitScript(() => {
      document.addEventListener("readystatechange", () => {
        if (document.readyState === "interactive") {
          window.initialLanding = {
            heading: document.querySelector("h1"),
            price: document.querySelector("#demo li p")?.textContent,
            setup: document.querySelectorAll('a[href^="/setup"]').length,
            copyright: document.querySelector("footer")?.textContent,
          };
        }
      });
    });
    const year = new Date().getFullYear() + 2;
    await screen.clock.setFixedTime(new Date(`${year}-07-01T12:00:00Z`));
    async function verifyLocale(path, price) {
      await screen.goto(origin + path);
      await screen.locator('header a[href^="/setup"]').waitFor();
      const result = await screen.evaluate(() => {
        const initial = window.initialLanding;
        return {
          retained: initial.heading === document.querySelector("h1"),
          before: initial.price,
          after: document.querySelector("#demo li p")?.textContent,
          setup: initial.setup,
          copyright: document.querySelector("footer")?.textContent,
          initialCopyright: initial.copyright,
          canonicals: Array.from(
            document.querySelectorAll('link[rel="canonical"]'),
            (link) => link.href
          ),
        };
      });
      if (
        !result.retained ||
        result.before !== price ||
        result.after !== price
      ) {
        failures.push(`${path} hydration or price mismatch`);
      }
      if (
        !result.copyright.includes(String(year)) ||
        result.initialCopyright === result.copyright
      ) {
        failures.push(`${path} copyright did not roll over`);
      }
      if (
        result.setup !== 0 ||
        result.canonicals.length !== 1 ||
        result.canonicals[0] !== new URL(path, site || origin).href
      ) {
        failures.push(`${path} premature setup or incorrect canonical`);
      }
      await screen
        .locator("#demo li")
        .first()
        .getByRole("button")
        .last()
        .click();
      if (
        !(await screen.locator("#demo [aria-live]").innerText()).includes(price)
      ) {
        failures.push(`${path} register total mismatch`);
      }
    }
    await verifyLocale("/", "IDR\u00a018,000");
    await verifyLocale("/id/", "Rp\u00a018.000");
    const setup = screen.locator('header a[href^="/setup"]');
    const tab = await context.newPage();
    await tab.goto(await setup.evaluate((link) => link.href));
    await tab.locator("form").waitFor();
    if ((await tab.locator("html").getAttribute("lang")) !== "id") {
      failures.push("Opening the setup URL in a new tab lost Indonesian");
    }
    if (tab.url() !== `${origin}/setup`) {
      failures.push("Setup did not consume the language parameter");
    }
    await tab.goto(`${origin}/setup?lang=invalid`);
    await tab.locator("form").waitFor();
    if ((await tab.locator("html").getAttribute("lang")) !== "id") {
      failures.push("Invalid setup language replaced the saved preference");
    }
    await tab.close();
    await setup.click();
    await screen.locator("form").waitFor();
    if ((await screen.locator("html").getAttribute("lang")) !== "id") {
      failures.push("Indonesian setup lost the landing language");
    }
    if (
      (await screen
        .locator(
          'meta[name="description"],link[rel="canonical"],link[hreflang],meta[property^="og:"],meta[name^="twitter:"],script[type="application/ld+json"]'
        )
        .count()) ||
      (await screen.title()) !== "Stockrilo" ||
      (await screen.locator('meta[name="robots"]').getAttribute("content")) !==
        "noindex"
    ) {
      failures.push("Private setup page has landing metadata or lacks noindex");
    }
    await screen.goto(origin);
    await screen.locator('header a[href^="/setup"]').click();
    await screen.locator("form").waitFor();
    if ((await screen.locator("html").getAttribute("lang")) !== "en") {
      failures.push("English setup lost the landing language");
    }
    await screen.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("Blocked", "SecurityError");
        },
      });
    });
    await screen.goto(origin);
    await screen.locator("#storage").waitFor();
    if (
      (await screen.locator('a[href="#storage"]').count()) !== 3 ||
      (await screen.locator('a[href^="/setup"]').count())
    ) {
      failures.push("Setup actions bypass storage warning");
    }
    const recoveryUrl = `${origin}/id?from=demo#storage`;
    await screen.goto(recoveryUrl);
    await Promise.all([
      screen.waitForEvent("load"),
      screen.locator("#storage button").click(),
    ]);
    await screen.locator("#storage").waitFor();
    if (
      screen.url() !== recoveryUrl ||
      (await screen.locator("html").getAttribute("lang")) !== "id"
    ) {
      failures.push("Storage recovery changed the Indonesian URL or language");
    }
    await screen.goto(`${origin}/setup`);
    await screen.locator('form,[role="alert"]').first().waitFor();
    if (await screen.locator("form").count()) {
      failures.push("Direct setup opened without storage");
    }
  } finally {
    await context.close();
  }
  if (failures.length) {
    throw new Error(failures.join("\n"));
  }
  return "Landing checks passed";
}

const siteUrl = loadEnv("production", process.cwd()).VITE_SITE_URL || "";
const assetPattern = /^\/(?:assets\/)?[\w.-]+$/u;
const [, , session] = process.argv;
const result = spawnSync([
  "playwright-cli",
  ...(session ? [`-s:${session}`] : []),
  "run-code",
  `async page => (${verifyLanding.toString()})(page,${JSON.stringify(resolve("dist"))},${assetPattern},${JSON.stringify(siteUrl)})`,
]);
const output = result.stdout.toString();
if (
  !result.success ||
  output.includes("### Error") ||
  !output.includes('### Result\n"Landing checks passed"')
) {
  throw new Error(result.stderr.toString() || output.split("### Ran")[0]);
}
process.stdout.write("Landing checks passed\n");
