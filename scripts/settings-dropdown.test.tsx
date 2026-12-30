import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SettingsDropdown } from "../src/components/commons/settings/settings-dropdown";
import { normalizeTaxRate } from "../src/hooks/use-tax-settings";

function renderDropdown(value: string | undefined, disabled = false) {
  return renderToStaticMarkup(
    <SettingsDropdown.Root
      id="mode"
      label="Mode"
      onValueChange={String}
      value={value}
    >
      <SettingsDropdown.Trigger descriptionId="mode-help" disabled={disabled}>
        {value}
      </SettingsDropdown.Trigger>
      <SettingsDropdown.Content>
        <SettingsDropdown.Option value="inclusive">
          inclusive
        </SettingsDropdown.Option>
      </SettingsDropdown.Content>
    </SettingsDropdown.Root>
  );
}

test("loading preserves the dropdown label and disables the trigger", () => {
  const markup = renderDropdown(undefined);
  expect(markup).toContain('for="mode"');
  expect(markup).toContain('id="mode"');
  expect(markup).toContain('aria-describedby="mode-help"');
  expect(markup).toContain('disabled=""');
  expect(markup).toContain('data-slot="skeleton"');
});

test("disabling a dropdown preserves its current selection", () => {
  const markup = renderDropdown("inclusive", true);
  expect(markup).toContain('disabled=""');
  expect(markup).toContain("inclusive");
  expect(markup).not.toContain('data-slot="skeleton"');
  expect(renderDropdown("inclusive")).not.toContain('disabled=""');
});

test("tax rates accept decimal commas and preserve the original bounds and defaults", () => {
  expect(normalizeTaxRate("7,5")).toBe(7.5);
  expect(normalizeTaxRate("7.5")).toBe(7.5);
  expect(normalizeTaxRate("")).toBe(0);
  expect(normalizeTaxRate("-1")).toBe(11);
  expect(normalizeTaxRate("invalid")).toBe(11);
  expect(normalizeTaxRate("101")).toBe(100);
});
