import {
  Delete02Icon,
  Edit02Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useForm, useSelector } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ChangeEvent, PropsWithChildren, SubmitEvent } from "react";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
  productImageSchema,
  productImageTypes,
  productNameSchema,
  productPriceSchema,
  productsClient,
} from "@/modules/products/products.client";
import { prepareProductImage } from "./prepare-product-image";
import { ProductImage } from "./product-image";
import { Products } from "./products";

interface ImageDraft {
  error?: "invalid" | "unreadable";
  file?: File;
  fileName?: string;
  processing?: boolean;
}
const emptyImage: ImageDraft = {};
interface Props extends ProductsState {
  sessionId: string;
}
function useProductFormState({ sessionId, data, failed }: Props) {
  const navigate = useNavigate();
  const notify = useActionFeedback();
  const [error, setError] =
    useState<Exclude<ProductChangeResult["status"], "success">>();
  const clearError = useCallback(() => setError(undefined), []);
  const busy = useRef(false);
  const product = data?.product;
  const [image] = useState<ImageDraft>(() =>
    product?.image
      ? { file: product.image, fileName: product.image.name }
      : emptyImage
  );
  const form = useForm({
    defaultValues: {
      image,
      name: product?.name ?? "",
      sku: product?.sku ?? "",
      price: product?.price.toString() ?? "",
      categoryId: product?.categoryId ?? "",
    },
    onSubmit: async ({ value }) => {
      clearError();
      const input = {
        ...value,
        image: value.image.file,
      };
      const result = product
        ? await productsClient.UpdateProduct(sessionId, product.id, input)
        : await productsClient.CreateProduct(sessionId, input);
      if (result.status !== "success") {
        setError(result.status);
        return;
      }
      notify(product ? "productUpdated" : "productAdded");
      await navigate({ to: "/app/products", replace: true });
    },
  });
  const first = data?.active[0]?.id;
  useEffect(() => {
    if (!product && first && !form.getFieldValue("categoryId")) {
      form.setFieldValue("categoryId", first, { dontUpdateMeta: true });
    }
  }, [first, form, product]);
  const pending = useSelector(form.store, (state) => state.isSubmitting);
  const processing = useSelector(
    form.store,
    (state) => state.values.image.processing === true
  );
  const disabled = !first || pending;
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (disabled || processing || busy.current) {
        return;
      }
      busy.current = true;
      try {
        await form.handleSubmit();
      } finally {
        busy.current = false;
      }
    },
    [disabled, form, processing]
  );
  return {
    form,
    data,
    loading: !(data || failed),
    disabled,
    pending,
    processing,
    submit,
    error,
    clearError,
  };
}
const FormContext = createContext<ReturnType<
  typeof useProductFormState
> | null>(null);
function useProductForm() {
  const state = use(FormContext);
  if (!state) {
    throw new Error("Missing ProductForm provider");
  }
  return state;
}

