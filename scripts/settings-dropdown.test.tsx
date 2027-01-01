import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SettingsDropdown } from "../src/components/commons/settings/settings-dropdown";
import { normalizeTaxRate } from "../src/modules/settings/hooks/use-settings";

function renderDropdown(
  value: string | undefined,
  disabled = false,
  invalid?: boolean
) {
  return renderToStaticMarkup(
    <SettingsDropdown.Root
      id="mode"
      label="Mode"
      onValueChange={String}
      value={value}
    >
      <SettingsDropdown.Trigger
        descriptionId={invalid ? "mode-error" : "mode-help"}
        disabled={disabled}
        invalid={invalid}
      >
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

test("an invalid dropdown describes the error and restores help after correction", () => {
  const invalid = renderDropdown("inclusive", false, true);
  expect(invalid).toContain('aria-invalid="true"');
  expect(invalid).toContain('aria-describedby="mode-error"');
  const valid = renderDropdown("exclusive", false, false);
  expect(valid).toContain('aria-invalid="false"');
  expect(valid).toContain('aria-describedby="mode-help"');
  expect(valid).not.toContain("mode-error");
});

test("tax rates accept comma and point decimal separators", () => {
  expect(normalizeTaxRate("7,5")).toBe(7.5);
  expect(normalizeTaxRate("7.5")).toBe(7.5);
});

test("tax rates include both zero and one hundred percent", () => {
  expect(normalizeTaxRate("0")).toBe(0);
  expect(normalizeTaxRate("100")).toBe(100);
});

test("tax rates clamp above the maximum and fall back below zero", () => {
  expect(normalizeTaxRate("-0.01")).toBe(11);
  expect(normalizeTaxRate("100.01")).toBe(100);
  expect(normalizeTaxRate("-1")).toBe(11);
  expect(normalizeTaxRate("101")).toBe(100);
});

test("empty tax rates become zero and malformed rates use the default", () => {
  expect(normalizeTaxRate("")).toBe(0);
  expect(normalizeTaxRate("invalid")).toBe(11);
  expect(normalizeTaxRate("7,5.1")).toBe(11);
});
