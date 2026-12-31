import { Add01Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  revalidateLogic,
  useField,
  useForm,
  useSelector,
} from "@tanstack/react-form";
import type {
  ChangeEvent,
  PropsWithChildren,
  ReactElement,
  SubmitEvent,
} from "react";
import { createContext, use, useCallback, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSessionDetails } from "@/components/auth/session";
import { PasswordField } from "@/components/commons/auth/password-field";
import { PinDialogStep } from "@/components/profile/pin-step";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type {
  CreateUserInput,
  UpdateUserInput,
  User,
  UserChangeResult,
} from "@/modules/users/users.client";
import {
  passwordSchema,
  USER_TYPES,
  usernameSchema,
  usersClient,
} from "@/modules/users/users.client";

interface UserValues extends CreateUserInput {
  confirmation: string;
}
interface EditorProps extends PropsWithChildren {
  initialValues: UserValues;
  submitLabel: string;
  title: string;
  trigger: ReactElement;
  user?: User;
}

interface EditApproval {
  changes: UpdateUserInput;
  sessionId: string;
  target: User;
}

function useUserEditor({
  initialValues,
  user,
}: Pick<EditorProps, "initialValues" | "user">) {
  const session = useSessionDetails();
  const notify = useActionFeedback();
  const [draft, setDraft] = useState<{ sessionId: string; target?: User }>();
  const [approval, setApproval] = useState<EditApproval>();
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<
    Exclude<UserChangeResult["status"], "ok"> | "editChanged"
  >();
  const finish = useCallback(
    (result: UserChangeResult) => {
      if (result.status === "ok") {
        setDraft(undefined);
        notify(user ? "userUpdated" : "userAdded");
        return;
      }
      setError(result.status);
    },
    [notify, user]
  );
  const confirm = useCallback(
    async (pin: string) => {
      if (!approval || verifying) {
        return false;
      }
      const { sessionId, target, changes } = approval;
      setVerifying(true);
      try {
        const result = await usersClient.UpdateUser(
          sessionId,
          target.id,
          changes,
          pin,
          target.updatedAt
        );
        if (result.status === "incorrectPin") {
          return false;
        }
        if (result.status !== "ok") {
          setApproval(undefined);
        }
        if (result.status === "stale") {
          setError("editChanged");
        } else {
          finish(result);
        }
        return true;
      } finally {
        setVerifying(false);
      }
    },
    [approval, finish, verifying]
  );
  const form = useForm({
    defaultValues: initialValues,
    validationLogic: revalidateLogic(),
    listeners: { onChange: () => setError(undefined) },
    onSubmit: async ({ value }) => {
      if (!draft || session?.id !== draft.sessionId) {
        setError("stale");
        return;
      }
      const { fullName, username, role, password } = value;
      const changes = { fullName, username, role };
      if (draft.target) {
        setApproval({
          sessionId: draft.sessionId,
          target: draft.target,
          changes,
        });
        return;
      }
      finish(
        await usersClient.CreateUser(draft.sessionId, { ...changes, password })
      );
    },
  });
  const submitting = useSelector(form.store, (state) => state.isSubmitting);
  const pending = submitting || Boolean(approval);
  const changeOpen = useCallback(
    (next: boolean) => {
      if (form.state.isSubmitting || verifying) {
        return;
      }
      if (!next && approval) {
        setApproval(undefined);
        return;
      }
      if (!next) {
        setDraft(undefined);
        return;
      }
      if (session) {
        form.reset(initialValues);
        setError(undefined);
        setDraft({ sessionId: session.id, target: user });
      }
    },
    [form, initialValues, approval, verifying, session, user]
  );
  const afterOpenChange = useCallback(
    (next: boolean) => {
      if (!next) {
        setApproval(undefined);
        form.reset();
        setError(undefined);
      }
    },
    [form]
  );
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (form.state.isSubmitting || approval) {
        return;
      }
      const element = event.currentTarget;
      await form.handleSubmit();
      if (!form.state.isValid) {
        requestAnimationFrame(() =>
          element
            .querySelector<HTMLInputElement>('input[aria-invalid="true"]')
            ?.focus()
        );
      }
    },
    [form, approval]
  );
  return {
    state: { open: Boolean(draft), error, approval, verifying },
    actions: { changeOpen, afterOpenChange, submit, confirm },
    meta: { form, pending, available: Boolean(session) },
  };
}