function TextField({ name }: { name: "name" | "sku" | "price" }) {
  const { form, disabled, loading, data, clearError } = useProductForm();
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
          if (name === "sku") {
            return;
          }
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
          <Field className="gap-3" data-invalid={invalid}>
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
                className="bg-input border-0"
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

function CategoryField() {
  const { form, disabled, loading, data, clearError } = useProductForm();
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
          <Field className="gap-3" data-invalid={invalid}>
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
                  className="bg-input w-full border-0"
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

function Root({ children, ...props }: PropsWithChildren<Props>) {
  const state = useProductFormState(props);
  return (
    <Products.Provider value={props}>
      <FormContext value={state}>
        <form
          aria-busy={state.pending}
          className="mx-auto flex w-full max-w-3xl flex-col gap-5 py-3"
          inert={state.pending}
          onSubmit={state.submit}
        >
          {children}
        </form>
      </FormContext>
    </Products.Provider>
  );
}

function Toolbar() {
  const { data, disabled, processing } = useProductForm();
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-3">
      <BackButton aria-label={t("pages.products.back")} to="/app/products" />
      {data?.product ? (
        <span
          className="min-w-0 flex-1 truncate font-medium"
          title={data.product.name}
        >
          {data.product.name}
        </span>
      ) : null}
      <Button disabled={disabled || processing} size="lg" type="submit">
        {t("pages.products.save")}
      </Button>
    </div>
  );
}

function ImageField() {
  const { form, disabled, processing, clearError, loading } = useProductForm();
  const { t } = useTranslation();
  const pickerDisabled = disabled || processing;
  const picker = useRef<HTMLInputElement>(null);
  const changeButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef<boolean>(false);
  const imageDraft = useSelector(form.store, (state) => state.values.image);
  useLayoutEffect(() => {
    if (!restoreFocus.current || imageDraft.processing) {
      return;
    }
    restoreFocus.current = false;
    if (
      document.activeElement === document.body ||
      document.activeElement === picker.current
    ) {
      const target = imageDraft.file ? changeButton.current : picker.current;
      target?.focus();
    }
  }, [imageDraft]);
  const change = useCallback(() => picker.current?.click(), []);
  const reset = useCallback(() => {
    restoreFocus.current = true;
    const { file, fileName, error } = form.getFieldValue("image");
    form.setFieldValue(
      "image",
      error && file ? { file, fileName } : emptyImage
    );
    if (picker.current) {
      picker.current.value = "";
    }
  }, [form]);
  const select = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      if (!file) {
        return;
      }
      input.value = "";
      restoreFocus.current = true;
      const current = form.getFieldValue("image");
      const previous = { file: current.file, fileName: current.fileName };
      if (!productImageSchema.safeParse(file).success) {
        form.setFieldValue("image", { ...previous, error: "invalid" });
        return;
      }
      form.setFieldValue("image", { ...previous, processing: true });
      try {
        const image = await prepareProductImage(file);
        form.setFieldValue("image", { file: image, fileName: file.name });
      } catch {
        form.setFieldValue("image", { ...previous, error: "unreadable" });
      }
    },
    [form]
  );
  return (
    <form.Field
      listeners={{ onChange: clearError }}
      name="image"
      validators={{
        onChange: ({ value }) =>
          value.error ? t(`pages.products.image.${value.error}`) : undefined,
      }}
    >
      {(field) => {
        const { file, fileName, error } = field.state.value;
        const keep = Boolean(file && error);
        const resetLabel = t(
          keep ? "pages.products.image.keep" : "pages.products.image.remove"
        );
        const changeLabel = t("pages.products.image.change");
        const invalid = Boolean(error);
        const description = invalid ? "image-hint image-error" : "image-hint";
        return (
          <Field className="gap-3" data-invalid={invalid}>
            <FieldLabel htmlFor="product-image">
              {t("pages.products.image.label")}
            </FieldLabel>
            <div className="flex min-w-0 items-center gap-2">
              {loading ? (
                <Skeleton className="size-10 shrink-0 rounded-xl" />
              ) : null}
              <Input
                accept={productImageTypes.join(",")}
                aria-describedby={description}
                aria-invalid={invalid}
                className={
                  file
                    ? "hidden"
                    : "bg-input cursor-pointer border-0 file:cursor-pointer"
                }
                disabled={pickerDisabled}
                id="product-image"
                name={field.name}
                onBlur={field.handleBlur}
                onChange={select}
                ref={picker}
                type="file"
              />
              {file ? (
                <>
                  <ProductImage
                    alt={t("pages.products.image.label")}
                    className="size-10"
                    image={file}
                  />
                  <span
                    aria-live="polite"
                    className="min-w-0 flex-1 truncate text-sm"
                    title={fileName}
                  >
                    {fileName}
                  </span>
                  <Button
                    aria-describedby={description}
                    aria-label={changeLabel}
                    className="size-11"
                    disabled={pickerDisabled}
                    onClick={change}
                    ref={changeButton}
                    size="icon"
                    title={changeLabel}
                    type="button"
                    variant="ghost"
                  >
                    <HugeiconsIcon aria-hidden="true" icon={Edit02Icon} />
                  </Button>
                </>
              ) : null}
              {file || error ? (
                <Button
                  aria-label={resetLabel}
                  className="size-11"
                  disabled={pickerDisabled}
                  onClick={reset}
                  size="icon"
                  title={resetLabel}
                  type="button"
                  variant="ghost"
                >
                  <HugeiconsIcon
                    aria-hidden="true"
                    icon={keep ? Tick02Icon : Delete02Icon}
                  />
                </Button>
              ) : null}
            </div>
            <span
              aria-live="polite"
              className="text-muted-foreground text-xs"
              id="image-hint"
            >
              {t(
                processing
                  ? "pages.products.image.processing"
                  : "pages.products.image.hint"
              )}
            </span>
            <FieldError errors={field.state.meta.errors} id="image-error" />
          </Field>
        );
      }}
    </form.Field>
  );
}

function Name() {
  return <TextField name="name" />;
}
function Sku() {
  return <TextField name="sku" />;
}
function Price() {
  return <TextField name="price" />;
}

function SaveError() {
  const { error } = useProductForm();
  const { t } = useTranslation();
  return error ? (
    <p className="text-destructive text-sm" role="alert">
      {t(`pages.products.errors.${error}`)}
    </p>
  ) : null;
}

function Cancel() {
  const { t } = useTranslation();
  return (
    <Link
      className={buttonVariants({
        variant: "ghost",
        className: "self-end",
      })}
      to="/app/products"
    >
      {t("common.cancel")}
    </Link>
  );
}

export const ProductEditor = {
  Root,
  Toolbar,
  Image: ImageField,
  Name,
  Sku,
  Price,
  Category: CategoryField,
  SaveError,
  Cancel,
};

export function ProductForm(props: Props) {
  return (
    <ProductEditor.Root key={props.data?.product?.id} {...props}>
      <ProductEditor.Toolbar />
      <Products.Notice />
      <div className="bg-accent grid gap-4 rounded-2xl p-5">
        <ProductEditor.Name />
        <ProductEditor.Sku />
        <div className="grid gap-4 sm:grid-cols-2">
          <ProductEditor.Price />
          <ProductEditor.Category />
        </div>
        <ProductEditor.Image />
        <ProductEditor.SaveError />
      </div>
      <ProductEditor.Cancel />
    </ProductEditor.Root>
  );
}
