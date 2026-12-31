import { afterEach, expect, test } from "bun:test";
import Dexie from "dexie";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import type { BusinessSettings } from "../src/modules/settings/settings.client";
import { USER_TYPES, UsersClient } from "../src/modules/users/users.client";

const owner = {
  fullName: "  Owner Name ",
  username: " Owner ",
  password: " 12345678 ",
  pin: "0000",
};
const databases: Dexie[] = [];
function fixture() {
  const options = { indexedDB: new IDBFactory(), IDBKeyRange };
  const db = new StockriloDatabase("test", options);
  databases.push(db);
  return { db, client: new UsersClient(db), options };
}
afterEach(() => {
  for (const db of databases.splice(0)) {
    db.close();
  }
});

const staff = {
  id: "staff",
  fullName: "Staff",
  username: "staff",
  role: "employee",
  active: true,
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  permissions: [],
  password: {
    version: 1,
    salt: "0".repeat(32),
    hash: "17827efe199ca1f52f00f3a512bbd027c0e00f889becf3c6541d0ef50064b566",
  },
};

test.each(["", "  ", "1234567", " 1234567 "])(
  "rejects short password %j",
  async (password) => {
    const { client, db } = fixture();
    await expect(
      client.CreateInitialOwner({ ...owner, password })
    ).resolves.toStrictEqual({ status: "invalidInput" });
    expect(await db.table("users").count()).toBe(0);
  }
);
test.each(["", "123", "12345", "12a3", " 123"])(
  "rejects invalid PIN %j",
  async (pin) => {
    const { client, db } = fixture();
    await expect(
      client.CreateInitialOwner({ ...owner, pin })
    ).resolves.toStrictEqual({ status: "invalidInput" });
    expect(await db.table("users").count()).toBe(0);
  }
);
test.each([{ fullName: " " }, { username: "  " }])(
  "rejects empty identity field %j before initialization",
  async (patch) => {
    const { client, db } = fixture();

    await expect(
      client.CreateInitialOwner({ ...owner, ...patch })
    ).resolves.toStrictEqual({ status: "invalidInput" });
    expect(await db.table("users").count()).toBe(0);
  }
);

const legacySettings: BusinessSettings = {
  id: "default",
  businessName: "Toko",
  address: "Jl. Merdeka 1",
  phone: "0215551234",
  email: "toko@example.com",
  businessType: "retail",
  currency: "IDR",
  timezone: "Asia/Jakarta",
  receiptFooter: "Terima kasih",
  taxEnabled: true,
  taxName: "PPN",
  taxRate: 11,
  taxInclusive: false,
  theme: "dark",
  autoLockMinutes: 0,
  updatedAt: new Date(0).toISOString(),
};

test("version two upgrades without changing accounts or settings and starts signed out", async () => {
  const { db, options } = fixture();
  const legacy = new Dexie(db.name, options);
  databases.push(legacy);
  legacy.version(1).stores({ settings: "id" });
  legacy.version(2).stores({ users: "id, &username" });
  await legacy.table("settings").put(legacySettings);
  await legacy.table("users").put(staff);
  legacy.close();
  await db.open();
  expect(db.verno).toBe(3);
  expect(await db.sessions.count()).toBe(0);
  expect(await db.table("users").toArray()).toEqual([staff]);
  expect(await db.settings.get("default")).toEqual(legacySettings);
});

test("upgrades version one without changing settings or seeding accounts", async () => {
  const { db, client, options } = fixture();
  const legacy = new Dexie(db.name, options);
  databases.push(legacy);
  legacy.version(1).stores({ settings: "id" });
  const settings = legacySettings;
  await legacy.table("settings").put(settings);
  legacy.close();
  expect(await db.table("users").count()).toBe(0);
  expect(await db.settings.get("default")).toEqual(settings);
  expect(db.verno).toBe(3);
  expect(await db.sessions.count()).toBe(0);
  expect(await client.HasUsers()).toBe(false);
  expect(
    (
      await client.CreateInitialOwner(owner, {
        businessName: "Updated",
        taxRate: 0,
      })
    ).status
  ).toBe("created");
  db.close();
  await db.open();
  expect(await client.HasUsers()).toBe(true);
  expect(await db.settings.get("default")).toEqual({
    ...settings,
    businessName: "Updated",
    taxRate: 0,
    updatedAt: expect.any(String),
  });
});

test("only one concurrent request can initialize the database across connections", async () => {
  const { db, client, options } = fixture();
  const second = new StockriloDatabase(db.name, options);
  databases.push(second);
  const results = await Promise.all([
    client.CreateInitialOwner(owner, { businessName: "first" }),
    new UsersClient(second).CreateInitialOwner(
      {
        ...owner,
        username: "second",
        password: "longer password",
      },
      { businessName: "second" }
    ),
  ]);
  expect(results.filter((result) => result.status === "created")).toHaveLength(
    1
  );
  expect(results.filter((result) => result.status !== "created")).toStrictEqual(
    [{ status: "alreadyInitialized" }]
  );
  expect(await db.table("users").count()).toBe(1);
  expect((await db.settings.get("default"))?.businessName).toBe(
    results[0].status === "created" ? "first" : "second"
  );
});

