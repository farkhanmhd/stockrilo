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
    const tabs = screen
      .getByRole("tab")
      .and(screen.locator("[data-slot=tabs-trigger]"));
    const list = screen.getByRole("list", { name: "Stock levels" });
    const rows = list.getByRole("listitem");
    const add = screen.getByRole("button", { name: "Add inventory" });
    const confirmation = screen.getByRole("alertdialog");
    const dialog = screen.getByRole("dialog");
    const itemName = dialog.getByRole("textbox", { name: "Item name" });
    const initial = dialog.getByRole("textbox", { name: "Initial stock" });
    const minimum = dialog.getByRole("textbox", { name: "Minimum stock" });
    const slotControl = dialog.getByRole("combobox", {
      name: "Default BOM slot",
    });
    const save = dialog.getByRole("button", { name: "Add inventory" });
    async function choose(control, label) {
      await control.click();
      await screen.getByRole("option", { name: label, exact: true }).click();
    }
    await screen.goto(inventory);
    await screen.getByText("No ingredients or materials yet.").waitFor();
    // Match the exact Vite module used by the UI, including its HMR timestamp.
    const clientUrl = await screen.evaluate(
      () =>
        performance
          .getEntriesByType("resource")
          .find(
            (entry) =>
              new URL(entry.name).pathname ===
              "/src/modules/inventory/inventory.client.ts"
          )?.name
    );
    if (!clientUrl) {
      throw new Error("Inventory client not loaded");
    }
    await add.press("Enter");
    await itemName.fill("Cancelled");
    await screen.keyboard.press("Escape");
    await add.and(screen.locator(":focus")).waitFor();
    await add.click();
    if (await itemName.inputValue()) {
      throw new Error("Cancelled draft retained");
    }
    await save.click();
    await dialog.getByText("Enter an item name.").waitFor();
    await itemName.fill("Cups");
    await initial.fill("1.5");
    await minimum.fill("-1");
    await save.click();
    const wholeError = dialog.getByText(
      "Enter a whole number of zero or more."
    );
    await wholeError.nth(1).waitFor();
    await initial.fill("0");
    await minimum.fill("0");
    await save.click();
    await rows.filter({ hasText: "Cups" }).getByText("Out of stock").waitFor();
    if ((await rows.count()) !== 1) {
      throw new Error("Cancelled or invalid item saved");
    }
    async function checkMessage(text) {
      const message = screen.getByRole("status").filter({ hasText: text });
      await message.waitFor();
      if (
        !(await message.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth;
        }))
      ) {
        throw new Error("Empty status outside screen");
      }
    }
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
      await screen.evaluate(async (url) => {
        const { inventoryClient } = await import(url);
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
      }, clientUrl);
      await link.click();
      await list.waitFor();
      await add.waitFor();
      await screen.locator("[data-slot=skeleton]").first().waitFor();
      await screen.getByPlaceholder("Search by name").waitFor();
      await screen.evaluate(() => window.failInventoryRead());
      const retry = screen.getByRole("button", { name: "Try again" });
      await retry.waitFor();
      await screen.evaluate(() => window.restoreInventoryRead());
      await retry.click();
      const row = rows.filter({ has: milk });
      await row.getByText("0.5 L").waitFor();
      await row.getByText("In stock").waitFor();
      const rowText = await row.innerText();
      if (
        ["500 ml", "Minimum", "0.1 L"].some((text) => rowText.includes(text))
      ) {
        throw new Error("Stock list exposes conversion or minimum");
      }
      await milk.waitFor();
      if ((await rows.count()) !== 23) {
        throw new Error("Expected every inventory item on one page");
      }
      const search = screen.getByPlaceholder("Search by name");
      await search.fill("dairy");
      const status = screen.getByRole("combobox", { name: "Stock status" });
      await status.press("Enter");
      const outOfStock = screen.getByRole("option", { name: "Out of stock" });
      await outOfStock.waitFor();
      await screen.keyboard.press("Escape");
      await status.and(screen.locator(":focus")).waitFor();
      await milk.waitFor();
      await status.click();
      await outOfStock.click();
      await milk.waitFor({ state: "hidden" });
      await screen.getByText("Cream", { exact: true }).waitFor();
      await tabs.first().press("ArrowRight");
      await tabs.nth(1).and(screen.locator(":focus")).waitFor();
      await screen.keyboard.press("Enter");
      await list.waitFor({ state: "hidden" });
      await tabs.nth(1).press("ArrowRight");
      await tabs.nth(2).and(screen.locator(":focus")).waitFor();
      await screen.keyboard.press("Enter");
      await screen.getByRole("tabpanel", { name: "BOM slots" }).waitFor();
      await tabs.first().click();
      await list.getByText("Cream", { exact: true }).waitFor();
      if (
        (await search.inputValue()) !== "dairy" ||
        (await status.innerText()) !== "Out of stock" ||
        (await rows.count()) !== 1
      ) {
        throw new Error("Switching tabs changed the stock filters or results");
      }
      await search.fill("missing");
      await checkMessage("No items match your filters.");
      if (await screen.getByRole("button", { name: "Clear filters" }).count()) {
        throw new Error("Unexpected clear filters button");
      }
      await search.fill("");
      await list.getByText("Cream", { exact: true }).waitFor();
      await milk.waitFor({ state: "hidden" });
      await status.click();
      await screen.getByRole("option", { name: "All statuses" }).click();
      await milk.waitFor();
      await screen.reload();
      await milk.waitFor();
      const last = rows.last();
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
        throw new Error("Last item unreachable");
      }
      await milk.waitFor();
      await screen.goBack();
      await screen.locator("main h1").waitFor();
    }
    await workflow(1280);
    await workflow(375);
    await screen.goto(inventory);
    const search = screen.getByPlaceholder("Search by name");
    await search.fill("Flour");
    await choose(
      screen.getByRole("combobox", { name: "Stock status" }),
      "Low stock"
    );
    await checkMessage("No items match your filters.");
    const temporaryId = await screen.evaluate(async () => {
      const { inventoryClient } = await import(
        "/src/modules/inventory/inventory.client.ts"
      );
      const { authClient } = await import("/src/modules/auth/auth.client.ts");
      const id = await authClient.GetActiveSessionId();
      const created = await inventoryClient.CreateBomSlot(id, "temporary");
      return created.data.id;
    });
    await add.click();
    await itemName.fill("Flour");
    await choose(dialog.getByRole("combobox", { name: "Unit" }), "kg");
    await initial.fill("0,25");
    await minimum.fill("0.5");
    await choose(slotControl, "temporary");
    await screen.evaluate(
      async ({ slotId, url }) => {
        const { inventoryClient } = await import(url);
        const { authClient } = await import("/src/modules/auth/auth.client.ts");
        const id = await authClient.GetActiveSessionId();
        if (
          (await inventoryClient.DeleteBomSlot(id, slotId)).status !== "success"
        ) {
          throw new Error("Slot fixture delete failed");
        }
        const create = inventoryClient.CreateInventoryItem;
        inventoryClient.CreateInventoryItem = () => {
          inventoryClient.CreateInventoryItem = create;
          return Promise.resolve({ status: "storageError" });
        };
      },
      { slotId: temporaryId, url: clientUrl }
    );
    await dialog.getByText("This slot is no longer available").waitFor();
    if ((await dialog.innerText()).includes(temporaryId)) {
      throw new Error("Missing slot exposes internal ID");
    }
    await choose(slotControl, "No slot");
    await choose(slotControl, "milk_base");
    await save.click();
    await dialog.getByText("Couldn’t save this item. Try again.").waitFor();
    if (
      (await itemName.inputValue()) !== "Flour" ||
      (await initial.inputValue()) !== "0,25" ||
      (await minimum.inputValue()) !== "0.5"
    ) {
      throw new Error("Save error cleared draft");
    }
    await save.evaluate((button) => {
      button.click();
      button.form.requestSubmit();
    });
    const flour = rows.filter({ hasText: "Flour" });
    await checkMessage("Inventory item added");
    await flour.getByText("0.25 kg").waitFor();
    await flour.getByText("Low stock").waitFor();
    await flour.getByText("milk_base").waitFor();
    if (
      (await rows.count()) !== 1 ||
      (await search.inputValue()) !== "Flour" ||
      (await screen
        .getByRole("combobox", { name: "Stock status" })
        .innerText()) !== "Low stock"
    ) {
      throw new Error("Create changed filters");
    }
    await tabs.nth(1).click();
    await screen.getByRole("tabpanel").getByText("Flour").waitFor();
    await screen.reload();
    await flour.getByText("0.25 kg").waitFor();
    await screen.evaluate(async () => {
      const { inventoryClient } = await import(
        "/src/modules/inventory/inventory.client.ts"
      );
      const { authClient } = await import("/src/modules/auth/auth.client.ts");
      const id = await authClient.GetActiveSessionId();
      const items = await inventoryClient.ListInventoryItems(id);
      const movements = await inventoryClient.ListStockMovements(id);
      const slots = await inventoryClient.ListBomSlots(id);
      const item = items.data.find((entry) => entry.name === "Flour");
      const cups = items.data.find((entry) => entry.name === "Cups");
      const movement = movements.data.find(
        (entry) => entry.inventoryItemId === item.id
      );
      if (
        items.data.length !== 24 ||
        movements.data.length !== 24 ||
        item.quantityOnHand !== 250 ||
        item.minimumStock !== 500 ||
        item.defaultSlotId !== slots.data[0].id ||
        cups.defaultSlotId !== null ||
        cups.quantityOnHand !== 0 ||
        movement.type !== "initial" ||
        movement.balance !== 250
      ) {
        throw new Error("Incorrect saved balances, slot or initial movements");
      }
    });
    const unit = dialog.getByRole("combobox", { name: "Unit" });
    const update = dialog.getByRole("button", { name: "Save changes" });

    async function verifyEdits() {
      await search.fill("Flour");
      const edit = screen.getByRole("button", { name: "Edit Flour" });
      await edit.press("Enter");
      await unit.click();
      await screen.getByRole("option", { name: "g", exact: true }).waitFor();
      if ((await screen.getByRole("option").count()) !== 2) {
        throw new Error("Expected only weight units");
      }
      await screen.getByRole("option", { name: "g", exact: true }).click();
      if ((await minimum.inputValue()) !== "500" || (await initial.count())) {
        throw new Error("Incorrect edit fields");
      }
      await minimum.fill("0.0001");
      await choose(unit, "kg");
      if ((await unit.innerText()) !== "g") {
        throw new Error("Invalid minimum reinterpreted in kg");
      }
      await dialog.getByText("up to 3 decimal places").waitFor();
      await minimum.fill("500");
      await itemName.fill("Draft");
      await dialog.getByRole("button", { name: "Delete", exact: true }).click();
      await confirmation
        .getByText(
          "“Flour” will be removed from active stock. Its movement history will remain available."
        )
        .waitFor();
      await confirmation.getByRole("button", { name: "Cancel" }).click();
      if ((await itemName.inputValue()) !== "Draft") {
        throw new Error("Delete cancellation discarded draft");
      }
      await screen.keyboard.press("Escape");
      await edit.click();
      if (
        (await itemName.inputValue()) !== "Flour" ||
        (await minimum.inputValue()) !== "0.5"
      ) {
        throw new Error("Cancelled edit persisted");
      }
      await screen.evaluate(async (url) => {
        const { inventoryClient: client } = await import(url);
        const { authClient } = await import("/src/modules/auth/auth.client.ts");
        const session = await authClient.GetActiveSessionId();
        const item = (await client.ListInventoryItems(session)).data.find(
          (entry) => entry.name === "Flour"
        );
        const changed = await client.UpdateInventoryItem(session, item.id, {
          minimumStock: "0.75",
          defaultSlotId: null,
        });
        if (changed.status !== "success") {
          throw new Error("Concurrent edit failed");
        }
        const original = client.UpdateInventoryItem;
        client.UpdateInventoryItem = () => {
          window.updateCalls = 0;
          client.UpdateInventoryItem = (...args) => {
            window.updateCalls += 1;
            return original.apply(client, args);
          };
          return Promise.resolve({ status: "storageError" });
        };
      }, clientUrl);
      await itemName.fill("Rice Flour");
      await update.click();
      await dialog.getByText("Couldn’t save this item. Try again.").waitFor();
      if ((await itemName.inputValue()) !== "Rice Flour") {
        throw new Error("Edit failure discarded name");
      }
      await update.evaluate((button) => {
        button.click();
        button.form.requestSubmit();
      });
      await checkMessage("Inventory item updated");
      if ((await screen.evaluate(() => window.updateCalls)) !== 1) {
        throw new Error("Repeated edit submitted twice");
      }
      await screen.reload();
    }
    async function verifyThreshold() {
      await screen.setViewportSize({ width: 1280, height: 760 });
      await screen.getByRole("button", { name: "Edit Rice Flour" }).click();
      if (
        (await minimum.inputValue()) !== "0.75" ||
        (await slotControl.innerText()) !== "No slot"
      ) {
        throw new Error("Rename overwrote concurrent changes");
      }
      await choose(unit, "g");
      await minimum.fill("250,001");
      const removedSlot = await screen.evaluate(async (url) => {
        const { inventoryClient: client } = await import(url);
        const { authClient } = await import("/src/modules/auth/auth.client.ts");
        const session = await authClient.GetActiveSessionId();
        return (await client.CreateBomSlot(session, "edit_slot")).data.id;
      }, clientUrl);
      await choose(slotControl, "edit_slot");
      await screen.evaluate(
        async ({ url, slotId }) => {
          const { inventoryClient: client } = await import(url);
          const { authClient } = await import(
            "/src/modules/auth/auth.client.ts"
          );
          const session = await authClient.GetActiveSessionId();
          if (
            (await client.DeleteBomSlot(session, slotId)).status !== "success"
          ) {
            throw new Error("Could not remove unused slot");
          }
        },
        { url: clientUrl, slotId: removedSlot }
      );
      await update.click();
      await dialog.getByText("This slot is no longer available").waitFor();
      await choose(slotControl, "No slot");
      await update.click();
      await flour.getByText("250 g").waitFor();
      await screen.reload();
      await screen.getByRole("button", { name: "Edit Rice Flour" }).click();
      if (
        (await minimum.inputValue()) !== "250.001" ||
        (await unit.innerText()) !== "g"
      ) {
        throw new Error("Edited threshold did not persist");
      }
      await screen.keyboard.press("Escape");
    }
    async function verifyDeletion() {
      const confirm = confirmation.getByRole("button", {
        name: "Delete",
        exact: true,
      });
      await search.fill("Rice Flour");
      await screen.getByRole("button", { name: "Delete Rice Flour" }).click();
      await screen.evaluate(async (url) => {
        const { inventoryClient: client } = await import(url);
        const original = client.DeleteInventoryItem;
        client.DeleteInventoryItem = () => {
          window.deleteCalls = 0;
          client.DeleteInventoryItem = (...args) => {
            window.deleteCalls += 1;
            return original.apply(client, args);
          };
          return Promise.resolve({ status: "storageError" });
        };
      }, clientUrl);
      await confirm.click();
      await confirmation.getByText("Couldn’t delete").waitFor();
      await confirm.evaluate((button) => {
        button.click();
        button.click();
      });
      await checkMessage("Inventory item deleted");
      if ((await screen.evaluate(() => window.deleteCalls)) !== 1) {
        throw new Error("Repeated deletion submitted twice");
      }
      await checkMessage("No items match your filters.");
      await screen.reload();
      await milk.waitFor();
      await screen.evaluate(async (url) => {
        const { inventoryClient: client } = await import(url);
        const { authClient } = await import("/src/modules/auth/auth.client.ts");
        const session = await authClient.GetActiveSessionId();
        const items = await client.ListInventoryItems(session);
        const history = await client.ListStockMovements(session);
        if (
          items.data.length !== 23 ||
          items.data.some((item) => item.name === "Rice Flour") ||
          history.data.length !== 24 ||
          !history.data.some(
            (entry) => entry.itemName === "Flour" && entry.balance === 250
          )
        ) {
          throw new Error("Deletion lost history or left active item");
        }
      }, clientUrl);
    }
    await verifyEdits();
    await verifyThreshold();
    await verifyDeletion();
    async function verifyAdjustments() {
      await screen.setViewportSize({ width: 375, height: 760 });
      await search.fill("Milk");
      const trigger = screen.getByRole("button", {
        name: "Adjust stock for Milk",
      });
      const operation = dialog.getByRole("combobox", {
        name: "Adjustment type",
      });
      const quantity = dialog.getByRole("textbox", { name: "Quantity" });
      const note = dialog.getByRole("textbox", { name: "Note" });
      const submit = dialog.getByRole("button", { name: "Save adjustment" });
      await trigger.press("Enter");
      await quantity.fill("1");
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await trigger.click();
      if ((await quantity.inputValue()) || (await unit.innerText()) !== "L") {
        throw new Error("Unexpected adjustment defaults");
      }
      await choose(operation, "Set exact balance");
      await quantity.fill("0.5");
      await dialog
        .getByText("The balance is unchanged.", { exact: false })
        .waitFor();
      await submit.click();
      await choose(operation, "Deduct stock");
      await quantity.fill("0");
      await dialog.getByText("Enter a quantity greater than zero.").waitFor();
      await quantity.fill("0.0000001");
      await dialog.getByText("Check the quantity", { exact: false }).waitFor();
      await quantity.fill("0.6");
      await submit.click();
      await dialog.getByText("Only 500 ml available.").waitFor();
      await quantity.fill("0,5");
      await dialog.getByText("0 L", { exact: true }).waitFor();
      await choose(dialog.getByRole("combobox", { name: "Reason" }), "Expired");
      await note.fill("Batch A");
      await screen.evaluate(async (url) => {
        const { inventoryClient: client } = await import(url);
        const original = client.AdjustStock;
        window.requests = [];
        client.AdjustStock = (...args) => {
          window.requests.push(args[2].requestId);
          if (window.requests.length === 1) {
            return Promise.resolve({ status: "storageError" });
          }
          return original.apply(client, args);
        };
      }, clientUrl);
      await submit.click();
      await dialog.getByText("Couldn’t save this item. Try again.").waitFor();
      if (
        (await note.inputValue()) !== "Batch A" ||
        (await quantity.inputValue()) !== "0,5"
      ) {
        throw new Error("Adjustment draft lost");
      }
      await submit.evaluate((button) => {
        button.click();
        button.form.requestSubmit();
      });
      await checkMessage("Stock adjusted");
      const requests = await screen.evaluate(() => window.requests);
      if (
        requests.length !== 2 ||
        requests[0] !== requests[1] ||
        (await search.inputValue()) !== "Milk"
      ) {
        throw new Error("Adjustment retry or search retention failed");
      }
      await rows.filter({ has: milk }).getByText("Out of stock").waitFor();
      await screen.reload();
      await trigger.waitFor();
      await screen.evaluate(async (url) => {
        const { inventoryClient: client } = await import(url);
        const { authClient } = await import("/src/modules/auth/auth.client.ts");
        const session = await authClient.GetActiveSessionId();
        const items = await client.ListInventoryItems(session);
        const history = await client.ListStockMovements(session);
        const [entry] = history.data;
        if (
          items.data.find((item) => item.name === "Milk").quantityOnHand !==
            0 ||
          history.data.length !== 25 ||
          entry.delta !== -500 ||
          entry.balance !== 0 ||
          entry.type !== "expired" ||
          entry.note !== "Batch A"
        ) {
          throw new Error("Incorrect persisted adjustment");
        }
      }, clientUrl);
      await screen.setViewportSize({ width: 1280, height: 760 });
      await trigger.click();
      await quantity.fill("250");
      await choose(unit, "ml");
      await dialog.getByText("0.25 L", { exact: true }).waitFor();
      await submit.click();
      await dialog.waitFor({ state: "hidden" });
      await trigger.click();
      await choose(operation, "Set exact balance");
      await quantity.fill("0");
      await submit.click();
      await dialog.waitFor({ state: "hidden" });
      await rows.filter({ has: milk }).getByText("Out of stock").waitFor();
      await trigger.click();
      await choose(operation, "Deduct stock");
      await quantity.fill("0.1");
      await submit.click();
      const insufficient = dialog.getByText("Only 0 ml available.");
      await insufficient.waitFor();
      await screen.evaluate(async (url) => {
        const { inventoryClient: client } = await import(url);
        const { authClient } = await import("/src/modules/auth/auth.client.ts");
        const session = await authClient.GetActiveSessionId();
        const items = await client.ListInventoryItems(session);
        const item = items.data.find((record) => record.name === "Milk");
        const result = await client.AdjustStock(session, item.id, {
          operation: "add",
          quantity: 300,
          unit: "ml",
          requestId: "restock",
        });
        if (result.status !== "success") {
          throw new Error("Concurrent restock failed");
        }
      }, clientUrl);
      await dialog.getByText("0.2 L", { exact: true }).waitFor();
      await insufficient.waitFor({ state: "hidden" });
      await screen.evaluate(async (url) => {
        const { inventoryClient: client } = await import(url);
        const responses = [
          { status: "insufficientStock", available: 50, baseUnit: "ml" },
          { status: "duplicate" },
          { status: "notFound" },
          { status: "signedOut" },
        ];
        client.AdjustStock = () => Promise.resolve(responses.shift());
      }, clientUrl);
      await submit.click();
      await dialog.getByText("Only 50 ml available.").waitFor();
      if (await dialog.getByText("0.2 L", { exact: true }).isVisible()) {
        throw new Error("Rejected deduction still shows a successful preview");
      }
      await submit.click();
      await dialog
        .getByText("This adjustment has already been recorded.")
        .waitFor();
      await submit.click();
      await dialog.getByText("This item is no longer available.").waitFor();
      await submit.click();
      await dialog
        .getByText("Your session has expired. Sign in again.")
        .waitFor();
      await screen.keyboard.press("Escape");
    }
    await verifyAdjustments();
    async function captureLanguage(language) {
      await screen.evaluate(
        (value) => localStorage.setItem("stockrilo-language-v1", value),
        language
      );
      await screen.goto(inventory);
      await milk.waitFor();
      if (language === "id") {
        await screen
          .getByRole("button", { name: "Sesuaikan stok Milk" })
          .click();
        await dialog.getByRole("textbox", { name: "Jumlah" }).fill("0,2");
        await dialog.getByText("0,5 L", { exact: true }).waitFor();
        await dialog.getByRole("button", { name: "Batal" }).click();
        await screen.getByRole("button", { name: "Ubah Milk" }).click();
        await dialog
          .getByRole("button", { name: "Hapus", exact: true })
          .click();
        await confirmation
          .getByText("Riwayat pergerakan stoknya tetap tersedia.")
          .waitFor();
        await confirmation.getByRole("button", { name: "Batal" }).click();
        await screen.keyboard.press("Escape");
        await screen.getByRole("button", { name: "Tambah inventaris" }).click();
        await dialog.getByRole("textbox", { name: "Nama barang" }).waitFor();
        await dialog.getByRole("button", { name: "Tambah inventaris" }).click();
        await dialog.getByText("Masukkan nama barang.").waitFor();
        await screen.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
      }
      const english = language === "en";
      const history = screen.getByRole("list", {
        name: english ? "Movement history" : "Riwayat stok",
      });
      const entries = history.getByRole("listitem");
      async function verifyHistory() {
        const next = screen.getByRole("button", {
          name: english ? "Next page" : "Halaman berikutnya",
          exact: true,
        });
        const previous = screen.getByRole("button", {
          name: english ? "Previous page" : "Halaman sebelumnya",
          exact: true,
        });
        const limit = screen.getByRole("combobox", {
          name: english ? "Rows per page" : "Baris per halaman",
        });
        await entries.first().getByText("+300 ml", { exact: true }).waitFor();
        await entries.nth(3).getByText("-500 ml", { exact: true }).waitFor();
        await entries
          .nth(3)
          .getByText(english ? "Expired stock" : "Stok kedaluwarsa")
          .waitFor();
        if (
          (await entries.count()) !== 10 ||
          (await previous.isEnabled()) ||
          (await history.locator("[data-slot=badge]").count())
        ) {
          throw new Error("Unexpected initial history page");
        }
        await entries.nth(3).getByText("Batch A").waitFor();
        await entries
          .last()
          .getByText(english ? "By Inventory Owner" : "Oleh Inventory Owner")
          .waitFor();
        await verifyHistoryFields();
        await verifyFilters(next, previous);
        await verifyPages(next, previous, limit);
      }
      const allItems = english ? "All items" : "Semua barang";
      const allTypes = english
        ? "All movement types"
        : "Semua jenis pergerakan";
      const itemFilter = screen.getByRole("combobox", { name: allItems });
      const type = screen.getByRole("combobox", { name: allTypes });
      async function verifyFilters(next, previous) {
        await next.click();
        await choose(itemFilter, "Flour");
        await entries.getByText("+250 g", { exact: true }).waitFor();
        if ((await entries.count()) !== 1 || (await previous.isEnabled())) {
          throw new Error("Deleted item did not reset to its only page");
        }
        await choose(type, english ? "Initial stock" : "Stok awal");
        await entries.getByText("Flour", { exact: true }).waitFor();
        await choose(type, english ? "Expired stock" : "Stok kedaluwarsa");
        await checkMessage(
          english
            ? "No movements match these filters."
            : "Tidak ada pergerakan yang sesuai dengan filter ini."
        );
        await choose(itemFilter, allItems);
        await entries.getByText("Batch A").waitFor();
        await choose(itemFilter, "Milk");
        await entries.getByText("-500 ml", { exact: true }).waitFor();
        if ((await entries.count()) !== 1) {
          throw new Error("Combined filters returned unrelated rows");
        }
        await choose(type, allTypes);
        await choose(itemFilter, allItems);
        await entries.first().getByText("+300 ml", { exact: true }).waitFor();
        if ((await entries.count()) !== 10) {
          throw new Error("History was not restored");
        }
      }
      async function verifyHistoryFields() {
        const valid = await entries.evaluateAll((items, locale) => {
          const dates = new Intl.DateTimeFormat(locale, {
            dateStyle: "medium",
            timeStyle: "short",
            hourCycle: "h23",
          });
          return items.every((item) => {
            const time = item.querySelector("time");
            return (
              item.textContent.includes("Inventory Owner") &&
              !item.textContent.includes(
                locale === "en" ? "Balance" : "Saldo"
              ) &&
              time?.textContent === dates.format(new Date(time.dateTime))
            );
          });
        }, language);
        if (!valid) {
          throw new Error(
            "Expected actor, no balance and localized 24-hour timestamps"
          );
        }
      }
      async function verifyPages(next, previous, limit) {
        await next.click();
        await entries
          .first()
          .getByText("+300 ml", { exact: true })
          .waitFor({ state: "hidden" });
        await next.click();
        await entries.last().getByText("Cups", { exact: true }).waitFor();
        if ((await entries.count()) !== 8 || (await next.isEnabled())) {
          throw new Error("Incorrect final history page");
        }
        await previous.click();
        await choose(limit, "20");
        await entries.first().getByText("+300 ml", { exact: true }).waitFor();
        if ((await entries.count()) !== 20) {
          throw new Error("Page size did not update");
        }
        await choose(limit, "10");
      }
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
        await tabs.nth(1).click();
        await history.waitFor();
        async function captureHistory(width) {
          await screen.setViewportSize({ width, height: 760 });
          await history.screenshot({
            path: `/tmp/stockrilo-history-${language}-${colorScheme}-${width}.png`,
            animations: "disabled",
          });
          if (
            await history.evaluate(
              (element) =>
                element.scrollWidth > element.clientWidth ||
                document.documentElement.scrollWidth > innerWidth
            )
          ) {
            throw new Error(`History overflow at ${width}`);
          }
        }
        await captureHistory(1280);
        await verifyHistory();
        await captureHistory(768);
        await captureHistory(601);
        await captureHistory(600);
        await captureHistory(375);
        await verifyHistory();
        await tabs.first().click();
        await milk.waitFor();
      }
      await captureTheme("light");
      await captureTheme("dark");
    }
    await captureLanguage("en");
    await captureLanguage("id");
    await verifyDuplicateItems();
    async function verifyDuplicateItems() {
      const deletedLabel = await screen.evaluate(async (url) => {
        const { inventoryClient: client } = await import(url);
        const { authClient } = await import("/src/modules/auth/auth.client.ts");
        const session = await authClient.GetActiveSessionId();
        const name = "Arabica ".repeat(8).trim();
        const input = {
          name,
          category: "Beans",
          displayUnit: "g",
          minimumStock: 0,
        };
        const deleted = await client.CreateInventoryItem(session, {
          ...input,
          initialStock: 123,
          requestId: "old-beans",
        });
        const removed = await client.DeleteInventoryItem(
          session,
          deleted.data.id
        );
        const active = await client.CreateInventoryItem(session, {
          ...input,
          initialStock: 456,
          requestId: "new-beans",
        });
        if (removed.status !== "success" || active.status !== "success") {
          throw new Error("Duplicate fixture failed");
        }
        return `${name} (${deleted.data.id})`;
      }, clientUrl);
      await screen.reload();
      await tabs.nth(1).click();
      const filter = screen.getByRole("combobox", { name: "Semua barang" });
      await filter.press("Enter");
      const option = screen.getByRole("option", {
        name: deletedLabel,
        exact: true,
      });
      await option.waitFor();
      if (
        await option.evaluate(
          (element) =>
            element.scrollWidth > element.clientWidth ||
            element.getBoundingClientRect().right > innerWidth ||
            element.getBoundingClientRect().left < 0
        )
      ) {
        throw new Error("Duplicate item ID clipped on mobile");
      }
      await option.click();
      const movements = screen
        .getByRole("list", { name: "Riwayat stok" })
        .getByRole("listitem");
      await movements.getByText("+123 g", { exact: true }).waitFor();
      if ((await movements.count()) !== 1) {
        throw new Error("Same-name items were combined");
      }
    }
  } finally {
    await context.close();
  }
}

const result = spawnSync([
  "playwright-cli",
  `-s=${process.env.INVENTORY_SESSION ?? "inventory"}`,
  "run-code",
  verifyInventory.toString(),
]);
if (!result.success || result.stdout.toString().includes("### Error")) {
  throw new Error(result.stderr.toString() || result.stdout.toString());
}
