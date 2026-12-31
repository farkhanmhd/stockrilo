import { afterEach, expect, test } from "bun:test";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { StockriloDatabase } from "../src/db/database";
import { AuthClient } from "../src/modules/auth/auth.client";
import {
  USER_RESET_PASSWORD,
  UsersClient,
} from "../src/modules/users/users.client";

const owner = {
  fullName: "Owner",
  username: "owner",
  password: "owner-test",
  pin: "0123",
};
const employee = {
  fullName: "Taylor Smith",
  username: "taylor",
  role: "employee",
  password: "staff-test",
} as const;
const edit = {
  fullName: "Taylor Jones",
  username: employee.username,
  role: "cashier",
} as const;
const databases: StockriloDatabase[] = [];

afterEach(() => {
  for (const db of databases.splice(0)) {
    db.close();
  }
});

async function fixture() {
  const db = new StockriloDatabase("user-management", {
    indexedDB: new IDBFactory(),
    IDBKeyRange,
  });
  databases.push(db);
  const users = new UsersClient(db);
  const auth = new AuthClient(users, db);
  const created = await users.CreateInitialOwner(owner);
  if (created.status !== "created") {
    throw new Error("Owner creation failed");
  }
  await auth.Login(owner.username, owner.password);
  const session = await auth.GetActiveSessionId();
  if (!session) {
    throw new Error("Owner login failed");
  }
  const result = await users.CreateUser(session, employee);
  if (result.status !== "ok") {
    throw new Error("Employee creation failed");
  }
  return {
    db,
    users,
    auth,
    session,
    recoveryCode: created.recoveryCode,
    account: created.user,
    user: result.user,
  };
}

test("the sole owner cannot be demoted or deactivated by another user", async () => {
  const { users, auth, account, user } = await fixture();
  await auth.CompleteLogin(user.id, employee.username, employee.password, {
    pin: "6789",
    version: user.updatedAt,
  });
  const session = await auth.GetActiveSession();
  if (session?.userId !== user.id) {
    throw new Error("Employee login failed");
  }
  const changes = {
    fullName: owner.fullName,
    username: owner.username,
    role: "employee",
  } as const;
  expect(
    (
      await users.UpdateUser(
        session.id,
        account.id,
        changes,
        "6789",
        account.updatedAt
      )
    ).status
  ).toBe("lastOwner");
  expect(
    (
      await users.SetUserActive(
        session.id,
        account.id,
        false,
        account.updatedAt
      )
    ).status
  ).toBe("lastOwner");
  expect(await users.GetUser(account.id)).toEqual(account);
});

test("deactivation reserves normalized usernames and reactivation restores sign-in", async () => {
  const { users, auth, session, user } = await fixture();
  const disabled = await users.SetUserActive(
    session,
    user.id,
    false,
    user.updatedAt
  );
  if (disabled.status !== "ok") {
    throw new Error("Deactivation failed");
  }
  expect(
    (await users.CreateUser(session, { ...employee, username: " TAYLOR " }))
      .status
  ).toBe("duplicateUsername");
  expect(
    (await auth.BeginLogin(employee.username, employee.password)).status
  ).toBe("invalid");
  expect(await users.GetUser(user.id)).toEqual(disabled.user);
  expect(
    (await users.SetUserActive(session, user.id, true, disabled.user.updatedAt))
      .status
  ).toBe("ok");
  expect(
    (await auth.BeginLogin(employee.username, employee.password)).status
  ).toBe("pinRequired");
});

test("an incorrect approval PIN leaves identity and credentials unchanged", async () => {
  const { users, session, user } = await fixture();
  expect(
    (await users.UpdateUser(session, user.id, edit, "1234", user.updatedAt))
      .status
  ).toBe("incorrectPin");
  const kinds = ["password", "pin"] as const;
  await Promise.all(
    kinds.map(async (kind) => {
      expect(
        (
          await users.ResetUserCredential(
            session,
            user.id,
            kind,
            "1234",
            user.updatedAt
          )
        ).status
      ).toBe("incorrectPin");
    })
  );
  expect(await users.GetUser(user.id)).toEqual(user);
  expect(
    await users.VerifyCredential(user.id, "password", employee.password)
  ).toBe(true);
});

