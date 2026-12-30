import { expect, test } from "bun:test";
import {
  currencyOptions,
  filterCurrencyOptions,
} from "../src/lib/localization.ts";

test("currency search accepts localized names and stable codes", () => {
  for (const locale of ["en", "id"]) {
    const options = currencyOptions(locale);
    const idr = options.find((option) => option.value === "IDR");
    expect(filterCurrencyOptions(options, "  idR ")).toContain(idr);
    expect(filterCurrencyOptions(options, "rupiah")).toContain(idr);
    expect(filterCurrencyOptions(options, "no-such-currency")).toHaveLength(0);
  }
});
