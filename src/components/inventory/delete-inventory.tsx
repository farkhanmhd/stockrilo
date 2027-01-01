import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { InventoryItem } from "@/modules/inventory/inventory.client";
import { useWorkspaceContext } from "./inventory";

interface DeleteInventoryProps {
  item: InventoryItem;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteInventory({
  item,
  onClose,
  onDeleted,
}: DeleteInventoryProps) {
  const { t } = useTranslation();
  const {
    actions: { deleteItem },
  } = useWorkspaceContext();
  const locked = useRef<boolean>(false);
  const [status, setStatus] = useState<
    "idle" | "pending" | "itemMissing" | "deleteFailed"
  >("idle");
  const pending = status === "pending";
  const changeOpen = useCallback(
    (open: boolean) => {
      if (!(open || locked.current)) {
        onClose();
      }
    },
    [onClose]
  );
  const remove = useCallback(async () => {
    if (locked.current) {
      return;
    }
    locked.current = true;
    setStatus("pending");
    const result = await deleteItem(item.id);
    if (result.status === "success") {
      onDeleted();
      return;
    }
    locked.current = false;
    setStatus(result.status === "notFound" ? "itemMissing" : "deleteFailed");
  }, [deleteItem, item.id, onDeleted]);

  return (
    <AlertDialog onOpenChange={changeOpen} open>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("pages.inventory.deleteTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {t("pages.inventory.deleteDescription", { name: item.name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {status === "itemMissing" || status === "deleteFailed" ? (
          <p className="text-destructive text-sm" role="alert">
            {t(`pages.inventory.${status}`)}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending} type="button">
            {t("common.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={pending || status === "itemMissing"}
            onClick={remove}
            type="button"
            variant="destructive"
          >
            {pending
              ? t("pages.inventory.deleting")
              : t("pages.inventory.deleteItem")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
