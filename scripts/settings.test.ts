import { afterEach, expect, test } from "bun:test";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import { createSettingsClient } from "../src/modules/settings/settings.client";

const databases: StockriloDatabase[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) {
    db.close();
  }
});

function fixture() {
  const options = { indexedDB: new IDBFactory(), IDBKeyRange };
  const db = new StockriloDatabase("settings", options);
  databases.push(db);
  return { db, client: createSettingsClient(db), options };
}

test("concurrent partial updates on different connections preserve both changes after reopening", async () => {
  const { db, client, options } = fixture();
  const second = new StockriloDatabase(db.name, options);
  databases.push(second);
  const other = createSettingsClient(second);
  const initial = await client.UpdateSettings({ businessName: "Shop" });
  expect(initial?.businessName).toBe("Shop");
  await second.open();
  const [theme, tax] = await Promise.all([
    client.UpdateSettings({ theme: "dark" }),
    other.UpdateSettings({ taxRate: 7.5 }),
  ]);
  expect(theme?.theme).toBe("dark");
  expect(tax?.taxRate).toBe(7.5);
  db.close();
  second.close();
  await db.open();
  expect(await client.GetSettings()).toEqual({
    ...initial,
    theme: "dark",
    taxRate: 7.5,
    updatedAt: expect.any(String),
  });
});

test("failed write leaves settings unchanged and a retry succeeds", async () => {
  const { db, client } = fixture();
  const initial = await client.UpdateSettings({
    businessName: "Shop",
    currency: "IDR",
  });
  expect(initial?.businessName).toBe("Shop");
  const fail = () => {
    throw new Error("Write failed");
  };
  db.settings.hook("updating", fail);
  expect(await client.UpdateSettings({ currency: "USD" })).toBeUndefined();
  db.settings.hook("updating").unsubscribe(fail);
  expect(await client.GetSettings()).toEqual(initial);
  expect((await client.UpdateSettings({ currency: "USD" }))?.currency).toBe(
    "USD"
  );
  expect(await client.GetSettings()).toEqual({
    ...initial,
    currency: "USD",
    updatedAt: expect.any(String),
  });
});
