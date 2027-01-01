import { useForm, useSelector } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import type { SubmitEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackButton } from "@/components/commons/back-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import type { ProductsState } from "@/modules/products/hooks/use-products";
import type { ProductChangeResult } from "@/modules/products/products.client";
import {
  currencyPrecision,
  productNameSchema,
  productPriceSchema,
  productsClient,
} from "@/modules/products/products.client";
import { ProductNotice } from "./products";

interface Props extends ProductsState {
  sessionId: string;
}
function useProductForm({ sessionId, data, failed }: Props) {
  const navigate = useNavigate();
  const notify = useActionFeedback();
  const [error, setError] =
    useState<Exclude<ProductChangeResult["status"], "success">>();
  const clearError = useCallback(() => setError(undefined), []);
  const busy = useRef(false);
  const form = useForm({
    defaultValues: { name: "", price: "", categoryId: "" },
    onSubmit: async ({ value }) => {
      clearError();
      const result = await productsClient.CreateProduct(sessionId, value);
      if (result.status !== "success") {
        setError(result.status);
        return;
      }
      notify("productAdded");
      await navigate({ to: "/app/products", replace: true });
    },
  });
  const first = data?.active[0]?.id;
  useEffect(() => {
    if (first && !form.getFieldValue("categoryId")) {
      form.setFieldValue("categoryId", first, { dontUpdateMeta: true });
    }
  }, [first, form]);
  const pending = useSelector(form.store, (state) => state.isSubmitting);
  const disabled = !first || pending;
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (disabled || busy.current) {
        return;
      }
      busy.current = true;
      try {
        await form.handleSubmit();
      } finally {
        busy.current = false;
      }
    },
    [disabled, form]
  );
  return {
    form,
    data,
    loading: !(data || failed),
    disabled,
    pending,
    submit,
    error,
    clearError,
  };
}
type FormState = ReturnType<typeof useProductForm>;

function TextField({
  state,
  name,
}: {
  state: FormState;
  name: "name" | "price";
}) {
  const { form, disabled, loading, data, clearError } = state;
  const { t } = useTranslation();
  const { onFieldChange } = useFieldOnChange();
  const currency = data?.currency;
  const price = name === "price";
  return (
    <form.Field
      listeners={{ onChange: clearError }}
      name={name}
      validators={{
        onSubmit: ({ value }) => {
          if (price && currency) {
            return productPriceSchema(currency).safeParse(value).success
              ? undefined
              : t("pages.products.invalidPrice", {
                  digits: currencyPrecision(currency),
                });
          }
          return productNameSchema.safeParse(value).success
            ? undefined
            : t("pages.products.invalidName");
        },
      }}
    >
      {(field) => {
        const { isTouched, isValid, errors } = field.state.meta;
        const invalid = isTouched && !isValid;
        return (
          <Field data-invalid={invalid}>
            <FieldLabel htmlFor={name}>
              {t(`pages.products.${name}`)}
              {price && currency ? ` (${currency})` : null}
            </FieldLabel>
            {loading ? (
              <Skeleton className="h-9 w-full rounded-md" />
            ) : (
              <Input
                aria-describedby={invalid ? `${name}-error` : undefined}
                aria-invalid={invalid}
                autoComplete="off"
                disabled={disabled}
                id={name}
                inputMode={price ? "decimal" : "text"}
                name={name}
                onBlur={field.handleBlur}
                onChange={onFieldChange(field.handleChange)}
                value={field.state.value}
              />
            )}
            <FieldError errors={invalid ? errors : []} id={`${name}-error`} />
          </Field>
        );
      }}
    </form.Field>
  );
}

function CategoryField({ state }: { state: FormState }) {
  const { form, disabled, loading, data, clearError } = state;
  const { t } = useTranslation();
  const { onSelectChange } = useFieldOnChange();
  const items =
    data?.active.map(({ id, name }) => ({ value: id, label: name })) ?? [];
  return (
    <form.Field
      listeners={{ onChange: clearError }}
      name="categoryId"
      validators={{
        onSubmit: ({ value }) =>
          items.some((item) => item.value === value)
            ? undefined
            : t("pages.products.choose"),
      }}
    >
      {(field) => {
        const selected = items.find((item) => item.value === field.state.value);
        const invalid = Boolean(data && field.state.value && !selected);
        return (
          <Field data-invalid={invalid}>
            <FieldLabel htmlFor="categoryId">
              {t("pages.products.category")}
            </FieldLabel>
            {loading ? (
              <Skeleton className="h-9 w-full rounded-md" />
            ) : (
              <Select
                disabled={disabled}
                items={items}
                name={field.name}
                onValueChange={onSelectChange(field.handleChange)}
                value={selected?.value ?? null}
              >
                <SelectTrigger
                  aria-describedby={invalid ? "category-error" : undefined}
                  aria-invalid={invalid}
                  className="w-full"
                  id="categoryId"
                  onBlur={field.handleBlur}
                >
                  <SelectValue placeholder={t("pages.products.choose")} />
                </SelectTrigger>
                <SelectContent>
                  {items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <FieldError
              errors={invalid ? [t("pages.products.choose")] : []}
              id="category-error"
            />
          </Field>
        );
      }}
    </form.Field>
  );
}

export function ProductForm(props: Props) {
  const state = useProductForm(props);
  const { t } = useTranslation();
  return (
    <form
      aria-busy={state.pending}
      className="mx-auto flex w-full max-w-3xl flex-col gap-5 py-3"
      inert={state.pending}
      onSubmit={state.submit}
    >
      <header className="flex items-center gap-3 border-b pb-3">
        <BackButton aria-label={t("pages.products.back")} to="/app/products" />
        <h1 className="flex-1 text-base font-bold">
          {t("pages.products.add")}
        </h1>
        <Button disabled={state.disabled} size="lg" type="submit">
          {t("pages.products.save")}
        </Button>
      </header>
      <ProductNotice {...props} />
      <div className="grid gap-4 rounded-2xl border p-5">
        <TextField name="name" state={state} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="price" state={state} />
          <CategoryField state={state} />
        </div>
        {state.error ? (
          <p className="text-destructive text-sm" role="alert">
            {t(`pages.products.errors.${state.error}`)}
          </p>
        ) : null}
      </div>
      <Link
        className={buttonVariants({
          variant: "outline",
          className: "self-end",
        })}
        to="/app/products"
      >
        {t("common.cancel")}
      </Link>
    </form>
  );
}