test("a concurrent change invalidates pending activation, edit and reset confirmations", async () => {
  const { users, session, user } = await fixture();
  const saved = await users.UpdateUser(
    session,
    user.id,
    edit,
    owner.pin,
    user.updatedAt
  );
  if (saved.status !== "ok") {
    throw new Error("Update failed");
  }
  expect(
    (await users.SetUserActive(session, user.id, false, user.updatedAt)).status
  ).toBe("stale");
  expect(
    (
      await users.UpdateUser(
        session,
        user.id,
        employee,
        owner.pin,
        user.updatedAt
      )
    ).status
  ).toBe("stale");
  expect(
    (
      await users.ResetUserCredential(
        session,
        user.id,
        "password",
        owner.pin,
        user.updatedAt
      )
    ).status
  ).toBe("stale");
  expect(await users.GetUser(user.id)).toEqual(saved.user);
  expect(
    await users.VerifyCredential(user.id, "password", employee.password)
  ).toBe(true);
});

test("leaving first login before PIN enrollment creates no session or persistent changes", async () => {
  const { auth, db, users, session, user } = await fixture();
  await auth.Logout(session);
  expect(
    (await auth.BeginLogin(employee.username, employee.password)).status
  ).toBe("pinRequired");
  db.close();
  await db.open();
  expect(await auth.GetSession()).toBeNull();
  expect(await users.GetUser(user.id)).toEqual(user);
  expect(
    (
      await auth.CompleteLogin(user.id, employee.username, employee.password, {
        pin: "0000",
        version: user.updatedAt,
      })
    ).status
  ).toBe("ok");
  expect((await auth.GetSession())?.userId).toBe(user.id);
});

test("only one concurrent first login can enroll a PIN", async () => {
  const { auth, users, user, session } = await fixture();
  await auth.Logout(session);
  const pins = ["0123", "9999"];
  const results = await Promise.all(
    pins.map((pin) =>
      auth.CompleteLogin(user.id, employee.username, employee.password, {
        pin,
        version: user.updatedAt,
      })
    )
  );
  expect(results.map((result) => result.status).sort()).toEqual([
    "invalid",
    "ok",
  ]);
  await Promise.all(
    pins.map(async (pin, index) => {
      expect(await users.VerifyCredential(user.id, "pin", pin)).toBe(
        results[index]?.status === "ok"
      );
    })
  );
  expect((await auth.GetSession())?.userId).toBe(user.id);
});

test("a reset password and missing PIN must both be replaced before opening a session", async () => {
  const { users, auth, user, session, db } = await fixture();
  expect(
    (
      await users.ResetUserCredential(
        session,
        user.id,
        "password",
        owner.pin,
        user.updatedAt
      )
    ).status
  ).toBe("ok");
  await auth.Logout(session);
  db.close();
  await db.open();
  const login = await auth.BeginLogin(employee.username, USER_RESET_PASSWORD);
  if (login.status !== "passwordRequired") {
    throw new Error("Password setup missing");
  }
  expect(login).toMatchObject({
    status: "passwordRequired",
    userId: user.id,
    needsPin: true,
  });
  const complete = (values: { pin?: string; newPassword?: string }) =>
    auth.CompleteLogin(user.id, employee.username, USER_RESET_PASSWORD, {
      ...values,
      version: login.version,
    });
  const pin = "4567";
  const newPassword = "new-pass";
  const invalidInputs = [
    { pin },
    { newPassword },
    { pin, newPassword: USER_RESET_PASSWORD },
    { pin, newPassword: "shorter" },
  ];
  await Promise.all(
    invalidInputs.map(async (invalid) => {
      expect((await complete(invalid)).status).toBe("invalid");
    })
  );
  expect(await auth.GetSession()).toBeNull();
  expect((await users.GetUser(user.id))?.hasPin).toBe(false);
  expect((await complete({ newPassword, pin })).status).toBe("ok");
  expect((await auth.GetSession())?.userId).toBe(user.id);
  expect(await users.VerifyCredential(user.id, "pin", pin)).toBe(true);
  expect(await auth.Login(employee.username, USER_RESET_PASSWORD)).toBe(false);
  expect(await auth.Login(employee.username, newPassword)).toBe(true);
});

