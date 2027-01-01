import { spawnSync } from "bun";

// With Vite running, use playwright-cli -s=products open --browser=chromium http://localhost:5173
// Then run bun scripts/products-browser.js and playwright-cli -s=products close.
async function suite(page) {
  const origin = "http://localhost:5173";
  const catalog = `${origin}/app/products`;

  function check(value, reason) {
    if (!value) {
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
        fullName: "Product Owner",
        username: "owner",
        password: "Products test password",
        pin: "1234",
      };
      if (
        (await usersClient.CreateInitialOwner(owner)).status !== "created" ||
        !(await authClient.Login(owner.username, owner.password))
      ) {
        throw new Error("Failed to initialize test owner");
      }
    }, language);
  }

  async function scenario(language, width) {
    const context = await page
      .context()
      .browser()
      .newContext({
        colorScheme: language === "en" ? "dark" : "light",
        reducedMotion: "reduce",
        serviceWorkers: "block",
        viewport: { width, height: 800 },
      });
    context.setDefaultTimeout(7000);
    const tab = await context.newPage();
    const errors = [];
    tab.on("pageerror", (error) => errors.push(error.message));
    const english = language === "en";
    const main = tab.locator("main");
    const button = (name) => main.getByRole("button", { name, exact: true });
    const link = (name) => main.getByRole("link", { name, exact: true });
    const item = (name) => main.getByText(name, { exact: true });
    const addText = english ? "Add Product" : "Tambah Produk";
    const add = link(addText);
    const hideTea = button(
      english ? "Active — Hide Tea" : "Aktif — Sembunyikan Tea"
    );
    const save = button(english ? "Save" : "Simpan");
    const productName = main.getByRole("textbox", {
      name: english ? "Product name" : "Nama produk",
    });
    const price = main.getByRole("textbox", {
      name: english ? "Selling price (IDR)" : "Harga jual (IDR)",
    });
    const category = main.getByRole("combobox", {
      name: english ? "Category" : "Kategori",
    });
    const search = main.getByRole("searchbox", {
      name: english ? "Search by name or SKU" : "Cari nama atau SKU",
    });
    const rows = main.getByRole("listitem");
    function emptyCatalog() {
      return item(english ? "No products yet." : "Belum ada produk.");
    }
    async function checkRows(expected) {
      await search.waitFor();
      check(
        (await rows.count()) === expected,
        `Expected ${expected} product rows`
      );
    }

    async function checkTitle(name) {
      await main
        .locator("header")
        .getByRole("heading", { name, exact: true })
        .waitFor();
      check(
        (await main.getByRole("heading", { level: 1 }).count()) === 1,
        "Repeated page title"
      );
    }
    async function readFailure() {
      await tab.goto(`${origin}/app`);
      if (width === 375) {
        await button(english ? "More" : "Lainnya").click();
      }
      const products = tab.getByRole("link", {
        name: english ? "Products" : "Produk",
        exact: true,
      });
      await products.waitFor();
      await tab.evaluate(() => {
        const { index } = IDBObjectStore.prototype;
        IDBObjectStore.prototype.index = function failRead(key) {
          if (this.name === "categories") {
            throw new Error("Simulated category read failure");
          }
          return index.call(this, key);
        };
        window.restoreRead = () => {
          IDBObjectStore.prototype.index = index;
        };
      });
      await products.click();

      await item(
        english ? "Couldn’t load product data." : "Data produk gagal dimuat."
      ).waitFor();
      check(
        await button(addText).isDisabled(),
        "Creation enabled after read failure"
      );
      await tab.evaluate(() => window.restoreRead());
      await button(english ? "Retry" : "Coba lagi").click();
    }
    async function prerequisites() {
      await link(english ? "Manage categories" : "Kelola kategori").waitFor();
      await checkRows(0);
      check(
        await button(addText).isDisabled(),
        "Creation enabled without categories"
      );
      await checkTitle(english ? "Products" : "Produk");
      await link(english ? "Manage categories" : "Kelola kategori").click();
      await tab.waitForURL("**/app/categories");
      const input = main.getByRole("textbox");
      async function createCategory(value) {
        await input.fill(value);
        await input.press("Enter");
        await item(value).waitFor();
      }
      await createCategory("Hidden");
      await button(
        english ? "Active — Hide Hidden" : "Aktif — Sembunyikan Hidden"
      ).click();
      await button(
        english ? "Hidden — Show Hidden" : "Tersembunyi — Tampilkan Hidden"
      ).waitFor();
      await createCategory("Tea");
      await createCategory("Coffee");
      await tab.goBack();
      await add.waitFor();
      await emptyCatalog().waitFor();
    }

    async function checkTheme() {
      const root = tab.locator("html");
      const expected = english ? "dark" : "light";
      await tab.locator(`html.${expected}`).waitFor();
      const tokens = () =>
        root.evaluate((node) => {
          const style = getComputedStyle(node);
          return [
            style.getPropertyValue("--accent"),
            style.getPropertyValue("--input"),
          ];
        });
      const before = await tokens();
      const toggle = main.locator('[aria-keyshortcuts="D"]');
      await toggle.click();
      await tab.locator(english ? "html.light" : "html.dark").waitFor();
      const after = await tokens();
      check(
        before[0] !== after[0] && before[1] !== after[1],
        "Theme did not change accent and input colors"
      );
      await toggle.click();
      await tab.locator(`html.${expected}`).waitFor();
    }
    async function cancelDrafts() {
      await add.click();
      await productName.fill("Cancelled");
      await checkTitle(addText);
      await checkTheme();
      await link(english ? "Cancel" : "Batal").click();
      await emptyCatalog().waitFor();
      await checkRows(0);
      await add.click();
      await productName.fill("Abandoned");
      await button(english ? "Back to products" : "Kembali ke produk").click();
      await emptyCatalog().waitFor();
      await checkRows(0);
    }

    const picker = main.locator("input[type=file]");
    async function upload(name) {
      await picker.evaluate(async (input, filename) => {
        const canvas = document.createElement("canvas");
        canvas.width = 960;
        canvas.height = 480;
        const content =
          filename === "broken.png"
            ? "broken"
            : await new Promise((resolve) => canvas.toBlob(resolve));
        const transfer = new DataTransfer();
        transfer.items.add(
          new File([content], filename, { type: "image/png" })
        );
        input.files = transfer.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }, name);
    }
    async function checkImage() {
      const changeImage = button(english ? "Change image" : "Ganti foto");
      const removeImage = button(english ? "Remove image" : "Hapus foto");

      await picker.focus();
      await upload("broken.png");
      await main.locator("#image-error").waitFor();
      check(
        await picker.evaluate(
          (input) =>
            input.files.length === 0 && input === document.activeElement
        ),
        "Invalid image blocks reselecting the same file or loses focus"
      );
      await removeImage.click();
      await main.locator("#image-error").waitFor({ state: "hidden" });
      await upload("first.png");
      await item("first.png").waitFor();
      const selectedFocus = await changeImage.evaluate(
        (node) => node === document.activeElement
      );
      await removeImage.press("Enter");
      await picker.waitFor();
      const removedFocus = await picker.evaluate(
        (node) => node === document.activeElement
      );
      const border = await productName.evaluate(
        (node) => getComputedStyle(node).borderWidth
      );
      check(
        selectedFocus && removedFocus && border === "0px",
        `Focus on change: ${selectedFocus}, focus after removal: ${removedFocus}, name border: ${border}`
      );
      await upload("latte.png");
      await item("latte.png").waitFor();
      await changeImage.focus();
      await upload("broken.png");
      await main.locator("#image-error").waitFor();
      await item("latte.png").waitFor();
      await button(
        english ? "Keep current image" : "Pertahankan foto saat ini"
      ).click();
      await main.locator("#image-error").waitFor({ state: "hidden" });
      const preview = main.locator("form img");
      await preview.waitFor();
      check(
        await preview.evaluate(
          (image) => image.naturalWidth === 480 && image.naturalHeight === 240
        ),
        "Failed replacement lost the selected image preview"
      );
    }
    async function createProduct() {
      await add.press("Enter");
      await tab.waitForURL(`${catalog}/new`);
      await productName.fill("   ");
      await price.fill("-1");
      await save.click();
      await productName.and(tab.locator('[aria-invalid="true"]')).waitFor();
      await price.and(tab.locator('[aria-invalid="true"]')).waitFor();
      await productName.fill("  Latte  ");
      await price.fill("15000");
      const sku = main.getByRole("textbox", {
        name: english ? "SKU (optional)" : "SKU (opsional)",
      });
      await sku.fill("  001-LT  ");
      await checkImage();
      await category.getByText("Tea", { exact: true }).waitFor();
      await category.press("Enter");
      await tab.getByRole("option", { name: "Coffee" }).waitFor();
      check(
        (await tab.getByRole("option").count()) === 2,
        "Hidden category available"
      );
      await tab.keyboard.press("End");
      await tab.keyboard.press("Enter");
      await category.getByText("Coffee", { exact: true }).waitFor();
      await tab.evaluate(() => {
        const { add: insert } = IDBObjectStore.prototype;
        IDBObjectStore.prototype.add = function failOnce(...args) {
          if (this.name === "products") {
            IDBObjectStore.prototype.add = insert;
            throw new Error("Simulated write failure");
          }
          return insert.apply(this, args);
        };
      });
      await save.click();
      await main.getByRole("alert").waitFor();
      check(
        (await productName.inputValue()).trim() === "Latte" &&
          (await price.inputValue()) === "15000",
        "Failed save discarded draft"
      );
      await category.getByText("Coffee", { exact: true }).waitFor();
      await item("latte.png").waitFor();
      await productName.evaluate((field) => {
        field.form.requestSubmit();
        field.form.requestSubmit();
      });
      await tab.waitForURL(catalog);
      await tab
        .getByText(english ? "Product added" : "Produk ditambahkan", {
          exact: true,
        })
        .waitFor();
      await item("Latte").waitFor();
      await checkRows(1);
      await item("Coffee").waitFor();
      await main.getByText(english ? "15,000" : "15.000").waitFor();
      await tab.reload();
      await item("Latte").waitFor();
      await checkRows(1);
      await item("001-LT").waitFor();
      const image = main.getByRole("img", { name: "Latte" });
      await image.waitFor();
      check(
        await image.evaluate(
          (img) => img.naturalWidth === 480 && img.naturalHeight === 240
        ),
        "Image size or aspect ratio changed"
      );
    }
    async function checkEdit() {
      await item("Latte").click();
      await checkTitle(english ? "Edit Product" : "Edit Produk");
      await productName.waitFor();
      check(
        (await productName.inputValue()) === "Latte" &&
          (await price.inputValue()) === "15000",
        "Incorrect edit defaults"
      );
      await main.locator("form img").waitFor();
      await productName.fill("Mocha");
      await tab.evaluate(() => {
        const { put } = IDBObjectStore.prototype;
        IDBObjectStore.prototype.put = function failOnce(...args) {
          if (this.name === "products") {
            IDBObjectStore.prototype.put = put;
            throw new Error("Simulated update failure");
          }
          return put.apply(this, args);
        };
      });
      await save.click();
      await main.getByRole("alert").waitFor();
      check(
        (await productName.inputValue()) === "Mocha",
        "Failed update discarded draft"
      );
      await save.click();
      await tab.waitForURL(catalog);
      await item("Mocha").waitFor();
      await tab.reload();
      await item("Mocha").waitFor();
      await item("001-LT").waitFor();
      await main.getByRole("img", { name: "Mocha" }).waitFor();
      await item("Water").waitFor();
      check(
        (await main.getByRole("listitem").count()) === 2,
        "Editing changed product count"
      );
      await item("Mocha").click();
      await productName.fill("Discard");
      await tab.goBack();
      await item("Mocha").waitFor();
      check(
        (await main.getByRole("listitem").count()) === 2,
        "Editing changed product count"
      );
      await tab.goto(`${catalog}/missing`);
      await item(
        english ? "Product not found." : "Produk tidak ditemukan."
      ).waitFor();
      check(await save.isDisabled(), "Missing product can be saved");
    }

    async function createWithoutExtras() {
      await add.click();
      await productName.fill("Water");
      await price.fill("0");
      await save.click();
      const row = main.getByRole("listitem").filter({ hasText: "Water" });
      await row.waitFor();
      await checkRows(2);
      check(
        (await row.locator("img").count()) === 0,
        "Unexpected image on a product with no image"
      );
      await checkSearch();
    }
    async function checkLatteMatch(term) {
      await search.fill(term);
      await item("Water").waitFor({ state: "hidden" });
      await item("Latte").waitFor();
      await checkRows(1);
      check(
        await search.evaluate((node) => node === document.activeElement),
        "Search lost focus"
      );
    }
    async function checkSearch() {
      await checkLatteMatch("  aTT  ");
      const noResults = item(
        english
          ? "No products match your search."
          : "Tidak ada produk yang cocok dengan pencarian Anda."
      );
      await search.fill("absent");
      await noResults.waitFor();
      await checkRows(0);
      check(
        !(await emptyCatalog().isVisible()),
        "Filtered list reported an empty catalog"
      );
      await search.fill("   ");
      await item("Water").waitFor();
      await checkRows(2);
      await checkLatteMatch("01-lT");
      await search.fill("water");
      await item("Latte").waitFor({ state: "hidden" });
      await checkRows(1);
      await search.press("Escape");
      await item("Latte").waitFor();
      await checkRows(2);
      check(
        !(await noResults.isVisible()),
        "No results persisted after clearing"
      );
    }
    async function checkProtection() {
      await tab.goto(`${origin}/app/categories`);
      await checkTitle(english ? "Categories" : "Kategori");
      await item(english ? "1 product" : "1 produk").waitFor();
      check(
        await button(
          english ? "Active — Hide Coffee" : "Aktif — Sembunyikan Coffee"
        ).isDisabled(),
        "Used category can be hidden"
      );

      await hideTea.click();
      await button(
        english ? "Hidden — Show Tea" : "Tersembunyi — Tampilkan Tea"
      ).click();
      await hideTea.waitFor();
      check(
        await button(english ? "Delete Coffee" : "Hapus Coffee").isDisabled(),
        "Used category can be deleted"
      );
      check(
        await button(english ? "Delete Tea" : "Hapus Tea").isEnabled(),
        "Unused category blocked"
      );
    }

    try {
      await signIn(tab, language);
      await readFailure();
      await prerequisites();
      await cancelDrafts();
      await createProduct();
      await checkProtection();
      await tab.goto(catalog);
      await createWithoutExtras();
      await checkEdit();
      check(errors.length === 0, errors.join("\n"));
    } catch (error) {
      throw new Error(
        `${error.message} at ${tab.url()}
${await main.ariaSnapshot()}
${errors.join("\n")}`,
        { cause: error }
      );
    } finally {
      await context.close();
    }
  }

  await scenario("en", 1280);
  await scenario("id", 375);
  return "Products passed desktop and mobile workflows.";
}

const result = spawnSync([
  "playwright-cli",
  "-s=products",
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
