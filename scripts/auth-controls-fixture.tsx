import type { ChangeEvent } from "react";
import { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import "../src/i18n";
import "../src/index.css";
import { AuthLayout } from "../src/components/commons/auth/auth-layout";
import {
  PasswordField,
  RecoveryField,
} from "../src/components/commons/auth/password-field";
import { PinPad } from "../src/components/commons/auth/pin-pad";

const options = new URLSearchParams(location.search);
document.documentElement.classList.toggle("dark", options.has("dark"));
const date = new Date(2026, 11, 30);

function Fixture() {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [attempts, setAttempts] = useState(0);
  const changePassword = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setPassword(event.target.value),
    []
  );
  const changeCode = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setCode(event.target.value),
    []
  );
  const verify = useCallback((digits: string) => {
    setAttempts((current) => current + 1);
    if (digits === "8888") {
      return Promise.reject(new Error("Verification unavailable"));
    }
    return new Promise<boolean>((resolve) => {
      window.addEventListener("finish", () => resolve(digits === "0123"), {
        once: true,
      });
    });
  }, []);
  const controls = (
    <>
      <PinPad.Legend />
      <PinPad.Indicators />
      <PinPad.Keys />
      <PinPad.Error />
    </>
  );
  return (
    <AuthLayout.Root>
      <AuthLayout.Header>
        <AuthLayout.BusinessName name="Stockrilo" />
        <AuthLayout.LocalDate date={date} />
      </AuthLayout.Header>
      <AuthLayout.Content>
        <div className="grid gap-4" data-attempts={attempts}>
          <PasswordField
            key={`password-${attempts}`}
            onChange={changePassword}
            value={password}
          />
          <RecoveryField
            key={`code-${attempts}`}
            onChange={changeCode}
            value={code}
          />
          {options.has("manual") ? (
            <PinPad.Root onSubmit={verify}>
              {controls}
              <PinPad.Continue />
            </PinPad.Root>
          ) : (
            <PinPad.Root onComplete={verify}>{controls}</PinPad.Root>
          )}
        </div>
      </AuthLayout.Content>
    </AuthLayout.Root>
  );
}
const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing fixture root");
}
createRoot(root).render(<Fixture />);
