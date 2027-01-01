import { useForm, useSelector } from "@tanstack/react-form";
import type { FormEvent, PropsWithChildren } from "react";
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
  DialogTrigger,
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
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import type { InventoryUnit } from "@/modules/inventory/inventory.client";
import {
  getBaseUnit,
  inventoryUnits,
  toBaseQuantity,
} from "@/modules/inventory/inventory.client";
import { useWorkspaceContext } from "./inventory";

interface Values {
  defaultSlotId: string;
  displayUnit: InventoryUnit;
  initialStock: string;
  minimumStock: string;
  name: string;
}
const defaults: Values = {
  name: "",
  initialStock: "0",
  minimumStock: "0",
  displayUnit: "pcs",
  defaultSlotId: "",
};

function useItemForm() {
  const {
    actions: { createItem },
  } = useWorkspaceContext();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const [failure, setFailure] = useState<"failed" | { slotId: string } | null>(
    null
  );
  const [requestId, setRequestId] = useState("");
  const form = useForm({
    defaultValues: defaults,
    onSubmit: async ({ value }) => {
      setFailure(null);
      const result = await createItem({
        ...value,
        category: "",
        requestId,
        defaultSlotId: value.defaultSlotId || null,
      });
      if (result.status === "success") {
        setOpen(false);
        setAdded(true);
      } else {
        setFailure(
          result.status === "notFound"
            ? { slotId: value.defaultSlotId }
            : "failed"
        );
      }
    },
    validators: {
      onChange: ({ value }) => {
        const unit = value.displayUnit;
        function quantity(input: string) {
          if (toBaseQuantity(input, unit) !== null) {
            return;
          }
          if (getBaseUnit(unit) === "pcs") {
            return t("pages.inventory.whole");
          }
          return t("pages.inventory.decimal", {
            digits: unit === "kg" || unit === "L" ? 6 : 3,
          });
        }
        const fields = {
          name: value.name.trim() ? undefined : t("pages.inventory.required"),
          initialStock: quantity(value.initialStock),
          minimumStock: quantity(value.minimumStock),
        };
        return Object.values(fields).some(Boolean) ? { fields } : undefined;
      },
    },
  });
  const saving = useSelector(form.store, (state) => state.isSubmitting);
  const changeOpen = useCallback(
    (next: boolean) => {
      if (form.state.isSubmitting) {
        return;
      }
      if (next) {
        form.reset();
        setRequestId(crypto.randomUUID());
        setFailure(null);
        setAdded(false);
      }
      setOpen(next);
    },
    [form]
  );
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!form.state.isSubmitting) {
        await form.handleSubmit();
      }
    },
    [form]
  );
  return {
    state: { form, saving, open, added, failure },
    actions: { changeOpen, submit },
  };
}

