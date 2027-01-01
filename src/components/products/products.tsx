import { Link } from "@tanstack/react-router";
import { createContext, use } from "react";
import { useTranslation } from "react-i18next";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProductsState } from "@/modules/products/hooks/use-products";
import { ProductImage } from "./product-image";

const ProductsContext = createContext<ProductsState | null>(null);
function useProductsState() {
  const state = use(ProductsContext);
  if (state === null) {
    throw new Error("Missing Products provider");
  }
  return state;
}

function Notice() {
  const { data, failed, retry, readError } = useProductsState();
  const { t } = useTranslation();
  if (readError === "notFound" || readError === "signedOut") {
    return <p role="alert">{t(`pages.products.errors.${readError}`)}</p>;
  }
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

function Toolbar() {
  const { data, failed } = useProductsState();
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-muted-foreground flex items-center gap-1 text-sm">
        {t("common.total")}{" "}
        {data ? <span>({data.products.length})</span> : null}
        {data || failed ? null : <Skeleton className="h-5 w-8" />}
      </p>
      {data?.active.length ? (
        <Link className={buttonVariants({ size: "lg" })} to="/app/products/new">
          {t("pages.products.add")}
        </Link>
      ) : (
        <Button disabled size="lg" type="button">
          {t("pages.products.add")}
        </Button>
      )}
    </div>
  );
}

function Rows() {
  const { data } = useProductsState();
  const { t, i18n } = useTranslation();
  if (!data) {
    return null;
  }
  if (data.products.length === 0) {
    return data.active.length > 0 ? (
      <p className="text-muted-foreground rounded-2xl border p-5 text-center text-sm">
        {t("pages.products.empty")}
      </p>
    ) : null;
  }
  const names = new Map(
    data.categories.map((category) => [category.id, category.name])
  );
  const prices = new Intl.NumberFormat(i18n.language, {
    style: "currency",
    currency: data.currency,
  });
  return (
    <ul className="bg-accent text-card-foreground divide-y rounded-2xl">
      {data.products.map((product) => (
        <li
          className="first:*:rounded-t-2xl last:*:rounded-b-2xl"
          key={product.id}
        >
          <Link
            className="hover:bg-foreground/5 focus-visible:inset-ring-ring active:bg-foreground/10 flex cursor-pointer flex-wrap items-center justify-between gap-2 p-4 text-sm wrap-anywhere focus-visible:inset-ring-2"
            params={{ productId: product.id }}
            to="/app/products/$productId"
          >
            {product.image ? (
              <ProductImage
                alt={product.name}
                className="size-10"
                image={product.image}
              />
            ) : null}
            <div className="min-w-0 flex-1 basis-32">
              <p className="font-medium">{product.name}</p>
              <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
                <span>{names.get(product.categoryId)}</span>
                {product.sku ? (
                  <span className="font-mono">{product.sku}</span>
                ) : null}
              </div>
            </div>
            <span className="font-medium tabular-nums">
              {prices.format(product.price)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const Products = { Provider: ProductsContext, Toolbar, Notice, Rows };

export function ProductsView(state: ProductsState) {
  return (
    <Products.Provider value={state}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 py-4 md:px-6">
        <Products.Toolbar />
        <Products.Notice />
        <Products.Rows />
      </div>
    </Products.Provider>
  );
}