test("password replacement preserves an enrolled PIN and rejects an attempted overwrite", async () => {
  const { users, auth, user } = await fixture();
  const pin = "4321";
  const enrolled = await auth.CompleteLogin(
    user.id,
    employee.username,
    employee.password,
    { pin, version: user.updatedAt }
  );
  if (enrolled.status !== "ok") {
    throw new Error("PIN enrollment failed");
  }
  await auth.Login(owner.username, owner.password);
  const session = await auth.GetActiveSessionId();
  if (!session) {
    throw new Error("Owner login failed");
  }
  expect(
    (
      await users.ResetUserCredential(
        session,
        user.id,
        "password",
        owner.pin,
        enrolled.user.updatedAt
      )
    ).status
  ).toBe("ok");
  await auth.Logout(session);
  const login = await auth.BeginLogin(employee.username, USER_RESET_PASSWORD);
  if (login.status !== "passwordRequired") {
    throw new Error("Password setup missing");
  }
  expect(login).toMatchObject({
    status: "passwordRequired",
    userId: user.id,
    needsPin: false,
  });
  const newPassword = "new-pass";
  expect(
    (
      await auth.CompleteLogin(
        user.id,
        employee.username,
        USER_RESET_PASSWORD,
        { pin: "9999", newPassword, version: login.version }
      )
    ).status
  ).toBe("invalid");
  expect(await auth.GetSession()).toBeNull();
  expect(
    (
      await auth.CompleteLogin(
        user.id,
        employee.username,
        USER_RESET_PASSWORD,
        { newPassword, version: login.version }
      )
    ).status
  ).toBe("ok");
  expect(await users.VerifyCredential(user.id, "pin", pin)).toBe(true);
  expect((await auth.GetSession())?.userId).toBe(user.id);
});

test("a stale first login leaves the newer account untouched until a fresh login", async () => {
  const { users, auth, user, session } = await fixture();
  const login = await auth.BeginLogin(employee.username, employee.password);
  if (login.status !== "pinRequired") {
    throw new Error("PIN setup missing");
  }
  const saved = await users.UpdateUser(
    session,
    user.id,
    edit,
    owner.pin,
    user.updatedAt
  );
  if (saved.status !== "ok") {
    throw new Error("Employee update failed");
  }
  await auth.Logout(session);
  const complete = (version: string) =>
    auth.CompleteLogin(user.id, employee.username, employee.password, {
      version,
      pin: "9876",
    });
  expect((await complete(login.version)).status).toBe("invalid");
  expect(await users.GetUser(user.id)).toEqual(saved.user);
  expect(await auth.GetSession()).toBeNull();
  const retry = await auth.BeginLogin(employee.username, employee.password);
  if (retry.status !== "pinRequired") {
    throw new Error("Retry missing");
  }
  expect(retry.version).toBe(saved.user.updatedAt);
  expect((await complete(retry.version)).status).toBe("ok");
  expect((await auth.GetSession())?.userId).toBe(user.id);
});

test("owner recovery keeps the recovery code usable after rejecting the temporary password", async () => {
  const { users, auth, user, account, recoveryCode } = await fixture();
  const pin = "6789";
  await auth.CompleteLogin(user.id, employee.username, employee.password, {
    version: user.updatedAt,
    pin,
  });
  const session = await auth.GetActiveSession();
  if (session?.userId !== user.id) {
    throw new Error("Employee login failed");
  }
  const reset = await users.ResetUserCredential(
    session.id,
    account.id,
    "password",
    pin,
    account.updatedAt
  );
  expect(reset.status).toBe("ok");
  await auth.Logout(session.id);
  const pending = await users.GetUser(account.id);
  expect(pending?.mustChangePassword).toBe(true);
  const recover = (password: string) =>
    users.ResetPassword(owner.username, recoveryCode, password);
  expect((await recover(USER_RESET_PASSWORD)).status).toBe("invalidPassword");
  expect((await recover(` ${USER_RESET_PASSWORD} `)).status).toBe(
    "invalidPassword"
  );
  expect(await users.GetUser(account.id)).toEqual(pending);
  expect((await recover("owner-recovered")).status).toBe("reset");
  expect(await users.VerifyRecoveryCode(owner.username, recoveryCode)).toBe(
    false
  );
  expect(await auth.Login(owner.username, USER_RESET_PASSWORD)).toBe(false);
  expect(await auth.Login(owner.username, "owner-recovered")).toBe(true);
});
