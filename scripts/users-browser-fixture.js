import Dexie from "dexie";
import { StockriloDatabase } from "../src/db/database";
import { UsersClient } from "../src/modules/users/users.client";

function check(ok, message) {
  if (!ok) {
    throw new Error(message);
  }
}

function owner(username) {
  return {
    fullName: "Test Owner",
    username,
    password: crypto.randomUUID(),
    pin: "0042",
  };
}

export async function race(name, username) {
  const db = new StockriloDatabase(name);
  try {
    const result = await new UsersClient(db).CreateInitialOwner(
      owner(username)
    );
    check(
      result.status === "created" || !("recoveryCode" in result),
      "Unexpected recovery code"
    );
    return result.status;
  } finally {
    db.close();
  }
}

export async function checkPersistence(name) {
  const db = new StockriloDatabase(name);
  try {
    const users = db.table("users");
    const before = await users.toArray();
    check(before.length === 1, "Expected one persisted owner");
    const client = new UsersClient(db);
    const user = await client.GetUser(before[0].id);
    check(
      user?.role === "owner" && user.active && user.hasPin,
      "Missing enrolled owner"
    );
    db.close();
    await db.open();
    check(
      (await client.FindByUsername(user.username))?.id === user.id,
      "Reopen failed"
    );
    await users.add({
      ...before[0],
      id: crypto.randomUUID(),
      username: "reserved",
    });
    const snapshot = JSON.stringify(await users.toArray());
    let rejected = false;
    try {
      await client.UpdateIdentity(user.id, {
        username: " RESERVED ",
        fullName: "Changed",
      });
    } catch (error) {
      if (error.name !== "ConstraintError") {
        throw error;
      }
      rejected = true;
    }
    check(rejected, "Duplicate username accepted");
    check(
      JSON.stringify(await users.toArray()) === snapshot,
      "Rejected edit changed accounts"
    );
    const repeated = await client.CreateInitialOwner(owner("replacement"));
    check(
      repeated.status === "alreadyInitialized",
      "Repeated creation accepted"
    );
    check(
      JSON.stringify(await users.toArray()) === snapshot,
      "Rejected creation changed stored data"
    );
  } finally {
    db.close();
  }
}

async function measure(operation) {
  let frames = 0;
  let maxGap = 0;
  let last = performance.now();
  const start = last;
  let frame;
  function tick() {
    const now = performance.now();
    maxGap = Math.max(maxGap, now - last);
    last = now;
    frames += 1;
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  try {
    const value = await operation();
    const end = performance.now();
    return {
      value,
      metrics: {
        ms: Math.round(end - start),
        frames,
        maxGapMs: Math.round(Math.max(maxGap, end - last)),
      },
    };
  } finally {
    cancelAnimationFrame(frame);
  }
}

export async function benchmark() {
  const name = `users-benchmark-${crypto.randomUUID()}`;
  const legacy = new Dexie(name);
  const db = new StockriloDatabase(name);
  try {
    legacy.version(1).stores({ settings: "id" });
    const settings = {
      id: "default",
      businessName: "Test Shop",
      autoLockMinutes: 0,
    };
    await legacy.table("settings").add(settings);
    legacy.close();
    await db.open();
    check(
      db.verno === 6 &&
        (await db.sessions.count()) === 0 &&
        JSON.stringify(await db.settings.get("default")) ===
          JSON.stringify(settings),
      "Settings migration failed"
    );
    const client = new UsersClient(db);
    const input = owner("benchmark");
    const { value: result, metrics: create } = await measure(() =>
      client.CreateInitialOwner(input)
    );
    check(result.status === "created", "Owner creation failed");
    const timings = { create };
    const { id } = result.user;
    async function verify(kind, value) {
      const { value: valid, metrics } = await measure(() =>
        client.VerifyCredential(id, kind, value)
      );
      check(valid, "Valid credential rejected");
      timings[kind] = metrics;
      check(
        !(await client.VerifyCredential(id, kind, "invalid")),
        "Invalid credential accepted"
      );
    }
    await verify("password", input.password);
    await verify("pin", input.pin);
    await verify("recovery", result.recoveryCode);
    return timings;
  } finally {
    legacy.close();
    db.close();
    await db.delete();
  }
}
