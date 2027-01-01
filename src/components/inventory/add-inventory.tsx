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
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { useFieldOnChange } from "@/hooks/use-field-on-change";
import type {
  InventoryItem,
  InventoryUnit,
  UpdateInventoryItemInput,
} from "@/modules/inventory/inventory.client";
import {
  convertQuantity,
  getBaseUnit,
  getCompatibleUnits,
  inventoryUnits,
  toBaseQuantity,
} from "@/modules/inventory/inventory.client";
import { DeleteInventory } from "./delete-inventory";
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

function metadataChanges(item: InventoryItem, value: Values) {
  const changes: UpdateInventoryItemInput = {};
  if (value.name.trim() !== item.name) {
    changes.name = value.name;
  }
  const slot = value.defaultSlotId || null;
  if (slot !== item.defaultSlotId) {
    changes.defaultSlotId = slot;
  }
  if (
    toBaseQuantity(value.minimumStock, value.displayUnit) !== item.minimumStock
  ) {
    changes.minimumStock = value.minimumStock;
  }
  if (
    changes.minimumStock !== undefined ||
    value.displayUnit !== item.displayUnit
  ) {
    changes.displayUnit = value.displayUnit;
  }
  return changes;
}

function useItemForm(item?: InventoryItem) {
  const {
    actions: { createItem, updateItem, closeEdit },
  } = useWorkspaceContext();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const notify = useActionFeedback();
  const [failure, setFailure] = useState<
    "failed" | "itemMissing" | { slotId: string } | null
  >(null);
  const [requestId, setRequestId] = useState("");
  const form = useForm({
    defaultValues: item
      ? {
          ...defaults,
          name: item.name,
          defaultSlotId: item.defaultSlotId ?? "",
          displayUnit: item.displayUnit,
          minimumStock: String(
            convertQuantity(
              item.minimumStock,
              item.baseUnit,
              item.displayUnit
            ) ?? ""
          ),
        }
      : defaults,
    onSubmit: async ({ value }) => {
      setFailure(null);
      if (item) {
        const result = await updateItem(item.id, metadataChanges(item, value));
        if (result.status === "success") {
          closeEdit();
          notify("inventoryItemUpdated");
        } else if (result.status === "slotMissing") {
          setFailure({ slotId: value.defaultSlotId });
        } else {
          setFailure(result.status === "notFound" ? "itemMissing" : "failed");
        }
        return;
      }
      const result = await createItem({
        ...value,
        category: "",
        requestId,
        defaultSlotId: value.defaultSlotId || null,
      });
      if (result.status === "success") {
        setOpen(false);
        notify("inventoryItemAdded");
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
      if (item) {
        if (!next) {
          closeEdit();
        }
        return;
      }
      if (next) {
        form.reset();
        setRequestId(crypto.randomUUID());
        setFailure(null);
      }
      setOpen(next);
    },
    [form, item, closeEdit]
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
    state: { item, form, saving, open: Boolean(item) || open, failure },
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
function Root({ children, item }: PropsWithChildren<{ item?: InventoryItem }>) {
  const value = useItemForm(item);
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
  return (
    <DialogTrigger
      render={<Button className="max-sm:flex-auto" type="button" />}
    >
      {t("pages.inventory.add")}
    </DialogTrigger>
  );
}
function Frame({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const {
    state: { saving, item },
    actions: { submit },
  } = useItem();
  return (
    <DialogContent
      className="max-h-[90dvh] overflow-y-auto"
      showCloseButton={!saving}
    >
      <DialogHeader>
        <DialogTitle>
          {t(item ? "pages.inventory.editTitle" : "pages.inventory.add")}
        </DialogTitle>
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
            <FieldLabel className="mb-1" htmlFor={id}>
              {t(`pages.inventory.${name}`)}
            </FieldLabel>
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
    state: { form, saving, item },
  } = useItem();
  const change = useCallback(
    (value: string | null) => {
      if (value === null) {
        return;
      }
      if (name === "defaultSlotId") {
        form.setFieldValue(name, value);
        return;
      }
      const unit = inventoryUnits.find((candidate) => candidate === value);
      if (!unit) {
        return;
      }
      const { displayUnit, minimumStock } = form.state.values;
      if (item) {
        const converted = convertQuantity(minimumStock, displayUnit, unit);
        if (converted === null) {
          void form.validateField("minimumStock", "change");
          return;
        }
        form.setFieldValue("minimumStock", String(converted));
      }
      form.setFieldValue("displayUnit", unit);
      void form.validateField("displayUnit", "change");
    },
    [form, item, name]
  );
  const id = `inventory-${name}`;
  return (
    <form.Field name={name}>
      {(field) => (
        <Field className="gap-1.5" data-invalid={Boolean(error)}>
          <FieldLabel className="mb-1" htmlFor={id}>
            {label}
          </FieldLabel>
          <Select
            disabled={saving}
            items={items}
            onValueChange={change}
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
                {items.map((option) => (
                  <SelectItem
                    disabled={option.disabled}
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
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
  const {
    state: { item },
  } = useItem();
  const units = (item ? getCompatibleUnits(item.baseUnit) : inventoryUnits).map(
    (value) => ({
      value,
      label:
        value === "kg" || value === "g" || value === "ml" || value === "L"
          ? value
          : t(`pages.inventory.${value}`),
    })
  );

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
    failure && typeof failure === "object" && failure.slotId === selected;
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
    state: { saving, failure, item },
  } = useItem();
  const {
    actions: { requestDelete },
  } = useWorkspaceContext();
  const remove = useCallback(() => {
    if (item) {
      requestDelete(item);
    }
  }, [item, requestDelete]);
  const label = item ? "pages.inventory.save" : "pages.inventory.add";
  return (
    <>
      <FieldError
        errors={[
          typeof failure === "string"
            ? t(`pages.inventory.${failure}`)
            : undefined,
        ]}
      />
      <DialogFooter>
        {item ? (
          <Button
            className="sm:mr-auto"
            disabled={saving}
            onClick={remove}
            type="button"
            variant="destructive"
          >
            {t("pages.inventory.deleteItem")}
          </Button>
        ) : null}
        <DialogClose
          disabled={saving}
          render={<Button type="button" variant="outline" />}
        >
          {t("common.cancel")}
        </DialogClose>
        <Button disabled={saving} type="submit">
          {saving ? t("pages.inventory.saving") : t(label)}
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

export function InventoryDialogs() {
  const notify = useActionFeedback();
  const {
    state: { editing, deleting },
    actions: { closeDelete, closeEdit },
  } = useWorkspaceContext();
  const deleted = useCallback(() => {
    closeDelete();
    closeEdit();
    notify("inventoryItemDeleted");
  }, [closeDelete, closeEdit, notify]);
  const confirmation = deleting ? (
    <DeleteInventory
      item={deleting}
      onClose={closeDelete}
      onDeleted={deleted}
    />
  ) : null;
  if (editing) {
    return (
      <Root item={editing} key={editing.id}>
        <Frame>
          <Name />
          <Unit />
          <TextField name="minimumStock" />
          <Slot />
          <Actions />
        </Frame>
        {confirmation}
      </Root>
    );
  }
  return confirmation;
}
