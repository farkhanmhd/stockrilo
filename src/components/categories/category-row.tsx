import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Delete02Icon,
  ViewIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { PropsWithChildren } from "react";
import {
  createContext,
  use,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import type {
  Category,
  CategoryDirection,
} from "@/modules/categories/categories.client";
import { categoriesClient } from "@/modules/categories/categories.client";
import { useCategoryChange } from "@/modules/categories/hooks/use-categories";

interface RowProps {
  category: Category;
  count: number;
  index: number;
  onDeleted: () => void;
  sessionId: string;
}

function useRowState({
  category,
  sessionId,
  index,
  count,
  onDeleted,
}: RowProps) {
  const first = index === 0;
  const last = index === count - 1;
  const { id, active } = category;

  const notify = useActionFeedback();
  const [open, setOpen] = useState(false);
  const { pending, error, clearError, run } = useCategoryChange();
  const changeOpen = useCallback(
    (next: boolean) => {
      if (!pending) {
        setOpen(next);
        clearError();
      }
    },
    [pending, clearError]
  );
  const upButton = useRef<HTMLButtonElement>(null);
  const downButton = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef<{
    position: number;
    direction: CategoryDirection;
  } | null>(null);
  // Moving the DOM node or disabling an endpoint can drop keyboard focus.
  useLayoutEffect(() => {
    const move = moveFocus.current;
    if (!move || category.position === move.position) {
      return;
    }
    moveFocus.current = null;
    const source =
      move.direction === "up" ? upButton.current : downButton.current;
    if (
      document.activeElement !== document.body &&
      document.activeElement !== source
    ) {
      return;
    }
    const focusUp = last || (!first && move.direction === "up");
    const target = focusUp ? upButton.current : downButton.current;
    target?.focus();
  }, [category.position, first, last]);
  const move = useCallback(
    async (direction: CategoryDirection) => {
      const source = direction === "up" ? upButton.current : downButton.current;
      if (document.activeElement === source) {
        moveFocus.current = { position: category.position, direction };
      }
      if (
        !(await run(() =>
          categoriesClient.MoveCategory(sessionId, id, direction)
        ))
      ) {
        moveFocus.current = null;
      }
    },
    [id, sessionId, category.position, run]
  );
  const up = useCallback(() => move("up"), [move]);
  const down = useCallback(() => move("down"), [move]);
  const toggle = useCallback(async () => {
    if (
      await run(() =>
        categoriesClient.SetCategoryActive(sessionId, id, !active)
      )
    ) {
      notify(active ? "categoryHidden" : "categoryShown");
    }
  }, [active, id, notify, run, sessionId]);
  const remove = useCallback(async () => {
    if (await run(() => categoriesClient.DeleteCategory(sessionId, id))) {
      setOpen(false);
      notify("categoryDeleted");
      onDeleted();
    }
  }, [id, notify, onDeleted, run, sessionId]);

  return {
    state: { category, first, last, pending, open, error },
    actions: { up, down, toggle, changeOpen, remove },
    meta: { upButton, downButton },
  };
}

const RowContext = createContext<ReturnType<typeof useRowState> | null>(null);
function useRow() {
  const value = use(RowContext);
  if (!value) {
    throw new Error("Missing Row provider");
  }
  return value;
}

function RowError() {
  const {
    state: { error },
  } = useRow();
  const { t } = useTranslation();
  return error ? (
    <p className="text-destructive w-full text-sm" role="alert">
      {t(`pages.categories.errors.${error}`)}
    </p>
  ) : null;
}
function Root({ children, ...props }: PropsWithChildren<RowProps>) {
  const value = useRowState(props);
  return (
    <RowContext value={value}>
      <li className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        {children}
      </li>
    </RowContext>
  );
}
function Reorder() {
  const {
    state: {
      category: { name },
      first,
      last,
      pending,
    },
    actions: { up, down },
    meta: { upButton, downButton },
  } = useRow();
  const { t } = useTranslation();
  return (
    <>
      <Button
        aria-label={t("pages.categories.up", { name })}
        disabled={first || pending}
        focusableWhenDisabled={pending && !first}
        onClick={up}
        ref={upButton}
        size="icon-sm"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon aria-hidden="true" icon={ArrowUp01Icon} />
      </Button>
      <Button
        aria-label={t("pages.categories.down", { name })}
        disabled={last || pending}
        focusableWhenDisabled={pending && !last}
        onClick={down}
        ref={downButton}
        size="icon-sm"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon aria-hidden="true" icon={ArrowDown01Icon} />
      </Button>
    </>
  );
}
function Toggle() {
  const {
    state: {
      category: { name, active, productCount },
      pending,
    },
    actions: { toggle },
  } = useRow();
  const protectedCategory = active && productCount > 0;
  const { t } = useTranslation();
  return (
    <Button
      aria-label={t(
        active ? "pages.categories.hide" : "pages.categories.show",
        { name }
      )}
      disabled={pending || protectedCategory}
      focusableWhenDisabled={!protectedCategory}
      onClick={toggle}
      size="icon-sm"
      title={t(active ? "pages.categories.active" : "pages.categories.hidden")}
      type="button"
      variant={active ? "default" : "secondary"}
    >
      <HugeiconsIcon
        aria-hidden="true"
        icon={active ? ViewIcon : ViewOffIcon}
      />
    </Button>
  );
}
function Delete() {
  const {
    state: {
      category: { name, productCount },
      pending,
      open,
    },
    actions: { remove, changeOpen },
  } = useRow();
  const { t } = useTranslation();
  return (
    <AlertDialog onOpenChange={changeOpen} open={open}>
      <AlertDialogTrigger
        aria-label={t("pages.categories.remove", { name })}
        disabled={productCount > 0 || pending}
        render={<Button size="icon-sm" type="button" variant="destructive" />}
        title={t("pages.categories.delete")}
      >
        <HugeiconsIcon aria-hidden="true" icon={Delete02Icon} />
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("pages.categories.confirm")}</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {t("pages.categories.description", { name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <RowError />
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {t("common.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={pending || productCount > 0}
            onClick={remove}
            type="button"
            variant="destructive"
          >
            {t("pages.categories.delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
function InlineError() {
  const {
    state: { open },
  } = useRow();
  return open ? null : <RowError />;
}
const Row = {
  Root,
  Details: CategoryDetails,
  Reorder,
  Toggle,
  Delete,
  InlineError,
};
export function CategoryRow(props: RowProps) {
  return (
    <Row.Root {...props}>
      <Row.Details />
      <div className="flex flex-wrap items-center gap-1.5">
        <Row.Reorder />
        <Row.Toggle />
        <Row.Delete />
      </div>
      <Row.InlineError />
    </Row.Root>
  );
}
function CategoryDetails() {
  const {
    state: { category },
  } = useRow();
  const { name, productCount } = category;
  const { t } = useTranslation();
  return (
    <div className="min-w-0">
      <p className="text-sm font-bold wrap-anywhere">{name}</p>
      <p className="text-muted-foreground text-xs">
        {t(
          productCount === 1
            ? "pages.categories.product"
            : "pages.categories.products",
          { count: productCount }
        )}
      </p>
      {productCount > 0 ? (
        <p className="text-muted-foreground text-xs">
          {t("pages.categories.errors.inUse")}
        </p>
      ) : null}
    </div>
  );
}
