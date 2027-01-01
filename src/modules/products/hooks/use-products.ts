import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useState } from "react";
import { categoriesClient } from "@/modules/categories/categories.client";
import { settingsClient } from "@/modules/settings/settings.client";
import { productsClient } from "../products.client";

export function useProducts(
  sessionId: string,
  ...[view, productId]: ["catalog" | "create"] | ["edit", string]
) {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const result = useLiveQuery(async () => {
    const key = { sessionId, attempt, productId, view };
    try {
      const detail =
        view === "edit"
          ? await productsClient.GetProductById(sessionId, productId)
          : undefined;
      if (detail && detail.status !== "success") {
        return {
          ...key,
          data: null,
          readError: detail.status,
        };
      }
      const [categories, settings, products] = await Promise.all([
        categoriesClient.ListCategories(sessionId),
        settingsClient.GetSettings(),
        view === "catalog" ? productsClient.ListProducts(sessionId) : [],
      ]);
      if (!settings) {
        return { ...key, data: null };
      }
      const prices = new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: settings.currency,
      });
      return {
        ...key,
        data: {
          ...(detail && { product: detail.product }),
          categories,
          active: categories.filter((category) => category.active),
          products,
          currency: prices.resolvedOptions().currency ?? settings.currency,
        },
      };
    } catch {
      return { ...key, data: null };
    }
  }, [sessionId, attempt, view, productId]);
  const current =
    result?.sessionId === sessionId &&
    result.attempt === attempt &&
    result.view === view &&
    result.productId === productId
      ? result
      : undefined;
  return {
    data: current?.data ?? undefined,
    failed: current?.data === null,
    retry,
    ...(current && "readError" in current && { readError: current.readError }),
  };
}
export type ProductsState = ReturnType<typeof useProducts>;
