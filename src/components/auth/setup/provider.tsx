import { revalidateLogic, useForm, useSelector } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import i18n from "i18next";
import type { PropsWithChildren, SubmitEvent } from "react";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useLanguage } from "@/hooks/use-language";
import type { BusinessSettings } from "@/modules/settings/settings.client";
import { usersClient } from "@/modules/users/users.client";
import { initialDraft, settingsPatch, steps, validateStep } from "./model";

function useSetupState(settings: BusinessSettings) {
  const notify = useActionFeedback();
  const { language, changeLanguage } = useLanguage();
  const navigate = useNavigate();
  const savedLanguage = useRef(language);
  useEffect(
    () => () => {
      if (i18n.language !== savedLanguage.current) {
        i18n.changeLanguage(savedLanguage.current);
      }
    },
    []
  );
  const [index, setIndex] = useState(0);
  const [code, setCode] = useState("");
  const [error, setError] = useState<
    null | "storageError" | "pinMismatch" | "invalidInput"
  >(null);
  const step = steps[index] ?? "owner";
  const form = useForm({
    defaultValues: initialDraft(settings, language),
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: ({ value }) => {
        const fields = validateStep(step, value);
        return fields ? { fields } : undefined;
      },
    },
    onSubmit: async ({ value }) => {
      setError(null);
      if (step === "pin") {
        return;
      }
      if (step !== "summary") {
        if (step === "localization") {
          await i18n.changeLanguage(value.language);
        }
        setIndex(index + 1);
        return;
      }
      try {
        const result = await usersClient.CreateInitialOwner(
          {
            fullName: value.fullName,
            username: value.username,
            password: value.password,
            pin: value.pin,
          },
          settingsPatch(value)
        );
        if (result.status === "created") {
          setCode(result.recoveryCode);
          form.reset();
          savedLanguage.current = value.language;
          await changeLanguage(value.language);
          notify("setupComplete");
        } else if (result.status === "alreadyInitialized") {
          await navigate({ to: "/login", replace: true, ignoreBlocker: true });
        } else {
          setError(result.status);
        }
      } catch {
        setError("storageError");
      }
    },
  });
  const values = useSelector(form.store, (state) => state.values);

  const pending = useSelector(form.store, (state) => state.isSubmitting);
  const formRef = useRef<HTMLFormElement>(null);
  const attempts = useSelector(form.store, (state) => state.submissionAttempts);
  useEffect(() => {
    if (attempts > 0 && !pending) {
      formRef.current
        ?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
        ?.focus();
    }
  }, [attempts, pending]);
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!form.state.isSubmitting) {
        setError(null);
        try {
          await form.handleSubmit();
        } catch {
          setError("storageError");
        }
      }
    },
    [form]
  );
  const back = useCallback(() => {
    setError(null);
    if (step === "pin" && values.pin) {
      form.setFieldValue("pin", "");
      return;
    }
    form.reset(values, { keepDefaultValues: true });
    setIndex(index - 1);
  }, [form, index, step, values]);
  const enterPin = useCallback(
    (pin: string) => {
      setError(null);
      if (!values.pin) {
        form.setFieldValue("pin", pin);
      } else if (values.pin === pin) {
        setIndex(index + 1);
      } else {
        form.setFieldValue("pin", "");
        setError("pinMismatch");
      }
      return Promise.resolve(true);
    },
    [form, index, values.pin]
  );
  return {
    state: { values, code, step, index, error, form },
    actions: { submit, back, enterPin, change: form.setFieldValue },
    meta: { pending, formRef },
  };
}
const SetupContext = createContext<ReturnType<typeof useSetupState> | null>(
  null
);
export function SetupProvider({
  settings,
  children,
}: PropsWithChildren<{ settings: BusinessSettings }>) {
  const setup = useSetupState(settings);
  return <SetupContext value={setup}>{children}</SetupContext>;
}
export function useSetup() {
  const setup = use(SetupContext);
  if (!setup) {
    throw new Error("Missing SetupProvider");
  }
  return setup;
}