const EditorContext = createContext<ReturnType<typeof useUserEditor> | null>(
  null
);
function useEditor() {
  const editor = use(EditorContext);
  if (!editor) {
    throw new Error("User fields require a user editor");
  }
  return editor;
}

function focusFirstField(form: HTMLFormElement | null) {
  form?.querySelector("input")?.focus();
}

function Editor(props: EditorProps) {
  const editor = useUserEditor(props);
  const { state, actions, meta } = editor;
  const { t } = useTranslation();
  return (
    <EditorContext value={editor}>
      <Dialog
        onOpenChange={actions.changeOpen}
        onOpenChangeComplete={actions.afterOpenChange}
        open={state.open}
      >
        <DialogTrigger disabled={!meta.available} render={props.trigger} />
        <DialogContent
          aria-busy={state.verifying}
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto wrap-anywhere sm:max-w-lg"
          showCloseButton={!meta.pending}
        >
          {state.approval ? (
            <PinDialogStep
              action={t("pages.users.save")}
              description={t("pages.users.approveEdit", {
                username: state.approval.target.username,
              })}
              onSubmit={actions.confirm}
              title={t("pages.users.confirmEdit")}
            />
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>{props.title}</DialogTitle>
              </DialogHeader>
              <form
                className="grid gap-5"
                noValidate
                onSubmit={actions.submit}
                ref={focusFirstField}
              >
                <fieldset
                  className="grid min-w-0 grid-cols-1 gap-4"
                  disabled={meta.pending}
                >
                  {props.children}
                </fieldset>
                {state.error ? (
                  <p className="text-destructive text-sm" role="alert">
                    {t(`pages.users.errors.${state.error}`)}
                  </p>
                ) : null}
                <DialogFooter>
                  <DialogClose
                    render={
                      <Button
                        disabled={meta.pending}
                        type="button"
                        variant="outline"
                      />
                    }
                  >
                    {t("common.cancel")}
                  </DialogClose>
                  <Button
                    disabled={meta.pending || !meta.available}
                    type="submit"
                  >
                    {props.submitLabel}
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </EditorContext>
  );
}

function IdentityInput({ name }: { name: "fullName" | "username" }) {
  const {
    meta: { form },
  } = useEditor();
  const { t } = useTranslation();
  const id = useId();
  const field = useField({
    form,
    name,
    validators: {
      onDynamic: ({ value }) => {
        if (name === "username") {
          return usernameSchema.safeParse(value).success
            ? undefined
            : ("invalidUsername" as const);
        }
        return value.trim() ? undefined : ("missingName" as const);
      },
    },
  });
  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>) =>
      field.handleChange(event.target.value),
    [field]
  );
  const [error] = field.state.meta.errors;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>
        {t(
          name === "fullName"
            ? "pages.users.fullName"
            : "components.auth.username"
        )}
      </Label>
      <Input
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={Boolean(error)}
        autoCapitalize={name === "username" ? "none" : undefined}
        autoComplete="off"
        id={id}
        name={name}
        onBlur={field.handleBlur}
        onChange={change}
        required
        spellCheck={name === "username" ? false : undefined}
        value={field.state.value}
      />
      {error ? (
        <p className="text-destructive text-sm" id={`${id}-error`} role="alert">
          {t(`pages.users.errors.${error}`)}
        </p>
      ) : null}
    </div>
  );
}
function IdentityFields() {
  const {
    meta: { form, pending },
  } = useEditor();
  const { t } = useTranslation();
  const id = useId();
  const role = useField({ form, name: "role" });
  const change = useCallback(
    (value: User["role"] | null) => {
      if (value) {
        role.handleChange(value);
      }
    },
    [role]
  );
  const roles = USER_TYPES.map((value) => ({
    value,
    label: t(`pages.users.roles.${value}`),
  }));
  return (
    <>
      <IdentityInput name="fullName" />
      <IdentityInput name="username" />
      <div className="grid gap-2">
        <Label htmlFor={id}>{t("pages.users.role")}</Label>
        <Select
          disabled={pending}
          items={roles}
          name="role"
          onValueChange={change}
          required
          value={role.state.value}
        >
          <SelectTrigger className="w-full" id={id}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roles.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

function PasswordFields() {
  const {
    meta: { form, pending },
  } = useEditor();
  const { t } = useTranslation();
  const password = useField({
    form,
    name: "password",
    validators: {
      onDynamic: ({ value }) =>
        passwordSchema.safeParse(value).success
          ? undefined
          : ("shortPassword" as const),
    },
  });
  const confirmation = useField({
    form,
    name: "confirmation",
    validators: {
      onChangeListenTo: ["password"],
      onDynamic: ({ value }) =>
        value === form.getFieldValue("password")
          ? undefined
          : ("passwordMismatch" as const),
    },
  });
  const changePassword = useCallback(
    (event: ChangeEvent<HTMLInputElement>) =>
      password.handleChange(event.target.value),
    [password]
  );
  const changeConfirmation = useCallback(
    (event: ChangeEvent<HTMLInputElement>) =>
      confirmation.handleChange(event.target.value),
    [confirmation]
  );
  return (
    <>
      <PasswordField
        autoComplete="new-password"
        disabled={pending}
        error={
          password.state.meta.errors[0]
            ? t("pages.users.errors.shortPassword")
            : undefined
        }
        onChange={changePassword}
        size="default"
        value={password.state.value}
      />
      <PasswordField
        autoComplete="new-password"
        disabled={pending}
        error={
          confirmation.state.meta.errors[0]
            ? t("pages.users.errors.passwordMismatch")
            : undefined
        }
        label={t("pages.users.confirmPassword")}
        onChange={changeConfirmation}
        size="default"
        value={confirmation.state.value}
      />
      <p className="text-muted-foreground text-sm">
        {t("pages.users.passwordHint")}
      </p>
    </>
  );
}

const blank: UserValues = {
  fullName: "",
  username: "",
  role: "cashier",
  password: "",
  confirmation: "",
};
export function CreateUserDialog() {
  const { t } = useTranslation();
  const add = t("pages.users.add");
  return (
    <Editor
      initialValues={blank}
      submitLabel={add}
      title={add}
      trigger={
        <Button
          aria-label={add}
          className="h-11 max-sm:size-10 max-sm:px-0"
          size="lg"
          type="button"
        >
          <HugeiconsIcon
            aria-hidden="true"
            data-icon="inline-start"
            icon={Add01Icon}
          />
          <span className="hidden sm:inline">{add}</span>
        </Button>
      }
    >
      <IdentityFields />
      <PasswordFields />
    </Editor>
  );
}
function EditButton(props: React.ComponentProps<typeof Button>) {
  const { t } = useTranslation();
  return (
    <Button type="button" variant="secondary" {...props}>
      <HugeiconsIcon
        aria-hidden="true"
        data-icon="inline-start"
        icon={PencilEdit02Icon}
      />
      {t("pages.users.edit")}
    </Button>
  );
}
export function EditUserDialog({ user }: { user?: User }) {
  if (!user) {
    return <EditButton disabled />;
  }
  return <EditForm user={user} />;
}
function EditForm({ user }: { user: User }) {
  const { t } = useTranslation();
  return (
    <Editor
      initialValues={{
        ...blank,
        fullName: user.fullName,
        username: user.username,
        role: user.role,
      }}
      submitLabel={t("pages.users.save")}
      title={t("pages.users.editUser")}
      trigger={<EditButton />}
      user={user}
    >
      <IdentityFields />
    </Editor>
  );
}
