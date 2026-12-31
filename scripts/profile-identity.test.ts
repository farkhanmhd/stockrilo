import { afterEach, beforeEach, expect, jest, mock, test } from "bun:test";
import type { ProfileResult } from "../src/modules/auth/auth.client";
import {
  hasIdentityChanges,
  identityErrors,
  scheduleValidation,
} from "../src/modules/users/hooks/identity-validation";

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

test("pending name and username edits guard navigation before validation", () => {
  const original = { fullName: "Ada", username: "ada" };
  expect(hasIdentityChanges({ ...original, username: "new" }, original)).toBe(
    true
  );
  expect(hasIdentityChanges({ ...original, fullName: "" }, original)).toBe(
    true
  );
  expect(
    hasIdentityChanges({ ...original, fullName: "Ada Lovelace" }, original)
  ).toBe(true);
  expect(hasIdentityChanges(original, original)).toBe(false);
});

test("normalization for navigation preserves whitespace in a focused draft", () => {
  const original = { fullName: "Ada", username: "ada" };
  const draft = { fullName: "Ada ", username: " ADA " };
  expect(hasIdentityChanges(draft, original)).toBe(false);
  expect(draft.fullName).toBe("Ada ");
  draft.fullName += "Lovelace";
  expect(hasIdentityChanges(draft, original)).toBe(true);
  expect(draft.fullName).toBe("Ada Lovelace");
});

test("identity validation waits until exactly 600ms after the latest edit", () => {
  const validate = mock(
    async (): Promise<ProfileResult> => ({ status: "unchanged" })
  );
  const cancel = scheduleValidation(validate, mock());
  jest.advanceTimersByTime(599);
  expect(validate).not.toHaveBeenCalled();
  cancel();
  const latest = mock(
    async (): Promise<ProfileResult> => ({ status: "unchanged" })
  );
  scheduleValidation(latest, mock());
  jest.advanceTimersByTime(599);
  expect(validate).not.toHaveBeenCalled();
  expect(latest).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(latest).toHaveBeenCalledTimes(1);
});

test("discarded drafts ignore late approval responses", async () => {
  const pending = Promise.withResolvers<ProfileResult>();
  const receive = mock();
  const cancel = scheduleValidation(() => pending.promise, receive);
  jest.advanceTimersByTime(600);
  cancel();
  pending.resolve({ status: "ok", version: "old" });
  await pending.promise;
  await Promise.resolve();
  expect(receive).not.toHaveBeenCalled();
});

test("identity errors distinguish blank fields from malformed usernames", () => {
  expect(identityErrors({ fullName: "  ", username: " " })).toEqual({
    fullName: "pages.setup.missingName",
    username: "pages.login.usernameRequired",
  });
  expect(identityErrors({ fullName: " A ", username: "a b" })).toEqual({
    username: "pages.login.invalidUsername",
  });
  expect(identityErrors({ fullName: " A ", username: " A._-1 " })).toEqual({});
});
