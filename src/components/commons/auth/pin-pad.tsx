import type { KeyboardEvent, PropsWithChildren } from "react";
import {
  createContext,
  use,
  useCallback,
  useId,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

import { Field, FieldError } from "@/components/ui/field";

type SubmitPin = (value: string) => Promise<boolean | string>;
type Failure = "incorrect" | "unavailable" | { message: string };
type RootProps = { initialError?: string } & PropsWithChildren<
  | { onComplete: SubmitPin; onSubmit?: never }
  | { onSubmit: SubmitPin; onComplete?: never }
>;
interface PadContext {
  actions: {
    /** Handles digit and deletion keys on the keypad, ignoring repeated presses and modified shortcuts. */
    keyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
    /** Adds a digit, clears the PIN with Delete, or removes the last digit with Backspace. Ignores input during verification. */
    press: (key: string) => void;
    /** Submits a complete four-digit PIN once and clears the input when verification finishes. */
    submit: () => void;
  };
  meta: { pending: boolean; manual: boolean; labelId: string };
  state: { length: number; error?: string };
}
const Context = createContext<PadContext | null>(null);
function usePad() {
  const pad = use(Context);
  if (!pad) {
    throw new Error("PinPad requires PinPad.Root");
  }
  return pad;
}

const digit = /^[0-9]$/u;
const keys = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "Delete",
  "0",
  "Backspace",
];

function Root({ children, onComplete, onSubmit, initialError }: RootProps) {
  const { t } = useTranslation();
  const labelId = useId();
  const group = useRef<HTMLFieldSetElement>(null);
  const pin = useRef<string | null>("");
  const [length, setLength] = useState(0);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [showInitialError, setShowInitialError] = useState(
    Boolean(initialError)
  );
  const error =
    typeof failure === "string"
      ? t(`components.auth.${failure}`)
      : (failure?.message ?? initialError);
  const showError = Boolean(failure) || showInitialError;

  const submit = useCallback(async () => {
    if (pin.current?.length !== 4) {
      return;
    }
    const value = pin.current;
    pin.current = null;
    setPending(true);
    group.current?.querySelector("button")?.focus({ preventScroll: true });
    const verify = onComplete ?? onSubmit;
    try {
      const result = await verify(value);
      if (result !== true) {
        setFailure(result ? { message: result } : "incorrect");
      }
    } catch {
      setFailure("unavailable");
    } finally {
      pin.current = "";
      setLength(0);
      setPending(false);
    }
  }, [onComplete, onSubmit]);

  const press = useCallback(
    (key: string) => {
      if (pin.current === null) {
        return;
      }
      if (key === "Delete") {
        pin.current = "";
      } else if (key === "Backspace") {
        pin.current = pin.current.slice(0, -1);
      } else if (digit.test(key) && pin.current.length < 4) {
        pin.current += key;
      } else {
        return;
      }
      setShowInitialError(false);
      setFailure(null);
      setLength(pin.current.length);
      if (onComplete && pin.current.length === 4) {
        submit();
      }
    },
    [onComplete, submit]
  );

  const keyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        !keys.includes(event.key)
      ) {
        return;
      }
      event.preventDefault();
      if (!event.repeat) {
        press(event.key);
      }
    },
    [press]
  );

  return (
    <Context
      value={{
        state: { length, error: showError ? error : undefined },
        actions: { press, submit, keyDown },
        meta: { pending, manual: Boolean(onSubmit), labelId },
      }}
    >
      <Field className="w-full gap-0" data-invalid={showError}>
        <fieldset
          aria-busy={pending}
          aria-describedby={showError ? `${labelId}-error` : undefined}
          aria-invalid={showError}
          aria-labelledby={labelId}
          className="w-full min-w-0 text-center font-semibold"
          ref={group}
        >
          {children}
        </fieldset>
      </Field>
    </Context>
  );
}

function Legend({ children }: PropsWithChildren) {
  const { meta } = usePad();
  const { t } = useTranslation();
  return (
    <legend className="w-full" id={meta.labelId}>
      {children ?? t("components.auth.enterPin")}
    </legend>
  );
}
function Indicators() {
  const { state } = usePad();
  const { t } = useTranslation();
  return (
    <div
      aria-label={t("components.auth.progress", { digits: state.length })}
      className="my-3.5 flex justify-center gap-3.5"
      role="status"
    >
      {[1, 2, 3, 4].map((position) => (
        <span
          aria-hidden="true"
          className={
            position <= state.length
              ? "size-3.5 rounded-full border-2 border-current bg-current"
              : "border-input size-3.5 rounded-full border-2"
          }
          key={position}
        />
      ))}
    </div>
  );
}

interface KeysProps {
  variant?: "secondary" | "outline";
}
function PadKey({ value, variant }: KeysProps & { value: string }) {
  const { t } = useTranslation();
  const { actions, meta } = usePad();
  const { press } = actions;
  const click = useCallback(() => press(value), [press, value]);
  let label = value;
  let content = value;
  if (value === "Delete") {
    label = t("components.auth.clear");
    content = "C";
  } else if (value === "Backspace") {
    label = t("components.auth.backspace");
    content = "⌫";
  }
  return (
    <Button
      aria-label={label}
      className="size-14 rounded-full text-lg font-semibold"
      disabled={meta.pending}
      focusableWhenDisabled
      onClick={click}
      onKeyDown={actions.keyDown}
      type="button"
      variant={variant}
    >
      {content}
    </Button>
  );
}
function Keys({ variant = "secondary" }: KeysProps) {
  return (
    <div className="mx-auto grid max-w-64 grid-cols-3 justify-items-center gap-2">
      {keys.map((value) => (
        <PadKey key={value} value={value} variant={variant} />
      ))}
    </div>
  );
}
function useSubmit() {
  const { state, actions, meta } = usePad();
  return {
    manual: meta.manual,
    pending: meta.pending,
    button: {
      disabled: state.length !== 4 || meta.pending,
      onClick: actions.submit,
      onKeyDown: actions.keyDown,
    },
  };
}
function Continue() {
  const { manual, button } = useSubmit();
  const { t } = useTranslation();
  if (!manual) {
    return null;
  }
  return (
    <Button className="mt-4 min-h-12 w-full" {...button} type="button">
      {t("components.auth.continue")}
    </Button>
  );
}
function PinError() {
  const { state, meta } = usePad();
  return (
    <FieldError
      className="mt-2"
      errors={[state.error]}
      id={`${meta.labelId}-error`}
    />
  );
}
export const PinPad = {
  useSubmit,
  Root,
  Legend,
  Indicators,
  Keys,
  Continue,
  Error: PinError,
};
