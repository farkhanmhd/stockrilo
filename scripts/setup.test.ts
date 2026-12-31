import { expect, test } from "bun:test";
import {
  settingsPatch,
  validateStep,
} from "../src/components/auth/setup/model";

const draft = {
  fullName: "Owner",
  username: "Owner.1",
  password: "12345678",
  confirm: "12345678",
  pin: "0000",
  currency: "USD",
  language: "en",
  businessName: " Store ",
  address: "",
  phone: "",
  receiptFooter: "",
  taxEnabled: "yes",
  taxName: " VAT ",
  taxRate: "10",
  taxInclusive: "exclusive",
};
test("owner accepts eight characters and a mixed-case username", () => {
  expect(validateStep("owner", draft)).toBeUndefined();
});
test("owner rejects missing names and unsupported username characters", () => {
  expect(validateStep("owner", { ...draft, fullName: " " })).toEqual({
    fullName: "missingName",
  });
  expect(validateStep("owner", { ...draft, username: "bad username" })).toEqual(
    { username: "invalidUsername" }
  );
});
test("owner ignores outer spaces for password length but requires exact confirmation", () => {
  expect(
    validateStep("owner", {
      ...draft,
      password: " 1234567 ",
      confirm: " 1234567 ",
    })
  ).toEqual({ password: "shortPassword" });
  expect(validateStep("owner", { ...draft, confirm: "12345678 " })).toEqual({
    confirm: "passwordMismatch",
  });
});
test("business requires a nonblank name", () => {
  expect(validateStep("business", draft)).toBeUndefined();
  expect(validateStep("business", { ...draft, businessName: "  " })).toEqual({
    businessName: "missingBusiness",
  });
});
test("settings patch trims business data and excludes all credentials", () => {
  expect(settingsPatch(draft)).toEqual({
    businessName: "Store",
    currency: "USD",
    phone: "",
    address: "",
    receiptFooter: "",
    taxName: "VAT",
    taxEnabled: true,
    taxInclusive: false,
    taxRate: 10,
  });
});
for (const taxRate of ["0", "100", "0.01", "99,99"]) {
  test(`setup accepts tax rate ${taxRate}`, () => {
    const input = { ...draft, taxRate };
    expect(validateStep("tax", input)).toBeUndefined();
    expect(settingsPatch(input).taxRate).toBe(
      Number(taxRate.replace(",", "."))
    );
  });
}
for (const taxRate of ["-0.01", "100.01", "0.001", "", "1,2.3", "1e1", "NaN"]) {
  test(`setup rejects invalid tax rate "${taxRate}" before normalization`, () => {
    expect(validateStep("tax", { ...draft, taxRate })).toEqual({
      taxRate: "invalidRate",
    });
  });
}

test("disabling tax ignores an invalid draft until tax is enabled again", () => {
  const input = { ...draft, taxRate: "100.01", taxEnabled: "no" };
  expect(validateStep("tax", input)).toBeUndefined();
  expect(settingsPatch(input)).toEqual({
    businessName: "Store",
    currency: "USD",
    phone: "",
    address: "",
    receiptFooter: "",
    taxEnabled: false,
  });
  expect(validateStep("tax", { ...input, taxEnabled: "yes" })).toEqual({
    taxRate: "invalidRate",
  });
  expect(input.taxRate).toBe("100.01");
});

test("disabled tax preserves saved details and re-enabling uses the draft", () => {
  const saved = { taxName: "GST", taxInclusive: true, taxRate: 7 };
  const input = { ...draft, taxEnabled: "no", taxRate: "8,25" };
  expect({ ...saved, ...settingsPatch(input) }).toMatchObject({
    ...saved,
    taxEnabled: false,
  });
  expect(settingsPatch({ ...input, taxEnabled: "yes" })).toMatchObject({
    taxEnabled: true,
    taxName: "VAT",
    taxInclusive: false,
    taxRate: 8.25,
  });
});

test("empty owner fields report all errors on the same submission", () => {
  expect(
    validateStep("owner", {
      ...draft,
      fullName: "",
      username: "",
      password: "",
      confirm: "",
    })
  ).toEqual({
    fullName: "missingName",
    username: "invalidUsername",
    password: "shortPassword",
    confirm: "passwordMismatch",
  });
});
test("later fields do not block owner validation", () => {
  expect(
    validateStep("owner", { ...draft, businessName: "", taxRate: "" })
  ).toBeUndefined();
});
