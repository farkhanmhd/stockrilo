import { useForm, useSelector } from "@tanstack/react-form";
import type { PropsWithChildren, SubmitEvent } from "react";
import { createContext, use, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import { useAdjustStock } from "@/modules/inventory/hooks/use-inventory";
import type {
  AdjustStockInput,
  InventoryItem,
  InventoryResult,
} from "@/modules/inventory/inventory.client";
import {
  calculateAdjustment,
  getCompatibleUnits,
  toBaseQuantity,
} from "@/modules/inventory/inventory.client";
import { useQuantity, useWorkspaceContext } from "./inventory";

interface Values {
  note: string;
  operation: AdjustStockInput["operation"];
  quantity: string;
  reason: NonNullable<AdjustStockInput["reason"]> | "none";
  unit: AdjustStockInput["unit"];
}
function adjustment(value: Values) {
  return {
    ...value,
    reason:
      value.operation === "deduct" && value.reason !== "none"
        ? value.reason
        : undefined,
  };
}
function useAdjustmentForm(item: InventoryItem, sessionId: string) {
  const {
    actions: { closeAdjustment },
  } = useWorkspaceContext();
  const adjust = useAdjustStock(sessionId);
  const notify = useActionFeedback();
  const { t } = useTranslation();
  const [requestId] = useState(() => crypto.randomUUID());
  const [failure, setFailure] = useState<{
    updatedAt?: string;
    result: Exclude<InventoryResult<InventoryItem>, { status: "success" }>;
  } | null>(null);
  const stale =
    failure?.updatedAt !== undefined && failure.updatedAt !== item.updatedAt;
  const [defaultValues] = useState<Values>(() => ({
    operation: "add",
    unit: item.displayUnit,
    quantity: "",
    reason: "none",
    note: "",
  }));
  const form = useForm({
    defaultValues,
    listeners: { onChange: () => setFailure(null) },
    validators: {
      onChange: ({ value }) => {
        const amount = toBaseQuantity(value.quantity, value.unit);
        if (amount === null) {
          return {
            fields: { quantity: t("pages.inventory.adjustment.invalid") },
          };
        }
        if (amount === 0 && value.operation !== "set") {
          return {
            fields: { quantity: t("pages.inventory.adjustment.positive") },
          };
        }
      },
    },
    onSubmit: async ({ value }) => {
      const result = await adjust(item.id, { ...adjustment(value), requestId });
      if (result.status === "success") {
        closeAdjustment();
        notify("inventoryStockAdjusted");
      } else {
        const dependsOnBalance =
          result.status === "insufficientStock" || result.status === "noChange";
        setFailure({
          updatedAt: dependsOnBalance ? item.updatedAt : undefined,
          result,
        });
      }
    },
  });
  const saving = useSelector(form.store, (state) => state.isSubmitting);
  const changeOpen = useCallback(
    (open: boolean) => {
      if (!(open || form.state.isSubmitting)) {
        closeAdjustment();
      }
    },
    [closeAdjustment, form]
  );
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!form.state.isSubmitting) {
        await form.handleSubmit();
      }
    },
    [form]
  );
  return {
    state: { item, form, saving, failure: stale ? null : failure?.result },
    actions: { changeOpen, submit },
  };
}
const Context = createContext<ReturnType<typeof useAdjustmentForm> | null>(
  null
);
function useAdjustment() {
  const value = use(Context);
  if (!value) {
    throw new Error("AdjustStock requires AdjustStock.Root");
  }
  return value;
}
function Provider({
  item,
  sessionId,
  children,
}: PropsWithChildren<{ item: InventoryItem; sessionId: string }>) {
  const value = useAdjustmentForm(item, sessionId);
  return (
    <Context value={value}>
      <Dialog onOpenChange={value.actions.changeOpen} open>
        {children}
      </Dialog>
    </Context>
  );
}
function Root({
  sessionId,
  children,
}: PropsWithChildren<{ sessionId: string }>) {
  const {
    state: { adjusting },
  } = useWorkspaceContext();
  return adjusting ? (
    <Provider item={adjusting} key={adjusting.id} sessionId={sessionId}>
      {children}
    </Provider>
  ) : null;
}
function Frame({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const format = useQuantity();
  const {
    state: { item, saving },
    actions: { submit },
  } = useAdjustment();
  return (
    <DialogContent
      className="max-h-[90dvh] overflow-y-auto"
      showCloseButton={!saving}
    >
      <DialogHeader>
        <DialogTitle>{t("pages.inventory.adjustment.title")}</DialogTitle>
        <p className="font-medium wrap-anywhere">{item.name}</p>
        <p className="text-muted-foreground text-sm tabular-nums">
          {t("pages.inventory.balance")} · {format(item)}
        </p>
      </DialogHeader>
      <form className="grid gap-4" onSubmit={submit}>
        {children}
      </form>
    </DialogContent>
  );
}
function Choice({
  name,
  items,
  label,
}: {
  name: "operation" | "reason" | "unit";
  items: { value: Values["operation" | "reason" | "unit"]; label: string }[];
  label: string;
}) {
  const {
    state: { form, saving },
  } = useAdjustment();
  const { onSelectChange } = useFieldOnChange();
  const id = `adjust-${name}`;
  return (
    <form.Field name={name}>
      {(field) => (
        <Field className="gap-1.5">
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Select
            disabled={saving}
            items={items}
            onValueChange={onSelectChange<Values[typeof name]>(
              field.handleChange
            )}
            value={field.state.value}
          >
            <SelectTrigger className="w-full" id={id}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {items.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldError errors={field.state.meta.errors} />
        </Field>
      )}
    </form.Field>
  );
}
function Operation() {
  const { t } = useTranslation();
  const items = (["add", "deduct", "set"] as const).map((value) => ({
    value,
    label: t(`pages.inventory.adjustment.${value}`),
  }));
  return (
    <Choice
      items={items}
      label={t("pages.inventory.adjustment.operation")}
      name="operation"
    />
  );
}
function Reason() {
  const { t } = useTranslation();
  const {
    state: { form },
  } = useAdjustment();
  const operation = useSelector(form.store, (state) => state.values.operation);
  const items = (["none", "damaged", "expired"] as const).map((value) => ({
    value,
    label: t(`pages.inventory.adjustment.${value}`),
  }));
  return operation === "deduct" ? (
    <Choice
      items={items}
      label={t("pages.inventory.adjustment.reason")}
      name="reason"
    />
  ) : null;
}
function TextField({ name }: { name: "quantity" | "note" }) {
  const { t } = useTranslation();
  const {
    state: { form, saving },
  } = useAdjustment();
  const { onFieldChange } = useFieldOnChange();
  const id = `adjust-${name}`;
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <Field className="gap-1.5" data-invalid={invalid}>
            <FieldLabel htmlFor={id}>
              {t(`pages.inventory.adjustment.${name}`)}
            </FieldLabel>
            <Input
              aria-describedby={`${id}-error`}
              aria-invalid={invalid}
              autoComplete="off"
              disabled={saving}
              id={id}
              inputMode={name === "quantity" ? "decimal" : "text"}
              name={name}
              onBlur={field.handleBlur}
              onChange={onFieldChange(field.handleChange)}
              value={field.state.value}
            />
            <FieldError
              errors={invalid ? field.state.meta.errors : []}
              id={`${id}-error`}
            />
          </Field>
        );
      }}
    </form.Field>
  );
}
function Note() {
  return <TextField name="note" />;
}
function Amount() {
  const { t } = useTranslation();
  const {
    state: { item },
  } = useAdjustment();
  const items = getCompatibleUnits(item.baseUnit).map((value) => ({
    value,
    label:
      value === "kg" || value === "g" || value === "ml" || value === "L"
        ? value
        : t(`pages.inventory.${value}`),
  }));
  return (
    <div className="grid grid-cols-2 items-start gap-3">
      <TextField name="quantity" />
      <Choice items={items} label={t("pages.inventory.unit")} name="unit" />
    </div>
  );
}
function Preview() {
  const { t } = useTranslation();
  const format = useQuantity();
  const {
    state: { form, item, failure },
  } = useAdjustment();
  const values = useSelector(form.store, (state) => state.values);
  const result = failure ?? calculateAdjustment(item, adjustment(values));
  function message() {
    switch (result.status) {
      case "insufficientStock":
        return t("pages.inventory.adjustment.insufficientStock", {
          available: format({
            ...item,
            quantityOnHand: result.available,
            baseUnit: result.baseUnit,
            displayUnit: result.baseUnit,
          }),
        });
      case "noChange":
        return values.operation === "set"
          ? t("pages.inventory.adjustment.noChange")
          : undefined;
      case "notFound":
        return t("pages.inventory.itemMissing");
      case "duplicate":
      case "signedOut":
        return t(`pages.inventory.adjustment.${result.status}`);
      case "invalid":
        return failure || toBaseQuantity(values.quantity, values.unit) !== null
          ? t("pages.inventory.adjustment.invalid")
          : undefined;
      case "success":
        return;
      default:
        return t("pages.inventory.failed");
    }
  }
  return (
    <div aria-live="polite" className="grid gap-2">
      <p className="flex flex-wrap justify-between gap-2 text-sm">
        {t("pages.inventory.adjustment.preview")}
        <strong className="tabular-nums">
          {result.status === "success"
            ? format({ ...item, quantityOnHand: result.data.balance })
            : "—"}
        </strong>
      </p>
      <FieldError errors={[message()]} />
    </div>
  );
}
function Actions() {
  const { t } = useTranslation();
  const {
    state: { saving },
  } = useAdjustment();
  return (
    <DialogFooter>
      <DialogClose
        disabled={saving}
        render={<Button type="button" variant="outline" />}
      >
        {t("common.cancel")}
      </DialogClose>
      <Button disabled={saving} type="submit">
        {saving
          ? t("pages.inventory.saving")
          : t("pages.inventory.adjustment.save")}
      </Button>
    </DialogFooter>
  );
}
export const AdjustStock = {
  Root,
  Frame,
  Operation,
  Amount,
  Reason,
  Note,
  Preview,
  Actions,
};
