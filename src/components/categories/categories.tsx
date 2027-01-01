import { useForm } from "@tanstack/react-form";
import type { PropsWithChildren, SubmitEvent } from "react";
import { createContext, use, useCallback, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import type { Category } from "@/modules/categories/categories.client";
import {
  categoriesClient,
  categoryNameSchema,
} from "@/modules/categories/categories.client";
import { useCategoryChange } from "@/modules/categories/hooks/use-categories";
import { CategoryRow } from "./category-row";

interface CategoriesProps {
  categories: Category[] | undefined;
  failed: boolean;
  retry: () => void;
  sessionId: string;
}

function useCategoriesState(props: CategoriesProps) {
  const input = useRef<HTMLInputElement>(null);
  const focusName = useCallback(() => input.current?.focus(), []);
  return { ...props, input, focusName };
}

const CategoriesContext = createContext<ReturnType<
  typeof useCategoriesState
> | null>(null);
function useCategories() {
  const value = use(CategoriesContext);
  if (!value) {
    throw new Error("Missing Categories provider");
  }
  return value;
}

function CategoriesRoot({
  children,
  ...props
}: PropsWithChildren<CategoriesProps>) {
  const state = useCategoriesState(props);
  return (
    <CategoriesContext value={state}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-4 md:px-6">
        {children}
      </div>
    </CategoriesContext>
  );
}
function Header() {
  const { categories, failed } = useCategories();
  const { t } = useTranslation();
  return (
    <div>
      <p className="text-muted-foreground flex items-center gap-1 text-sm">
        {t("common.total")}{" "}
        {categories ? <span>({categories.length})</span> : null}
        {categories || failed ? null : <Skeleton className="h-5 w-8" />}
      </p>
      <p className="text-muted-foreground text-xs">
        {t("pages.categories.hint")}
      </p>
    </div>
  );
}
function List() {
  const { categories, failed, retry, sessionId, focusName } = useCategories();
  const { t } = useTranslation();
  return (
    <>
      {failed ? (
        <div className="flex items-center gap-3">
          <p role="alert">{t("pages.categories.loadError")}</p>
          <Button onClick={retry} type="button" variant="outline">
            {t("pages.categories.retry")}
          </Button>
        </div>
      ) : null}
      {categories?.length === 0 ? (
        <p className="text-muted-foreground rounded-2xl border p-5 text-center text-sm">
          {t("pages.categories.empty")}
        </p>
      ) : null}
      {categories?.length ? (
        <ul className="bg-accent text-card-foreground divide-y rounded-2xl">
          {categories.map((category, index) => (
            <CategoryRow
              category={category}
              count={categories.length}
              index={index}
              key={category.id}
              onDeleted={focusName}
              sessionId={sessionId}
            />
          ))}
        </ul>
      ) : null}
    </>
  );
}
const Categories = { Root: CategoriesRoot, Header, List };
export function CategoriesView(props: CategoriesProps) {
  return (
    <Categories.Root {...props}>
      <Categories.Header />
      <CategoryForm.Root>
        <CategoryForm.Name />
        <CategoryForm.Submit />
      </CategoryForm.Root>
      <Categories.List />
    </Categories.Root>
  );
}
function useCategoryFormState() {
  const { input, sessionId, categories } = useCategories();
  const disabled = !categories;

  const notify = useActionFeedback();
  const { pending, error: requestError, clearError, run } = useCategoryChange();
  const form = useForm({
    defaultValues: { name: "" },
    onSubmitInvalid: () => input.current?.focus(),
    onSubmit: async ({ value, formApi }) => {
      if (
        await run(() => categoriesClient.CreateCategory(sessionId, value.name))
      ) {
        formApi.reset();
        notify("categoryAdded");
      }
      input.current?.focus();
    },
  });
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!(disabled || pending)) {
        await form.handleSubmit();
      }
    },
    [disabled, form, pending]
  );

  return {
    state: { form, disabled, pending, requestError },
    actions: { submit, clearError },
    meta: { input },
  };
}

const CategoryFormContext = createContext<ReturnType<
  typeof useCategoryFormState
> | null>(null);
function useCategoryForm() {
  const value = use(CategoryFormContext);
  if (!value) {
    throw new Error("Missing CategoryForm provider");
  }
  return value;
}

function Root({ children }: PropsWithChildren) {
  const value = useCategoryFormState();
  return (
    <CategoryFormContext value={value}>
      <form className="flex flex-wrap gap-2.5" onSubmit={value.actions.submit}>
        {children}
      </form>
    </CategoryFormContext>
  );
}
function Name() {
  const {
    state: { form, disabled, pending, requestError },
    actions: { clearError },
    meta: { input },
  } = useCategoryForm();
  const { t } = useTranslation();
  const id = useId();
  const { onFieldChange } = useFieldOnChange();
  return (
    <form.Field
      listeners={{ onChange: clearError }}
      name="name"
      validators={{
        onSubmit: ({ value }) =>
          categoryNameSchema.safeParse(value).success
            ? undefined
            : t("pages.categories.errors.invalid"),
      }}
    >
      {(field) => {
        const { isTouched, isValid } = field.state.meta;
        const rejectedName =
          requestError === "duplicate" || requestError === "invalid";
        const invalid = isTouched && (!isValid || rejectedName);
        const error = requestError
          ? t(`pages.categories.errors.${requestError}`)
          : undefined;
        return (
          <Field className="flex-[999_1_20rem]" data-invalid={invalid}>
            <FieldLabel className="sr-only" htmlFor={id}>
              {t("pages.categories.name")}
            </FieldLabel>
            <Input
              aria-describedby={invalid || error ? `${id}-error` : undefined}
              aria-invalid={invalid}
              aria-label={t("pages.categories.name")}
              autoComplete="off"
              className="h-10"
              disabled={disabled}
              id={id}
              name={field.name}
              onBlur={field.handleBlur}
              onChange={onFieldChange(field.handleChange)}
              placeholder={t("pages.categories.name")}
              readOnly={pending}
              ref={input}
              value={field.state.value}
            />

            <FieldError
              errors={isTouched && !isValid ? field.state.meta.errors : [error]}
              id={`${id}-error`}
            />
          </Field>
        );
      }}
    </form.Field>
  );
}
function Submit() {
  const {
    state: { disabled, pending },
  } = useCategoryForm();
  const { t } = useTranslation();
  return (
    <Button
      className="flex-[1_0_auto]"
      disabled={disabled || pending}
      size="lg"
      type="submit"
    >
      {t("pages.categories.add")}
    </Button>
  );
}
const CategoryForm = { Root, Name, Submit };