const saltPattern = /^[a-f0-9]{32}$/u;
const hashPattern = /^[a-f0-9]{64}$/u;
interface StoredCredential {
  hash: string;
  salt: string;
  version: number;
}
interface StoredOwner {
  password: StoredCredential;
  pin: StoredCredential;
  recovery: StoredCredential;
}
test("persists only independent salted hashes and verifies all credentials after reopening", async () => {
  const { db, client } = fixture();
  const result = await client.CreateInitialOwner(owner);
  if (result.status !== "created") {
    throw new Error("Owner creation failed");
  }
  const { user, recoveryCode } = result;
  db.close();
  await db.open();
  expect(user).toEqual({
    id: expect.any(String),
    username: "owner",
    fullName: "Owner Name",
    role: "owner",
    active: true,
    permissions: ["users.manage"],
    hasPin: true,
    createdAt: expect.any(String),
    updatedAt: expect.any(String),
  });
  expect(await client.FindByUsername(" OWNER ")).toEqual(user);
  expect(await client.GetUser(user.id)).toEqual(user);
  const table = db.table<StoredOwner, string>("users");
  const stored = await table.get(user.id);
  if (!stored) {
    throw new Error("Missing account");
  }
  const salts = new Set<string>();
  const checks = [
    ["password", owner.password],
    ["pin", owner.pin],
    ["recovery", recoveryCode],
  ] as const;
  await Promise.all(
    checks.map(async ([kind, value]) => {
      expect(stored[kind]).toEqual({
        version: 1,
        salt: expect.stringMatching(saltPattern),
        hash: expect.stringMatching(hashPattern),
      });
      salts.add(stored[kind].salt);
      expect(await client.VerifyCredential(user.id, kind, value)).toBe(true);
      expect(await client.VerifyCredential(user.id, kind, "invalid")).toBe(
        false
      );
    })
  );
  expect(salts.size).toBe(3);
  expect(
    await client.VerifyCredential(user.id, "password", owner.password.trim())
  ).toBe(false);
  expect(await table.get(user.id)).toEqual(stored);
});

test.each([...USER_TYPES])(
  "reads %s without PIN or recovery enrollment",
  async (role) => {
    const { db, client } = fixture();
    await db.table("users").add({ ...staff, role });
    expect(await client.GetUser(staff.id)).toMatchObject({
      role,
      hasPin: false,
    });
    expect(await client.VerifyCredential(staff.id, "pin", "0000")).toBe(false);
    expect(await client.VerifyCredential(staff.id, "recovery", "missing")).toBe(
      false
    );
  }
);

test("verifies a version one PBKDF2-SHA256 fixture derived independently with 600000 iterations", async () => {
  const { db, client } = fixture();
  await db.table("users").add(staff);
  expect(await client.VerifyCredential(staff.id, "password", "12345678")).toBe(
    true
  );
});

test("invalid stored metadata aborts identity updates", async () => {
  const { db, client } = fixture();
  const table = db.table("users");
  const invalid = { ...staff, role: "invalid" };
  await table.add(invalid);
  await expect(
    client.UpdateIdentity(staff.id, { fullName: "Changed" })
  ).rejects.toThrow();
  expect(await table.get(staff.id)).toEqual(invalid);
});

test.each([{ version: 2 }, { hash: "bad" }, { salt: "" }])(
  "rejects malformed or unsupported record %j",
  async (patch) => {
    const { db, client } = fixture();

    await db
      .table("users")
      .put({ ...staff, password: { ...staff.password, ...patch } });
    expect(
      await client.VerifyCredential(staff.id, "password", "12345678")
    ).toBe(false);
  }
);

test("rapid identity changes preserve credentials, permissions and unrelated fields", async () => {
  const { db, client } = fixture();
  const table = db.table("users");
  await table.add({
    ...staff,
    pin: staff.password,
    recovery: staff.password,
    permissions: ["users.manage"],
  });
  const before = await table.get(staff.id);
  await Promise.all([
    client.UpdateIdentity(staff.id, { username: " New " }),
    client.UpdateIdentity(staff.id, { fullName: " New Name " }),
  ]);
  expect(await table.get(staff.id)).toEqual({
    ...before,
    username: "new",
    fullName: "New Name",
    updatedAt: expect.any(String),
  });
  expect(await client.FindByUsername("staff")).toBeUndefined();
});

test("normalized collisions and invalid edits leave both accounts unchanged", async () => {
  const { db, client } = fixture();
  const table = db.table("users");
  await table.bulkAdd([staff, { ...staff, id: "other", username: "other" }]);
  const before = await table.toArray();
  await expect(
    client.UpdateIdentity(staff.id, {
      username: " OTHER ",
      fullName: "Changed",
    })
  ).rejects.toMatchObject({ name: "ConstraintError" });
  await expect(
    client.UpdateIdentity(staff.id, { username: " " })
  ).rejects.toThrow();
  expect(await table.toArray()).toEqual(before);
});

