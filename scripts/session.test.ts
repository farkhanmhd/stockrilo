import { afterEach, expect, test } from "bun:test";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import { AuthClient } from "../src/modules/auth/auth.client";
import type { User } from "../src/modules/users/users.client";

const owner: User = {
  id: "owner-id",
  active: true,
  fullName: "Test Owner",
  username: "owner",
  role: "owner",
  hasPin: true,
  permissions: ["users.manage"],
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
};

const password = "Test password";
const databases: StockriloDatabase[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) {
    db.close();
  }
});
function fixture() {
  const options = { indexedDB: new IDBFactory(), IDBKeyRange };
  const db = new StockriloDatabase("session-test", options);
  databases.push(db);
  const accounts = new Map([[owner.id, owner]]);
  const users = {
    GetUser: (id: string) => Promise.resolve(accounts.get(id)),
    FindByUsername: (username: string) =>
      Promise.resolve(
        username.trim().toLowerCase() === owner.username
          ? accounts.get(owner.id)
          : undefined
      ),
    VerifyCredential: (id: string, kind: string, value: string) =>
      Promise.resolve(
        id === owner.id && kind === "password" && value === password
      ),
  };
  const client = new AuthClient(users, db);
  return { accounts, client, db, users, options };
}

test("a remembered login stores only session metadata and logout preserves unrelated data", async () => {
  const { client, db, users } = fixture();
  const preference = { id: "default", theme: "dark" };
  await db.table("settings").put(preference);
  expect(await client.GetSession()).toBeNull();
  expect(await client.Login(" Owner ", password)).toBe(true);
  db.close();
  await db.open();
  const reopened = new AuthClient(users, db);
  const current = await reopened.GetSession();
  const metadata = {
    id: expect.any(String),
    userId: owner.id,
    locked: false,
    lastActivity: expect.any(Number),
  };
  expect(current).toEqual({
    ...metadata,
    username: owner.username,
    name: owner.fullName,
  });
  if (!current) {
    throw new Error("Missing session");
  }
  expect(await db.sessions.toArray()).toEqual([
    { ...metadata, id: current.id, lastActivity: current.lastActivity },
  ]);
  expect(await reopened.GetActiveSessionId()).toBe(current.id);
  await reopened.Logout(current.id);
  await reopened.Logout(current.id);
  expect(await client.GetSession()).toBeNull();
  expect(await db.settings.get("default")).toEqual(preference);
  expect(await db.sessions.count()).toBe(0);
});

test("a stale logout cannot remove the replacement session", async () => {
  const { client } = fixture();
  await client.Login(owner.username, password);
  const first = await client.GetSession();
  if (!first) {
    throw new Error("Missing first session");
  }
  await client.Login(owner.username, password);
  const second = await client.GetSession();
  expect(second?.id).not.toBe(first.id);
  await client.Logout(first.id);
  expect(await client.GetSession()).toEqual(second);
});

test("logout during account lookup cannot restore the previous session", async () => {
  const { client, users, db } = fixture();
  await client.Login(owner.username, password);
  const session = await client.GetSession();
  if (!session) {
    throw new Error("Missing session");
  }
  const reader = new AuthClient(
    {
      ...users,
      GetUser: async (id: string) => {
        await client.Logout(session.id);
        return users.GetUser(id);
      },
    },
    db
  );
  expect(await reader.GetSession()).toBeNull();
  expect(await db.sessions.count()).toBe(0);
});

test("ambiguous stored sessions require a new login that replaces all rows", async () => {
  const { client, db } = fixture();
  await client.Login(owner.username, password);
  const session = await db.sessions.toCollection().first();
  if (!session) {
    throw new Error("Missing session");
  }
  await db.sessions.add({ ...session, id: crypto.randomUUID() });
  expect(await client.GetSession()).toBeNull();
  expect(await client.Login(owner.username, password)).toBe(true);
  expect(await db.sessions.count()).toBe(1);
  expect(await client.GetSession()).not.toBeNull();
});

test.each([
  ["missing", password],
  ["bad name", password],
  [" ", password],
  ["owner", ""],
  ["owner", "Wrong password"],
])(
  "invalid credentials for %s leave an existing session unchanged",
  async (username, attempt) => {
    const { client, db } = fixture();
    await client.Login(owner.username, password);
    const saved = await db.sessions.toArray();
    expect(await client.Login(username, attempt)).toBe(false);
    expect(await db.sessions.toArray()).toEqual(saved);
  }
);

for (const flag of ["active", "hasPin"] as const) {
  test(`an account with ${flag} disabled cannot resume or start a session`, async () => {
    const { client, accounts, db } = fixture();
    await client.Login(owner.username, password);
    accounts.set(owner.id, { ...owner, [flag]: false });
    expect(await client.GetActiveSessionId()).toBeNull();
    expect(await db.sessions.count()).toBe(1);
    expect(await client.GetSession()).toBeNull();
    expect(await client.Login(owner.username, password)).toBe(false);
    expect(await db.sessions.count()).toBe(0);
  });
}

test("deleted accounts invalidate their session", async () => {
  const { client, accounts, db } = fixture();
  await client.Login(owner.username, password);
  accounts.clear();
  expect(await client.GetSession()).toBeNull();
  expect(await db.sessions.count()).toBe(0);
});

test.each([
  { id: "" },
  { userId: "" },
  { locked: true },
  { lastActivity: 0 },
  { lastActivity: Date.now() + 60_000 },
  { password },
])("invalid session fields fail closed (%#)", async (patch) => {
  const { client, db } = fixture();
  await client.Login(owner.username, password);
  const session = await db.sessions.toCollection().first();
  await db.sessions.clear();
  await db.table("sessions").put({ ...session, ...patch });
  expect(await client.GetSession()).toBeNull();
});

test("incomplete stored session fails closed", async () => {
  const { client, db } = fixture();
  await db.table("sessions").put({ id: crypto.randomUUID() });
  expect(await client.GetSession()).toBeNull();
});

test("storage failures propagate and a failed logout can be retried", async () => {
  const { client, db } = fixture();
  await client.Login(owner.username, password);
  const session = await client.GetSession();
  if (!session) {
    throw new Error("Missing session");
  }
  db.close();
  await expect(client.GetSession()).rejects.toThrow();
  await expect(client.Login(owner.username, password)).rejects.toThrow();
  await expect(client.Logout(session.id)).rejects.toThrow();
  await db.open();
  expect(await client.GetSession()).toEqual(session);
  await client.Logout(session.id);
  expect(await client.GetSession()).toBeNull();
});

test("failed replacement restores the current session", async () => {
  const { client, db } = fixture();
  await client.Login(owner.username, password);
  const first = await client.GetSession();
  expect(first).not.toBeNull();
  db.sessions.hook("creating", () => {
    throw new Error("Write failed");
  });
  await expect(client.Login(owner.username, password)).rejects.toThrow();
  expect(await client.GetSession()).toEqual(first);
  expect(await db.sessions.count()).toBe(1);
});

test("concurrent logins across connections leave one shared session", async () => {
  const { client, db, users, options } = fixture();
  const second = new StockriloDatabase(db.name, options);
  databases.push(second);
  const other = new AuthClient(users, second);
  expect(
    await Promise.all([
      client.Login(owner.username, password),
      other.Login(owner.username, password),
    ])
  ).toEqual([true, true]);
  expect(await db.sessions.count()).toBe(1);
  const current = await client.GetSession();
  expect(current).not.toBeNull();
  expect(await other.GetSession()).toEqual(current);
});
