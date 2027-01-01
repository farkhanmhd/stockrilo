import { useForm, useSelector } from "@tanstack/react-form";
import type { SubmitEvent } from "react";
import {
  createContext,
  use,
  useCallback,
  useId,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { SettingsDropdown } from "@/components/commons/settings/settings-dropdown";
import {
  SettingsGroup,
  SettingsRow,
  SettingsRowInput,
  SettingsRowValue,
} from "@/components/commons/settings/settings-group";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import type {
  CreateModifierGroupInput,
  CreateModifierGroupResult,
} from "@/modules/modifiers/modifiers.client";
import {
  modifierGroupNameSchema,
  modifiersClient,
} from "@/modules/modifiers/modifiers.client";

interface FormProps {
  onClose: () => void;
  onCreated: () => Promise<void>;
  sessionId: string;
}

interface GroupFields {
  name: string;
  requirement: "optional" | "required";
  selection: CreateModifierGroupInput["selection"];
}
const defaultValues: GroupFields = {
  name: "",
  selection: "multiple",
  requirement: "optional",
};

function useGroupFormState({ sessionId, onClose, onCreated }: FormProps) {
  const notify = useActionFeedback();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] =
    useState<Exclude<CreateModifierGroupResult["status"], "success">>();
  const clearError = useCallback(() => setError(undefined), []);
  const form = useForm({
    defaultValues,
    onSubmitInvalid: () => input.current?.focus(),
    onSubmit: async ({ value }) => {
      clearError();
      const result = await modifiersClient.CreateModifierGroup(sessionId, {
        name: value.name,
        selection: value.selection,
        required: value.requirement === "required",
      });
      // A completed write must not navigate after the merchant leaves the form.
      if (!input.current) {
        return;
      }
      if (result.status !== "success") {
        setError(result.status);
        input.current.focus();
        return;
      }
      notify("modifierGroupCreated");
      await onCreated();
    },
  });
  const pending = useSelector(form.store, (state) => state.isSubmitting);
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!form.state.isSubmitting) {
        await form.handleSubmit();
      }
    },
    [form]
  );
  return { form, input, pending, error, clearError, submit, onClose };
}

const GroupFormContext = createContext<ReturnType<
  typeof useGroupFormState
> | null>(null);
function useGroupForm() {
  const state = use(GroupFormContext);
  if (!state) {
    throw new Error("Missing ModifierGroupForm provider");
  }
  return state;
}

function Name() {
  const { form, input, pending, error, clearError } = useGroupForm();
  const { t } = useTranslation();
  const id = useId();
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field
      listeners={{ onChange: clearError }}
      name="name"
      validators={{
        onSubmit: ({ value }) =>
          modifierGroupNameSchema.safeParse(value).success
            ? undefined
            : t("pages.modifiers.form.invalid"),
      }}
    >
      {(field) => {
        const { isTouched, isValid, errors } = field.state.meta;
        const invalid =
          isTouched &&
          (!isValid || error === "duplicate" || error === "invalid");
        const message = error ? t(`pages.modifiers.form.${error}`) : undefined;
        return (
          <Field data-invalid={invalid}>
            <SettingsRow className="group min-h-14 py-1.5">
              <FieldLabel
                className="shrink-0 text-sm font-normal group-focus-within:font-medium"
                htmlFor={id}
              >
                {t("pages.modifiers.form.name")}
              </FieldLabel>
              <SettingsRowValue>
                <SettingsRowInput
                  aria-describedby={
                    invalid || message ? `${id}-error` : undefined
                  }
                  aria-invalid={invalid}
                  autoComplete="off"
                  autoFocus
                  className="min-h-11"
                  id={id}
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={onFieldChange(field.handleChange)}
                  placeholder={t("pages.modifiers.form.placeholder")}
                  readOnly={pending}
                  ref={input}
                  value={field.state.value}
                />
              </SettingsRowValue>
            </SettingsRow>
            <FieldError
              className="px-4 pb-2"
              errors={isTouched && !isValid ? errors : [message]}
              id={`${id}-error`}
            />
          </Field>
        );
      }}
    </form.Field>
  );
}

const choices = {
  selection: ["multiple", "single"],
  requirement: ["optional", "required"],
} as const;
function Choice({ name }: { name: keyof typeof choices }) {
  const { form, pending } = useGroupForm();
  const { t } = useTranslation();
  const id = useId();
  const change = useCallback(
    (value: string) => {
      const option = choices[name].find((item) => item === value);
      if (option) {
        form.setFieldValue(name, option);
      }
    },
    [form, name]
  );
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <Field data-invalid={invalid}>
            <SettingsDropdown.Root
              id={id}
              label={t(`pages.modifiers.form.${name}`)}
              onValueChange={change}
              value={field.state.value}
            >
              <SettingsDropdown.Trigger
                descriptionId={invalid ? `${id}-error` : undefined}
                disabled={pending}
                invalid={invalid}
                onBlur={field.handleBlur}
              >
                {t(`pages.modifiers.${field.state.value}`)}
              </SettingsDropdown.Trigger>
              <SettingsDropdown.Content>
                {choices[name].map((value) => (
                  <SettingsDropdown.Option key={value} value={value}>
                    {t(`pages.modifiers.${value}`)}
                  </SettingsDropdown.Option>
                ))}
              </SettingsDropdown.Content>
            </SettingsDropdown.Root>
            <FieldError errors={field.state.meta.errors} id={`${id}-error`} />
          </Field>
        );
      }}
    </form.Field>
  );
}

const GroupForm = { Name, Choice };
export function ModifierGroupForm(props: FormProps) {
  const state = useGroupFormState(props);
  const { t } = useTranslation();
  return (
    <GroupFormContext value={state}>
      <form className="flex flex-col gap-4" onSubmit={state.submit}>
        <SettingsGroup>
          <GroupForm.Name />
          <GroupForm.Choice name="selection" />
          <GroupForm.Choice name="requirement" />
        </SettingsGroup>
        <div className="flex justify-end gap-2">
          <Button
            disabled={state.pending}
            onClick={state.onClose}
            size="lg"
            type="button"
            variant="ghost"
          >
            {t("common.cancel")}
          </Button>
          <Button disabled={state.pending} size="lg" type="submit">
            {t("pages.modifiers.form.submit")}
          </Button>
        </div>
      </form>
    </GroupFormContext>
  );
}
