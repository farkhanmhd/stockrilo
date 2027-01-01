import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProductsState } from "@/modules/products/hooks/use-products";

export function ProductNotice({ data, failed, retry }: ProductsState) {
  const { t } = useTranslation();
  if (failed) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert">{t("pages.products.loadError")}</p>
        <Button onClick={retry} type="button" variant="outline">
          {t("pages.products.retry")}
        </Button>
      </div>
    );
  }
  if (data?.active.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border p-4 text-sm">
        <p>{t("pages.products.prerequisite")}</p>
        <Link
          className={buttonVariants({ variant: "outline" })}
          to="/app/categories"
        >
          {t("pages.products.manage")}
        </Link>
      </div>
    );
  }
  return null;
}

export function ProductsView(state: ProductsState) {
  const { t, i18n } = useTranslation();
  const { data, failed } = state;
  const names = new Map(
    data?.categories.map((category) => [category.id, category.name])
  );
  const prices = data
    ? new Intl.NumberFormat(i18n.language, {
        style: "currency",
        currency: data.currency,
      })
    : undefined;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-4 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground flex items-center gap-1 text-sm">
          {t("common.total")}{" "}
          {data ? <span>({data.products.length})</span> : null}
          {data || failed ? null : <Skeleton className="h-5 w-8" />}
        </p>
        {data?.active.length ? (
          <Link
            className={buttonVariants({ size: "lg" })}
            to="/app/products/new"
          >
            {t("pages.products.add")}
          </Link>
        ) : (
          <Button disabled size="lg" type="button">
            {t("pages.products.add")}
          </Button>
        )}
      </div>
      <ProductNotice {...state} />
      {data?.products.length === 0 && data.active.length > 0 ? (
        <p className="text-muted-foreground rounded-2xl border p-5 text-center text-sm">
          {t("pages.products.empty")}
        </p>
      ) : null}
      {data?.products.length ? (
        <ul className="bg-accent text-card-foreground divide-y rounded-2xl">
          {data.products.map((product) => (
            <li
              className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm wrap-anywhere"
              key={product.id}
            >
              <div className="min-w-0 flex-1 basis-32">
                <p className="font-medium">{product.name}</p>
                <p className="text-muted-foreground text-xs">
                  {names.get(product.categoryId)}
                </p>
              </div>
              <span className="font-medium tabular-nums">
                {prices?.format(product.price)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
