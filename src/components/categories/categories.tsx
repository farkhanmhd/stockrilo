import { useField, useForm } from "@tanstack/react-form";
import type { ChangeEvent, RefObject, SubmitEvent } from "react";
import { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useActionFeedback } from "@/hooks/use-action-feedback";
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

export function CategoriesView({
  sessionId,
  categories,
  failed,
  retry,
}: CategoriesProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const focusName = useCallback(() => input.current?.focus(), []);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 py-3">
      <div>
        <h1 className="flex items-center gap-1 text-base font-bold">
          {t("pages.categories.title")}{" "}
          {categories ? <span>({categories.length})</span> : null}
          {categories || failed ? null : <Skeleton className="h-5 w-8" />}
        </h1>
        <p className="text-muted-foreground text-xs">
          {t("pages.categories.hint")}
        </p>
      </div>
      <CategoryForm
        disabled={!categories}
        input={input}
        sessionId={sessionId}
      />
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
    </div>
  );
}

interface CategoryFormProps {
  disabled: boolean;
  input: RefObject<HTMLInputElement | null>;
  sessionId: string;
}

function CategoryForm({ disabled, input, sessionId }: CategoryFormProps) {
  const { t } = useTranslation();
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
  const field = useField({
    form,
    name: "name",
    validators: {
      onSubmit: ({ value }) =>
        categoryNameSchema.safeParse(value).success
          ? undefined
          : ("invalid" as const),
    },
  });
  const error = field.state.meta.errorMap.onSubmit ?? requestError;
  const changeName = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      clearError();
      field.handleChange(event.target.value);
    },
    [clearError, field]
  );
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!(disabled || pending)) {
        await form.handleSubmit();
      }
    },
    [disabled, form, pending]
  );
  return (
    <form className="flex flex-wrap gap-2.5" onSubmit={submit}>
      <Input
        aria-describedby={error ? "category-error" : undefined}
        aria-invalid={Boolean(error)}
        aria-label={t("pages.categories.name")}
        className="h-10 flex-[999_1_20rem]"
        disabled={disabled}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={changeName}
        placeholder={t("pages.categories.name")}
        readOnly={pending}
        ref={input}
        value={field.state.value}
      />
      <Button
        className="flex-[1_0_auto]"
        disabled={disabled || pending}
        size="lg"
        type="submit"
      >
        {t("pages.categories.add")}
      </Button>
      {error ? (
        <p
          className="text-destructive w-full text-sm"
          id="category-error"
          role="alert"
        >
          {t(`pages.categories.errors.${error}`)}
        </p>
      ) : null}
    </form>
  );
}
