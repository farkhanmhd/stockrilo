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

type SubmitPin = (value: string) => Promise<boolean>;
type RootProps = PropsWithChildren<
  | { onComplete: SubmitPin; onSubmit?: never }
  | { onSubmit: SubmitPin; onComplete?: never }
>;
type Failure = "incorrect" | "unavailable";
interface PadContext {
  actions: {
    keyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
    press: (key: string) => void;
    submit: () => void;
  };
  meta: { pending: boolean; manual: boolean; labelId: string };
  state: { length: number; failure?: Failure };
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

function Root({ children, onComplete, onSubmit }: RootProps) {
  const labelId = useId();
  const group = useRef<HTMLFieldSetElement>(null);
  const pin = useRef<string | null>("");
  const [length, setLength] = useState(0);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure>();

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
      if (!(await verify(value))) {
        setFailure("incorrect");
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
      setFailure(undefined);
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
        state: { length, failure },
        actions: { press, submit, keyDown },
        meta: { pending, manual: Boolean(onSubmit), labelId },
      }}
    >
      <fieldset
        aria-busy={pending}
        aria-labelledby={labelId}
        className="bg-card text-card-foreground w-full min-w-0 rounded-xl border p-4 text-center font-semibold"
        ref={group}
      >
        {children}
      </fieldset>
    </Context>
  );
}

function Legend({ children }: PropsWithChildren) {
  const { meta } = usePad();
  const { t } = useTranslation();
  return (
    <div id={meta.labelId}>{children ?? t("components.auth.enterPin")}</div>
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

function PadKey({ value }: { value: string }) {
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
      className="min-h-12 text-lg font-semibold"
      disabled={meta.pending}
      focusableWhenDisabled
      onClick={click}
      onKeyDown={actions.keyDown}
      type="button"
      variant="ghost"
    >
      {content}
    </Button>
  );
}
function Keys() {
  return (
    <div className="grid grid-cols-3 gap-2">
      {keys.map((value) => (
        <PadKey key={value} value={value} />
      ))}
    </div>
  );
}
function Continue() {
  const { state, actions, meta } = usePad();
  const { t } = useTranslation();
  if (!meta.manual) {
    return null;
  }
  return (
    <Button
      className="mt-4 w-full"
      disabled={state.length !== 4 || meta.pending}
      onClick={actions.submit}
      onKeyDown={actions.keyDown}
      type="button"
    >
      {t("components.auth.continue")}
    </Button>
  );
}
function PinError() {
  const { state } = usePad();
  const { t } = useTranslation();
  if (!state.failure) {
    return null;
  }
  return (
    <p className="text-destructive mt-2 text-sm" role="alert">
      {t(`components.auth.${state.failure}`)}
    </p>
  );
}
export const PinPad = {
  Root,
  Legend,
  Indicators,
  Keys,
  Continue,
  Error: PinError,
};
