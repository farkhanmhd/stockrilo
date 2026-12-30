import { expect, test } from "bun:test";
import { mobileDestinations } from "../src/lib/app-navigation";

test("the dock follows the prototype order and links to existing app sections", () => {
  expect(
    mobileDestinations.map(({ slug, labelKey }) => [slug, labelKey])
  ).toEqual([
    ["", "layouts.mobileDock.home"],
    ["point-of-sales", "layouts.mobileDock.pos"],
    ["transactions", "layouts.mobileDock.sales"],
    ["products", "layouts.sidebar.products"],
  ]);
});
