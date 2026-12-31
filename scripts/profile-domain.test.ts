import { afterEach, expect, test } from "bun:test";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import { AuthClient } from "../src/modules/auth/auth.client";
import { UsersClient } from "../src/modules/users/users.client";

const owner = {
  fullName: "Owner",
  username: "owner",
  password: "password",
  pin: "0123",
};
const draft = { fullName: "  New Owner  ", username: "  Other.Name_1-  " };
const databases: StockriloDatabase[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) {
    database.close();
  }
});

async function fixture() {
  const options = { indexedDB: new IDBFactory(), IDBKeyRange };
  const db = new StockriloDatabase("profile", options);
  databases.push(db);
  const users = new UsersClient(db);
  const auth = new AuthClient(users, db);
  const created = await users.CreateInitialOwner(owner);
  if (created.status !== "created") {
    throw new Error("Missing account");
  }
  await auth.Login(owner.username, owner.password);
  const id = await auth.GetActiveSessionId();
  if (!id) {
    throw new Error("Missing session");
  }
  const { user, recoveryCode } = created;
  return {
    auth,
    users,
    db,
    id,
    options,
    user,
    version: user.updatedAt,
    recoveryCode,
  };
}

test("invalid, duplicate and unchanged identities never write", async () => {
  const { auth, id, version, db } = await fixture();
  const accounts = db.table("users");
  await accounts.add({ id: "staff", username: "staff" });
  const before = await accounts.toArray();
  await Promise.all(
    [
      { ...draft, username: "bad!" },
      { ...draft, fullName: " " },
      { ...draft, username: " " },
    ].map(async (identity) => {
      expect((await auth.ValidateIdentity(id, identity)).status).toBe(
        "invalidInput"
      );
    })
  );
  const unchanged = { fullName: " Owner ", username: " OWNER " };
  expect((await auth.ValidateIdentity(id, unchanged)).status).toBe("unchanged");
  expect((await auth.UpdateProfile(id, version, unchanged)).status).toBe(
    "unchanged"
  );
  const duplicate = { ...draft, username: " STAFF " };
  expect((await auth.ValidateIdentity(id, duplicate)).status).toBe(
    "duplicateUsername"
  );
  expect((await auth.UpdateProfile(id, version, duplicate)).status).toBe(
    "duplicateUsername"
  );
  expect(await accounts.toArray()).toEqual(before);
});

test("the active session saves normalized identity without a PIN and preserves credentials across reload", async () => {
  const { auth, users, id, db, user, version, recoveryCode } = await fixture();
  expect(await auth.ValidateIdentity(id, draft)).toEqual({
    status: "ok",
    version,
  });
  expect(
    (await auth.UpdateProfile(crypto.randomUUID(), version, draft)).status
  ).toBe("stale");
  expect(await users.GetUser(user.id)).toEqual(user);
  expect((await auth.UpdateProfile(id, version, draft)).status).toBe("ok");
  db.close();
  await db.open();
  expect(await auth.GetActiveSession()).toMatchObject({
    id,
    name: "New Owner",
    username: "other.name_1-",
  });
  expect(await users.VerifyCredential(user.id, "pin", owner.pin)).toBe(true);
  expect(await users.VerifyCredential(user.id, "recovery", recoveryCode)).toBe(
    true
  );
  expect(await auth.Login("other.name_1-", owner.password)).toBe(true);
});

test("account writes during an approval invalidate its version", async () => {
  const { auth, users, user, id, version } = await fixture();
  await users.UpdateIdentity(user.id, { fullName: "Changed elsewhere" });
  expect((await auth.UpdateProfile(id, version, draft)).status).toBe("stale");
  expect((await auth.ChangePin(id, version, owner.pin, "0000")).status).toBe(
    "stale"
  );
  expect(await users.GetUser(user.id)).toMatchObject({
    fullName: "Changed elsewhere",
    username: owner.username,
  });
});