test("distinguishes missing accounts from unavailable storage", async () => {
  const { db, client } = fixture();
  expect(await client.GetUser("missing")).toBeUndefined();
  expect(
    await client.UpdateIdentity("missing", { username: "user" })
  ).toBeUndefined();
  expect(await client.VerifyCredential("missing", "pin", "0000")).toBe(false);
  db.close();
  await expect(client.GetUser("missing")).rejects.toThrow();
  await expect(client.FindByUsername("user")).rejects.toThrow();
});

test("unavailable Web Crypto cannot leave a partial account", async () => {
  const { db, client } = fixture();
  const original = globalThis.crypto;
  try {
    Object.defineProperty(globalThis, "crypto", { value: undefined });
    await expect(client.CreateInitialOwner(owner)).rejects.toThrow();
  } finally {
    Object.defineProperty(globalThis, "crypto", { value: original });
  }
  expect(await db.table("users").count()).toBe(0);
});

test.each([
  null,
  {},
  { ...staff.password, version: 2 },
  { ...staff.password, hash: "bad" },
])(
  "rejects malformed stored PIN %j instead of reporting enrollment",
  async (pin) => {
    const { db, client } = fixture();
    const table = db.table("users");
    const record = { ...staff, pin };
    await table.add(record);
    await expect(client.GetUser(staff.id)).rejects.toThrow();
    await expect(client.FindByUsername(staff.username)).rejects.toThrow();
    await expect(
      client.UpdateIdentity(staff.id, { fullName: "Changed" })
    ).rejects.toThrow();
    expect(await client.VerifyCredential(staff.id, "pin", "0000")).toBe(false);
    expect(await table.get(staff.id)).toEqual(record);
  }
);

test("normalizes supported username characters across registration, lookup and edits", async () => {
  const { client } = fixture();
  const result = await client.CreateInitialOwner({
    ...owner,
    username: " Owner_1.A-B ",
  });
  if (result.status !== "created") {
    throw new Error("Missing owner");
  }
  expect(result.user.username).toBe("owner_1.a-b");
  expect(await client.FindByUsername(" OWNER_1.A-B ")).toEqual(result.user);
  const changed = await client.UpdateIdentity(result.user.id, {
    username: " New-2.B_C ",
  });
  expect(changed?.username).toBe("new-2.b_c");
  expect(await client.FindByUsername("NEW-2.B_C")).toEqual(changed);
});

test.each(["two words", "a@b", "a/b", "café"])(
  "rejects unsupported username %s consistently",
  async (username) => {
    const { client, db } = fixture();
    await expect(
      client.CreateInitialOwner({ ...owner, username })
    ).resolves.toStrictEqual({ status: "invalidInput" });
    const table = db.table("users");
    expect(await table.count()).toBe(0);
    await table.add(staff);
    await expect(client.FindByUsername(username)).rejects.toThrow();
    await expect(
      client.UpdateIdentity(staff.id, { username })
    ).rejects.toThrow();
    expect(await table.get(staff.id)).toEqual(staff);
  }
);

test("repeated initialization preserves the original account and withholds the recovery code", async () => {
  const { db, client } = fixture();
  const first = await client.CreateInitialOwner(owner);
  expect(first.status).toBe("created");
  const table = db.table("users");
  const before = await table.toArray();
  expect(
    await client.CreateInitialOwner({ ...owner, username: "replacement" })
  ).toStrictEqual({ status: "alreadyInitialized" });
  expect(await client.CreateInitialOwner({ ...owner, pin: "" })).toStrictEqual({
    status: "invalidInput",
  });
  expect(await table.toArray()).toEqual(before);
});

test("unavailable storage returns only a storage error and permits retry after reopening", async () => {
  const { db, client } = fixture();
  await db.open();
  db.close();
  await expect(client.HasUsers()).rejects.toThrow();
  expect(await client.CreateInitialOwner(owner)).toStrictEqual({
    status: "storageError",
  });
  await db.open();
  expect(await db.table("users").count()).toBe(0);
  const retry = await client.CreateInitialOwner(owner);
  expect(retry.status).toBe("created");
});

test("failed settings write rolls back the Owner and permits retry", async () => {
  const { db, client } = fixture();
  const fail = () => {
    throw new Error("Write failed");
  };
  db.settings.hook("creating", fail);
  expect(
    await client.CreateInitialOwner(owner, { taxRate: 100 })
  ).toStrictEqual({ status: "storageError" });
  expect(await client.HasUsers()).toBe(false);
  expect(await db.settings.count()).toBe(0);
  db.settings.hook("creating").unsubscribe(fail);
  expect(
    (await client.CreateInitialOwner(owner, { taxRate: 100 })).status
  ).toBe("created");
  expect((await db.settings.get("default"))?.taxRate).toBe(100);
});
test.each([{ taxRate: -0.01 }, { taxRate: 100.01 }, { businessName: " " }])(
  "rejects invalid setup settings %j without writes",
  async (patch) => {
    const { db, client } = fixture();
    expect(await client.CreateInitialOwner(owner, patch)).toStrictEqual({
      status: "invalidInput",
    });
    expect(await client.HasUsers()).toBe(false);
    expect(await db.settings.count()).toBe(0);
  }
);
