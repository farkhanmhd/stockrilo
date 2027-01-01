import { expect, test } from "bun:test";
import { createInstance } from "i18next";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import { AuthLayout } from "../src/components/commons/auth/auth-layout";
import {
  PasswordField,
  RecoveryField,
} from "../src/components/commons/auth/password-field";
import { PinPad } from "../src/components/commons/auth/pin-pad";
import { resources } from "../src/i18n/catalogs";

async function render(children: ReactNode, lng = "en") {
  const i18n = createInstance();
  await i18n.init({ resources, lng });
  return renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  );
}
function verify(pin: string) {
  return Promise.resolve(pin === "0123");
}

test("loading the business name keeps PIN controls and translated progress visible", async () => {
  const html = await render(
    <AuthLayout.Root>
      <AuthLayout.Header>
        <AuthLayout.BusinessName />
      </AuthLayout.Header>
      <AuthLayout.Content>
        <PinPad.Root onComplete={verify}>
          <PinPad.Legend />
          <PinPad.Indicators />
          <PinPad.Keys />
          <PinPad.Error />
        </PinPad.Root>
      </AuthLayout.Content>
    </AuthLayout.Root>,
    "id"
  );
  expect(html).toContain('data-slot="skeleton"');
  expect(html).toContain("Masukkan PIN");
  expect(html).toContain("0 dari 4 digit dimasukkan");
  expect(html).toContain('aria-label="Hapus digit terakhir"');
  expect(html.split("<button")).toHaveLength(13);
  expect(html).not.toContain("Lanjutkan");
});

test("manual submission starts disabled and honors custom instructions", async () => {
  const html = await render(
    <PinPad.Root onSubmit={verify}>
      <PinPad.Legend>Confirm PIN</PinPad.Legend>
      <PinPad.Continue />
    </PinPad.Root>
  );
  expect(html).toContain("Confirm PIN");
  expect(html).toContain('disabled=""');
  expect(html).toContain("Continue");
});

test("credential fields start masked and associate disabled controls and validation errors", async () => {
  const html = await render(
    <>
      <PasswordField disabled onChange={String} value="" />
      <RecoveryField error="Invalid code" onChange={String} value="" />
    </>
  );
  expect(html.split('type="password"')).toHaveLength(3);
  expect(html).toContain('autoComplete="current-password"');
  expect(html).toContain('autoComplete="off"');
  expect(html).toContain("Show password");
  expect(html).toContain("Show recovery code");
  expect(html.split(' disabled=""')).toHaveLength(3);
  expect(html).toContain('aria-invalid="true"');
  expect(html).toContain('role="alert"');
  expect(html).toContain("Invalid code");
});

const describedBy = /aria-describedby="(?<id>[^"]+)"/u;
test("PIN group links the initial error", async () => {
  const html = await render(
    <PinPad.Root initialError="PIN mismatch" onSubmit={verify}>
      <PinPad.Legend>Retry PIN</PinPad.Legend>
      <PinPad.Error />
    </PinPad.Root>
  );
  expect(html).toContain("<legend");
  expect(html).toContain('data-invalid="true"');
  expect(html).toContain('aria-invalid="true"');
  const errorId = html.match(describedBy)?.groups?.id;
  expect(errorId).toBeDefined();
  expect(html).toContain(`id="${errorId}"`);
  expect(html).toContain('role="alert"');
  expect(html).toContain("PIN mismatch");
});