test("parallel identity updates from separate connections only commit once", async () => {
  const { auth, id, version, db, options } = await fixture();
  const remote = new StockriloDatabase(db.name, options);
  databases.push(remote);
  const other = new AuthClient(new UsersClient(remote), remote);
  const results = await Promise.all([
    auth.UpdateProfile(id, version, draft),
    other.UpdateProfile(id, version, { ...draft, fullName: "Other" }),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual([
    "ok",
    "stale",
  ]);
});

test("a logout in another connection while approving prevents the pending write", async () => {
  const { auth, users, user, id, version, db, options } = await fixture();
  const remote = new StockriloDatabase(db.name, options);
  databases.push(remote);
  const other = new AuthClient(new UsersClient(remote), remote);
  await remote.open();
  const pending = auth.ChangePin(id, version, owner.pin, "0000");
  await other.Logout(id);
  expect((await pending).status).toBe("stale");
  expect(await users.GetUser(user.id)).toEqual(user);
  expect(await users.VerifyCredential(user.id, "pin", owner.pin)).toBe(true);
  expect(await auth.GetActiveSession()).toBeNull();
});

test("password replacement requires the current password, eight non-padding characters and the PIN", async () => {
  const { auth, id, version, db } = await fixture();
  const accounts = db.table("users");
  const before = await accounts.toArray();
  expect(
    (await auth.VerifyProfileCredential(id, "password", "wrong")).status
  ).toBe("incorrectPassword");
  expect(
    (await auth.ChangePassword(id, version, "wrong", "12345678", owner.pin))
      .status
  ).toBe("incorrectPassword");
  expect(
    (
      await auth.ChangePassword(
        id,
        version,
        owner.password,
        " 1234567 ",
        owner.pin
      )
    ).status
  ).toBe("invalidInput");
  expect(
    (await auth.ChangePassword(id, version, owner.password, "12345678", "1111"))
      .status
  ).toBe("incorrectPin");
  expect(await accounts.toArray()).toEqual(before);
});

test("password and PIN changes preserve whitespace, leading zeros, recovery and session", async () => {
  const { auth, users, id, version, user, db, recoveryCode } = await fixture();
  const newPassword = " 12345678 ";
  expect(
    await auth.VerifyProfileCredential(id, "password", owner.password)
  ).toEqual({ status: "ok", version });
  const result = await auth.ChangePassword(
    id,
    version,
    owner.password,
    newPassword,
    owner.pin
  );
  if (result.status !== "ok") {
    throw new Error(result.status);
  }
  expect(await auth.VerifyProfileCredential(id, "pin", owner.pin)).toEqual(
    result
  );
  expect(
    (await auth.ChangePin(id, result.version, owner.pin, "0000")).status
  ).toBe("ok");
  db.close();
  await db.open();
  expect(await auth.GetActiveSessionId()).toBe(id);
  expect(await users.VerifyCredential(user.id, "recovery", recoveryCode)).toBe(
    true
  );
  expect(await users.VerifyCredential(user.id, "pin", owner.pin)).toBe(false);
  expect(await users.VerifyCredential(user.id, "pin", "0000")).toBe(true);
  expect(await auth.Login(owner.username, owner.password)).toBe(false);
  expect(await auth.Login(owner.username, newPassword.trim())).toBe(false);
  expect(await auth.Login(owner.username, newPassword)).toBe(true);
});

test("malformed new PINs, incorrect current PIN and write failures preserve the record", async () => {
  const { auth, id, version, db } = await fixture();
  const accounts = db.table("users");
  const before = await accounts.toArray();
  expect((await auth.ChangePin(id, version, "1111", "0000")).status).toBe(
    "incorrectPin"
  );
  await Promise.all(
    ["123", "12345", "12x4"].map(async (pin) => {
      expect((await auth.ChangePin(id, version, owner.pin, pin)).status).toBe(
        "invalidInput"
      );
    })
  );
  accounts.hook("updating", () => {
    throw new Error("Simulated write failure");
  });
  expect((await auth.ChangePin(id, version, owner.pin, "0000")).status).toBe(
    "storageError"
  );
  expect(await accounts.toArray()).toEqual(before);
  expect(await auth.GetActiveSessionId()).toBe(id);
});
