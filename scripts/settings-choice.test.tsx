import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SettingsChoice } from "../src/components/commons/settings/settings-choice";

const unselectedRupiah = /<button[^>]*aria-pressed="false"[^>]*value="IDR"/u;
const selectedDollar = /<button[^>]*aria-pressed="true"[^>]*value="USD"/u;
function renderChoices(value: string | undefined) {
  return renderToStaticMarkup(
    <SettingsChoice.Group onSelect={String} value={value}>
      <SettingsChoice.Option disabled={value === undefined} value="IDR">
        IDR
      </SettingsChoice.Option>
      <SettingsChoice.Option disabled={value === undefined} value="USD">
        USD
      </SettingsChoice.Option>
    </SettingsChoice.Group>
  );
}

test("the group marks only the matching option as pressed", () => {
  const markup = renderChoices("USD");
  expect(markup).toMatch(unselectedRupiah);
  expect(markup).toMatch(selectedDollar);
  expect(markup.match(/<svg/gu)).toHaveLength(1);
});

test("loading currency choices keep labels visible without a selection", () => {
  const markup = renderChoices(undefined);
  expect(markup).toContain(">IDR<");
  expect(markup).toContain(">USD<");
  expect(markup.match(/disabled=""/gu)).toHaveLength(2);
  expect(markup).not.toContain('aria-pressed="true"');
  expect(markup).not.toContain("<svg");
});
