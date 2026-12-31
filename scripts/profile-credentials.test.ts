import { expect, test } from "bun:test";
import {
  selectPin,
  validatePasswords,
} from "../src/components/profile/credential-model";

const valid = {
  currentPassword: "original",
  newPassword: "12345678",
  confirmPassword: "12345678",
};

test("password change requires each password field", () => {
  expect(
    validatePasswords({
      currentPassword: " ",
      newPassword: "",
      confirmPassword: " ",
    })
  ).toEqual({
    currentPassword: "pages.login.passwordRequired",
    newPassword: "pages.login.passwordRequired",
    confirmPassword: "pages.login.passwordRequired",
  });
});

test("seven characters plus surrounding spaces still fail password validation", () => {
  expect(
    validatePasswords({
      ...valid,
      newPassword: " 1234567 ",
      confirmPassword: " 1234567 ",
    })
  ).toEqual({ newPassword: "pages.setup.shortPassword" });
});

test("eight or more non-padding characters meet the password minimum", () => {
  expect(validatePasswords(valid)).toBeUndefined();
  expect(
    validatePasswords({
      ...valid,
      newPassword: " 123456789 ",
      confirmPassword: " 123456789 ",
    })
  ).toBeUndefined();
});

test("password confirmation compares the entire value including whitespace", () => {
  expect(validatePasswords({ ...valid, confirmPassword: "12345678 " })).toEqual(
    { confirmPassword: "pages.setup.passwordMismatch" }
  );
});

const verified = { currentPin: "0123", version: "revision-1" };

test("PIN selection preserves leading zeros through exact confirmation", () => {
  const next = selectPin({ ...verified, step: "new", mismatch: false }, "0000");
  const confirmation = {
    ...verified,
    step: "confirm",
    newPin: "0000",
  } as const;
  expect(next).toEqual(confirmation);
  expect(selectPin(confirmation, "0000")).toBe("save");
});

test("confirmation mismatch discards the selected PIN and allows a new choice", () => {
  const next = selectPin(
    { ...verified, step: "confirm", newPin: "0000" },
    "0001"
  );
  const retry = { ...verified, step: "new", mismatch: true } as const;
  expect(next).toEqual(retry);
  expect(selectPin(retry, "9999")).toEqual({
    ...verified,
    step: "confirm",
    newPin: "9999",
  });
});