const ItemContext = createContext<ReturnType<typeof useItemForm> | null>(null);
function useItem() {
  const value = use(ItemContext);
  if (!value) {
    throw new Error("AddInventory requires AddInventory.Root");
  }
  return value;
}
function Root({ children }: PropsWithChildren) {
  const value = useItemForm();
  return (
    <ItemContext value={value}>
      <Dialog onOpenChange={value.actions.changeOpen} open={value.state.open}>
        {children}
      </Dialog>
    </ItemContext>
  );
}
function Trigger() {
  const { t } = useTranslation();
  const {
    state: { added },
  } = useItem();
  return (
    <>
      <DialogTrigger render={<Button type="button" />}>
        {t("pages.inventory.add")}
      </DialogTrigger>
      {added ? (
        <span className="self-center text-sm" role="status">
          {t("pages.inventory.added")}
        </span>
      ) : null}
    </>
  );
}
function Frame({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const {
    state: { saving },
    actions: { submit },
  } = useItem();
  return (
    <DialogContent
      className="max-h-[90dvh] overflow-y-auto"
      showCloseButton={!saving}
    >
      <DialogHeader>
        <DialogTitle>{t("pages.inventory.add")}</DialogTitle>
      </DialogHeader>
      <form className="grid gap-4" onSubmit={submit}>
        {children}
      </form>
    </DialogContent>
  );
}
function TextField({
  name,
}: {
  name: "name" | "initialStock" | "minimumStock";
}) {
  const {
    state: { form, saving },
  } = useItem();
  const { t } = useTranslation();
  const { onFieldChange } = useFieldOnChange();
  const id = `inventory-${name}`;
  return (
    <form.Field name={name}>
      {(field) => {
        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
        return (
          <Field className="gap-1.5" data-invalid={invalid}>
            <FieldLabel htmlFor={id}>{t(`pages.inventory.${name}`)}</FieldLabel>
            <Input
              aria-describedby={`${id}-error`}
              aria-invalid={invalid}
              autoComplete="off"
              disabled={saving}
              id={id}
              inputMode={
                name === "initialStock" || name === "minimumStock"
                  ? "decimal"
                  : "text"
              }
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

type ChoiceProps = {
  [K in "displayUnit" | "defaultSlotId"]: {
    name: K;
    items: { value: Values[K]; label: string; disabled?: boolean }[];
  };
}["displayUnit" | "defaultSlotId"];
function Choice({
  name,
  label,
  items,
  error,
}: {
  label: string;
  error?: string;
} & ChoiceProps) {
  const {
    state: { form, saving },
  } = useItem();
  const { onSelectChange } = useFieldOnChange();
  const id = `inventory-${name}`;
  return (
    <form.Field name={name}>
      {(field) => (
        <Field className="gap-1.5" data-invalid={Boolean(error)}>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <Select
            disabled={saving}
            items={items}
            onValueChange={onSelectChange(field.handleChange)}
            value={field.state.value}
          >
            <SelectTrigger
              aria-describedby={`${id}-error`}
              aria-invalid={Boolean(error)}
              className="w-full"
              id={id}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {items.map((item) => (
                  <SelectItem
                    disabled={item.disabled}
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldError errors={[error]} id={`${id}-error`} />
        </Field>
      )}
    </form.Field>
  );
}

function Name() {
  return <TextField name="name" />;
}
function Quantities() {
  return (
    <div className="grid grid-cols-2 items-start gap-3">
      <TextField name="initialStock" />
      <TextField name="minimumStock" />
    </div>
  );
}
function Unit() {
  const { t } = useTranslation();
  const units = inventoryUnits.map((value) => ({
    value,
    label:
      value === "kg" || value === "g" || value === "ml" || value === "L"
        ? value
        : t(`pages.inventory.${value}`),
  }));

  return (
    <Choice
      items={units}
      label={t("pages.inventory.unit")}
      name="displayUnit"
    />
  );
}
function Slot() {
  const { t } = useTranslation();
  const {
    state: { slots, isLoading, isError },
  } = useWorkspaceContext();
  const {
    state: { form, failure },
  } = useItem();
  const selected = useSelector(
    form.store,
    (state) => state.values.defaultSlotId
  );
  const rejected =
    failure && failure !== "failed" && failure.slotId === selected;
  const exists = slots.some((slot) => slot.id === selected);
  const missing =
    selected !== "" && (rejected || !(isLoading || isError || exists));
  // Base UI resets the selection if its option disappears while the popup is mounted.
  const unavailable =
    selected !== "" && !exists
      ? [
          {
            value: selected,
            label: t("pages.inventory.unavailableSlot"),
            disabled: true,
          },
        ]
      : [];
  return (
    <Choice
      error={missing ? t("pages.inventory.missing") : undefined}
      items={[
        { value: "", label: t("pages.inventory.none") },
        ...slots.map((slot) => ({ value: slot.id, label: slot.name })),
        ...unavailable,
      ]}
      label={t("pages.inventory.defaultSlot")}
      name="defaultSlotId"
    />
  );
}
function Actions() {
  const { t } = useTranslation();
  const {
    state: { saving, failure },
  } = useItem();
  return (
    <>
      <FieldError
        errors={[
          failure === "failed" ? t("pages.inventory.failed") : undefined,
        ]}
      />
      <DialogFooter>
        <DialogClose
          disabled={saving}
          render={<Button type="button" variant="outline" />}
        >
          {t("common.cancel")}
        </DialogClose>
        <Button disabled={saving} type="submit">
          {saving ? t("pages.inventory.saving") : t("pages.inventory.add")}
        </Button>
      </DialogFooter>
    </>
  );
}
export const AddInventory = {
  Root,
  Trigger,
  Frame,
  Name,
  Unit,
  Quantities,
  Slot,
  Actions,
};
