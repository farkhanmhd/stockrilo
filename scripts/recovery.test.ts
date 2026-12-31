import { afterEach, expect, test } from "bun:test";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import { AuthClient } from "../src/modules/auth/auth.client";
import { UsersClient } from "../src/modules/users/users.client";

const owner = {
  fullName: "Owner",
  username: "owner",
  password: "Initial password",
  pin: "0123",
};
const newPassword = " 12345678 ";
const databases: StockriloDatabase[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) {
    db.close();
  }
});

async function fixture() {
  const options = { indexedDB: new IDBFactory(), IDBKeyRange };
  const db = new StockriloDatabase("recovery", options);
  databases.push(db);
  const users = new UsersClient(db);
  const auth = new AuthClient(users, db);
  const created = await users.CreateInitialOwner(owner, {
    businessName: "Test shop",
  });
  if (
    created.status !== "created" ||
    !(await auth.Login(owner.username, owner.password))
  ) {
    throw new Error("Missing signed-in owner");
  }
  return {
    db,
    options,
    users,
    auth,
    user: created.user,
    code: created.recoveryCode,
  };
}

async function snapshot(db: StockriloDatabase) {
  return {
    accounts: await db.table("users").toArray(),
    sessions: await db.sessions.toArray(),
    settings: await db.settings.toArray(),
  };
}

test("verification is read-only and reset rotates the code, revokes the session and preserves PIN and settings across reload", async () => {
  const { db, users, auth, user, code } = await fixture();
  const before = await snapshot(db);
  expect(await users.VerifyRecoveryCode(" OWNER ", ` ${code} `)).toBe(true);
  expect(await snapshot(db)).toEqual(before);
  const reset = await users.ResetPassword(" OWNER ", ` ${code} `, newPassword);
  if (reset.status !== "reset") {
    throw new Error(reset.status);
  }
  expect(reset.recoveryCode).not.toBe(code);
  db.close();
  await db.open();
  expect(await auth.GetActiveSession()).toBeNull();
  expect(await db.sessions.count()).toBe(0);
  expect(await db.settings.toArray()).toEqual(before.settings);
  const updated = await users.GetUser(user.id);
  expect(updated?.updatedAt).not.toBe(user.updatedAt);
  expect(updated).toEqual({ ...user, updatedAt: updated?.updatedAt });
  expect(await users.VerifyCredential(user.id, "pin", owner.pin)).toBe(true);
  expect(
    await users.VerifyRecoveryCode(owner.username, reset.recoveryCode)
  ).toBe(true);
  expect(await users.VerifyRecoveryCode(owner.username, code)).toBe(false);
  expect(
    await users.ResetPassword(owner.username, code, owner.password)
  ).toEqual({ status: "invalid" });
  expect(await auth.Login(owner.username, owner.password)).toBe(false);
  expect(await auth.Login(owner.username, newPassword.trim())).toBe(false);
  expect(await auth.Login(owner.username, newPassword)).toBe(true);
});

test("unknown accounts, missing or wrong codes and short passwords leave all data unchanged", async () => {
  const { users, db, code } = await fixture();
  const before = await snapshot(db);
  const invalidInputs = [
    ["missing", code],
    ["bad!", code],
    [owner.username, " "],
    [owner.username, "wrong"],
  ] as const;
  await Promise.all(
    invalidInputs.map(async ([username, value]) => {
      expect(await users.VerifyRecoveryCode(username, value)).toBe(false);
      expect(await users.ResetPassword(username, value, newPassword)).toEqual({
        status: "invalid",
      });
    })
  );
  expect(await users.ResetPassword(owner.username, code, " 1234567 ")).toEqual({
    status: "invalidPassword",
  });
  expect(await snapshot(db)).toEqual(before);
});

test("two connections using the same code commit exactly one password and replacement code", async () => {
  const { db, users, options, auth, code } = await fixture();
  const other = new StockriloDatabase(db.name, options);
  databases.push(other);
  await other.open();
  const remote = new UsersClient(other);
  const alternate = "Another password";
  const [first, second] = await Promise.all([
    users.ResetPassword(owner.username, code, newPassword),
    remote.ResetPassword(owner.username, code, alternate),
  ]);
  expect([first.status, second.status].sort()).toEqual(["invalid", "reset"]);
  const winner = first.status === "reset" ? first : second;
  if (winner.status !== "reset") {
    throw new Error("Missing reset result");
  }
  expect(await auth.GetActiveSession()).toBeNull();
  expect(
    await users.VerifyRecoveryCode(owner.username, winner.recoveryCode)
  ).toBe(true);
  expect(await auth.Login(owner.username, newPassword)).toBe(
    first.status === "reset"
  );
  expect(await auth.Login(owner.username, alternate)).toBe(
    second.status === "reset"
  );
});

test("an interrupted session revocation rolls back both credentials and leaves the code usable", async () => {
  const { db, users, code } = await fixture();
  const before = await snapshot(db);
  db.sessions.hook("deleting", () => {
    throw new Error("Simulated session deletion failure");
  });
  expect(await users.ResetPassword(owner.username, code, newPassword)).toEqual({
    status: "unavailable",
  });
  expect(await snapshot(db)).toEqual(before);
  expect(await users.VerifyRecoveryCode(owner.username, code)).toBe(true);
});
